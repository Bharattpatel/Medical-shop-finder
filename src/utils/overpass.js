import { haversineDistanceKm } from './distance.js'

export const RADIUS_OPTIONS_KM = [1, 3, 5, 10]
export const DEFAULT_RADIUS_KM = 5
export const REGION_RESULT_LIMIT = 250

const OVERPASS_ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
]

const NOMINATIM_SEARCH_URL = 'https://nominatim.openstreetmap.org/search'

const CACHE_TTL_MS = 5 * 60 * 1000 // 5 minutes brief cache for fair-use
const REGION_SEARCH_CACHE_TTL_MS = 10 * 60 * 1000
const CACHE_MATCH_DISTANCE_KM = 0.15 // Reuse cache if user moved <= 150m
const REQUEST_TIMEOUT_MS = 18000

const queryCache = new Map()
const regionSearchCache = new Map()
const inFlightRequests = new Map()
const temporarilySkippedEndpoints = new Set()

function buildAddress(tags = {}) {
  if (tags['addr:full']) {
    return tags['addr:full'].trim()
  }

  const streetLine = [tags['addr:housenumber'], tags['addr:street']].filter(Boolean).join(' ').trim()
  const locality = tags['addr:suburb'] || tags['addr:neighbourhood'] || tags['addr:quarter']
  const city =
    tags['addr:city'] || tags['addr:town'] || tags['addr:village'] || tags['addr:municipality']
  const state = tags['addr:state']
  const postcode = tags['addr:postcode']

  const parts = [streetLine, locality, city, state, postcode].filter((part) =>
    Boolean(part && String(part).trim()),
  )
  return parts.length > 0 ? parts.join(', ') : null
}

function resolveCategory(tags = {}) {
  if (tags.amenity === 'hospital' || tags.healthcare === 'hospital') return 'Hospital'
  if (tags.amenity === 'clinic' || tags.healthcare === 'clinic') return 'Clinic'
  if (tags.amenity === 'pharmacy') return 'Pharmacy'
  if (tags.shop === 'chemist') return 'Chemist'
  return 'Pharmacy'
}

export function buildOverpassAreaId(osmType, osmId) {
  const numericId = Number(osmId)
  if (!Number.isFinite(numericId) || numericId <= 0) return null
  if (osmType === 'relation') return 3600000000 + numericId
  if (osmType === 'way') return 2400000000 + numericId
  return null
}

export function normalizeOsmElement(el, centerLat, centerLng) {
  if (!el || !el.type || el.id === undefined) return null

  const lat = typeof el.lat === 'number' ? el.lat : el.center?.lat
  const lng = typeof el.lon === 'number' ? el.lon : el.center?.lon
  if (typeof lat !== 'number' || typeof lng !== 'number') return null

  const tags = el.tags || {}
  const name =
    tags.name ||
    tags['name:en'] ||
    tags.official_name ||
    tags.brand ||
    tags.operator ||
    null

  const phone =
    tags.phone ||
    tags['contact:phone'] ||
    tags.mobile ||
    tags['contact:mobile'] ||
    null

  const openingHours = tags.opening_hours || null
  const address = buildAddress(tags)
  const website = tags.website || tags['contact:website'] || null
  const category = resolveCategory(tags)

  const distanceKm =
    typeof centerLat === 'number' && typeof centerLng === 'number'
      ? haversineDistanceKm(centerLat, centerLng, lat, lng)
      : null

  return {
    id: `${el.type}:${el.id}`,
    osmType: el.type,
    osmId: el.id,
    lat,
    lng,
    name,
    address,
    phone,
    openingHours,
    website,
    category,
    city: tags['addr:city'] || tags['addr:town'] || tags['addr:district'] || null,
    state: tags['addr:state'] || null,
    operator: tags.operator || null,
    dispensing: tags.dispensing || null,
    wheelchair: tags.wheelchair || null,
    emergency: tags.emergency || null,
    distanceKm,
  }
}

export function processOverpassElements(elements, centerLat, centerLng, maxRadiusKm = null) {
  const deduped = new Map()

  for (const el of elements) {
    const normalized = normalizeOsmElement(el, centerLat, centerLng)
    if (!normalized) continue
    if (
      typeof maxRadiusKm === 'number' &&
      typeof normalized.distanceKm === 'number' &&
      normalized.distanceKm > maxRadiusKm
    ) {
      continue
    }
    if (!deduped.has(normalized.id)) {
      deduped.set(normalized.id, normalized)
    }
  }

  return Array.from(deduped.values()).sort((a, b) => {
    if (typeof a.distanceKm === 'number' && typeof b.distanceKm === 'number') {
      return a.distanceKm - b.distanceKm
    }
    return (a.name || 'zzz').localeCompare(b.name || 'zzz')
  })
}

function buildTagClauses(
  filterExpr,
  categoryMode = 'pharmacy',
  { compact = false, elementType = 'nwr' } = {},
) {
  const pharmacyClauses = compact
    ? [`  ${elementType}["amenity"="pharmacy"]${filterExpr};`]
    : [
        `  ${elementType}["amenity"="pharmacy"]${filterExpr};`,
        `  ${elementType}["shop"="chemist"]${filterExpr};`,
      ]
  const hospitalClauses = compact
    ? [`  ${elementType}["amenity"="hospital"]${filterExpr};`]
    : [
        `  ${elementType}["amenity"="hospital"]${filterExpr};`,
        `  ${elementType}["healthcare"="hospital"]${filterExpr};`,
        `  ${elementType}["amenity"="clinic"]${filterExpr};`,
      ]

  if (categoryMode === 'hospital') return hospitalClauses.join('\n')
  if (categoryMode === 'all') return [...pharmacyClauses, ...hospitalClauses].join('\n')
  return pharmacyClauses.join('\n')
}

function buildOverpassQuery(
  lat,
  lng,
  radiusMeters,
  categoryMode = 'pharmacy',
  { elementType = 'nwr', compact = false } = {},
) {
  const clauses = buildTagClauses(`(around:${radiusMeters},${lat},${lng})`, categoryMode, {
    elementType,
    compact,
  })
  return `[out:json][timeout:15];
(
${clauses}
);
out center tags;`
}

function buildOverpassRegionQuery(
  region,
  categoryMode = 'all',
  { aroundRadiusKm = null } = {},
) {
  if (typeof aroundRadiusKm === 'number') {
    const clauses = buildTagClauses(
      `(around:${Math.round(aroundRadiusKm * 1000)},${region.lat},${region.lng})`,
      categoryMode,
      { compact: false, elementType: 'nwr' },
    )
    return `[out:json][timeout:16];
(
${clauses}
);
out center tags ${REGION_RESULT_LIMIT};`
  }

  if (Array.isArray(region.boundingbox) && region.boundingbox.length === 4) {
    const [south, north, west, east] = region.boundingbox
    const isStateScale =
      ['state', 'territory', 'province', 'region', 'country', 'administrative'].includes(
        region.addressType,
      ) ||
      Math.abs(north - south) > 0.35 ||
      Math.abs(east - west) > 0.35
    const bboxExpr = `(${south},${west},${north},${east})`
    const clauses = buildTagClauses(bboxExpr, categoryMode, {
      compact: isStateScale,
      elementType: isStateScale ? 'node' : 'nwr',
    })
    return `[out:json][timeout:16];
(
${clauses}
);
out center tags ${REGION_RESULT_LIMIT};`
  }

  const areaId = buildOverpassAreaId(region.osmType, region.osmId)
  if (areaId) {
    const clauses = buildTagClauses('(area.searchArea)', categoryMode, {
      compact: true,
      elementType: 'node',
    })
    return `[out:json][timeout:25];
area(${areaId})->.searchArea;
(
${clauses}
);
out center tags ${REGION_RESULT_LIMIT};`
  }

  const clauses = buildTagClauses(`(around:25000,${region.lat},${region.lng})`, categoryMode)
  return `[out:json][timeout:25];
(
${clauses}
);
out center tags ${REGION_RESULT_LIMIT};`
}

function findReusableCacheEntry(lat, lng, radiusKm, categoryMode) {
  const now = Date.now()
  for (const [key, entry] of queryCache.entries()) {
    if (now - entry.timestamp > CACHE_TTL_MS) {
      queryCache.delete(key)
      continue
    }
    if (entry.kind !== 'radius' || entry.categoryMode !== categoryMode) continue
    const dist = haversineDistanceKm(lat, lng, entry.lat, entry.lng)
    if (dist <= CACHE_MATCH_DISTANCE_KM && entry.maxRadiusKm >= radiusKm) {
      return entry
    }
  }
  return null
}

function extractXmlRemark(xmlText) {
  const match = /<remark>([\s\S]*?)<\/remark>/i.exec(xmlText)
  return match ? match[1].trim() : null
}

async function fetchFromOverpassEndpoint(endpoint, query, externalSignal) {
  const controller = new AbortController()
  let timedOut = false

  const timeoutId = setTimeout(() => {
    timedOut = true
    controller.abort()
  }, REQUEST_TIMEOUT_MS)

  const onExternalAbort = () => controller.abort()
  if (externalSignal) {
    if (externalSignal.aborted) {
      clearTimeout(timeoutId)
      throw new DOMException('Aborted', 'AbortError')
    }
    externalSignal.addEventListener('abort', onExternalAbort, { once: true })
  }

  try {
    const url = `${endpoint}?data=${encodeURIComponent(query)}`
    const response = await fetch(url, {
      method: 'GET',
      signal: controller.signal,
    })

    if (response.status === 429) {
      temporarilySkippedEndpoints.add(endpoint)
      const err = new Error('Overpass API rate limit reached. Please wait a moment and try again.')
      err.code = 'RATE_LIMIT'
      throw err
    }

    if (response.status === 504 || response.status === 408) {
      const err = new Error('Overpass API timed out for this broad area. Trying a narrower query or retry shortly.')
      err.code = 'TIMEOUT'
      throw err
    }

    if (!response.ok) {
      throw new Error(`Overpass API returned HTTP ${response.status}.`)
    }

    const text = await response.text()
    const trimmed = text.trim()
    if (!trimmed || trimmed.startsWith('<')) {
      if (endpoint.includes('kumi.systems')) {
        temporarilySkippedEndpoints.add(endpoint)
      }
      const remark = extractXmlRemark(trimmed)
      throw new Error(
        remark ||
          'Public Overpass API server is temporarily busy. Please try again or search a specific city.',
      )
    }

    let data
    try {
      data = JSON.parse(trimmed)
    } catch {
      throw new Error('Invalid JSON received from Overpass API.')
    }

    if (data?.error) {
      if (/permanently banned|access denied/i.test(data.error)) {
        temporarilySkippedEndpoints.add(endpoint)
      }
      throw new Error(`Overpass API error: ${data.error}`)
    }

    if (!data || !Array.isArray(data.elements)) {
      throw new Error('Unexpected response format from Overpass API.')
    }

    return data.elements
  } catch (error) {
    if (error?.name === 'AbortError' && timedOut) {
      const timeoutErr = new Error('Overpass API request timed out after 32 seconds.')
      timeoutErr.code = 'TIMEOUT'
      throw timeoutErr
    }
    throw error
  } finally {
    clearTimeout(timeoutId)
    if (externalSignal) {
      externalSignal.removeEventListener('abort', onExternalAbort)
    }
  }
}

async function runOverpassWithFallback(query, signal) {
  const candidates = OVERPASS_ENDPOINTS.filter((ep) => !temporarilySkippedEndpoints.has(ep))
  const ordered = candidates.length > 0 ? candidates : OVERPASS_ENDPOINTS

  let lastError = null
  for (const endpoint of ordered) {
    try {
      return await fetchFromOverpassEndpoint(endpoint, query, signal)
    } catch (err) {
      if (err?.name === 'AbortError') {
        throw err
      }
      lastError = err
    }
  }
  throw lastError || new Error('Unable to reach Overpass API.')
}

export function clearOverpassCache() {
  queryCache.clear()
  regionSearchCache.clear()
}

export async function searchRegions(rawQuery, { signal } = {}) {
  const q = (rawQuery || '').trim()
  if (q.length < 2) return []

  const cacheKey = q.toLowerCase()
  const cached = regionSearchCache.get(cacheKey)
  if (cached && Date.now() - cached.timestamp < REGION_SEARCH_CACHE_TTL_MS) {
    return cached.results
  }

  const url = `${NOMINATIM_SEARCH_URL}?q=${encodeURIComponent(q)}&format=jsonv2&addressdetails=1&limit=6`
  const response = await fetch(url, {
    method: 'GET',
    headers: {
      Accept: 'application/json',
    },
    signal,
  })

  if (response.status === 429) {
    throw new Error('Place search rate limit reached. Please wait a moment and try again.')
  }
  if (!response.ok) {
    throw new Error(`Place search failed with HTTP ${response.status}.`)
  }

  const items = await response.json()
  if (!Array.isArray(items)) return []

  const results = items
    .filter((item) => item?.lat && item?.lon)
    .map((item) => ({
      key: `${item.osm_type}:${item.osm_id}`,
      osmType: item.osm_type,
      osmId: Number(item.osm_id),
      lat: Number(item.lat),
      lng: Number(item.lon),
      displayName: item.display_name,
      shortName: item.name || item.display_name.split(',')[0],
      addressType: item.addresstype || item.type || 'place',
      boundingbox: Array.isArray(item.boundingbox)
        ? item.boundingbox.map((v) => Number(v))
        : null,
    }))

  regionSearchCache.set(cacheKey, {
    timestamp: Date.now(),
    results,
  })

  return results
}

export async function fetchNearbyPlaces({
  lat,
  lng,
  radiusKm = DEFAULT_RADIUS_KM,
  categoryMode = 'pharmacy',
  forceRefresh = false,
  signal,
}) {
  if (!forceRefresh) {
    const cached = findReusableCacheEntry(lat, lng, radiusKm, categoryMode)
    if (cached) {
      return {
        places: processOverpassElements(cached.elements, lat, lng, radiusKm),
        fromCache: true,
        fetchedAt: cached.timestamp,
      }
    }
  }

  const requestKey = `radius:${lat.toFixed(4)},${lng.toFixed(4)}:${categoryMode}:${radiusKm}`
  if (!forceRefresh && inFlightRequests.has(requestKey)) {
    const elements = await inFlightRequests.get(requestKey)
    return {
      places: processOverpassElements(elements, lat, lng, radiusKm),
      fromCache: false,
      fetchedAt: Date.now(),
    }
  }

  const radiusMeters = Math.round(radiusKm * 1000)
  const query = buildOverpassQuery(lat, lng, radiusMeters, categoryMode)
  const fetchPromise = (async () => {
    try {
      return await runOverpassWithFallback(query, signal)
    } catch (firstErr) {
      if (firstErr?.name === 'AbortError') throw firstErr
      // Fast node-only fallback when full nwr (ways/relations) times out on public Overpass mirrors
      const fastNodeQuery = buildOverpassQuery(lat, lng, radiusMeters, categoryMode, {
        elementType: 'node',
        compact: false,
      })
      return await runOverpassWithFallback(fastNodeQuery, signal)
    }
  })()
  inFlightRequests.set(requestKey, fetchPromise)

  try {
    const elements = await fetchPromise
    const now = Date.now()
    const cacheKey = `radius:${lat.toFixed(3)},${lng.toFixed(3)}:${categoryMode}:${radiusKm}`
    queryCache.set(cacheKey, {
      kind: 'radius',
      lat,
      lng,
      categoryMode,
      maxRadiusKm: radiusKm,
      elements,
      timestamp: now,
    })

    return {
      places: processOverpassElements(elements, lat, lng, radiusKm),
      fromCache: false,
      fetchedAt: now,
    }
  } finally {
    inFlightRequests.delete(requestKey)
  }
}

export async function fetchPlacesByRegion({
  region,
  categoryMode = 'all',
  userLocation = null,
  forceRefresh = false,
  signal,
}) {
  const refLat = userLocation ? userLocation.lat : region.lat
  const refLng = userLocation ? userLocation.lng : region.lng
  const cacheKey = `region:${region.osmType}:${region.osmId}:${categoryMode}`

  if (!forceRefresh) {
    const cached = queryCache.get(cacheKey)
    if (cached && Date.now() - cached.timestamp < CACHE_TTL_MS) {
      return {
        places: processOverpassElements(cached.elements, refLat, refLng, null),
        fromCache: true,
        fetchedAt: cached.timestamp,
        capped: cached.elements.length >= REGION_RESULT_LIMIT,
        fallbackRadiusKm: cached.fallbackRadiusKm || null,
      }
    }
  }

  if (!forceRefresh && inFlightRequests.has(cacheKey)) {
    const result = await inFlightRequests.get(cacheKey)
    return {
      places: processOverpassElements(result.elements, refLat, refLng, null),
      fromCache: false,
      fetchedAt: Date.now(),
      capped: result.elements.length >= REGION_RESULT_LIMIT,
      fallbackRadiusKm: result.fallbackRadiusKm || null,
    }
  }

  const fetchPromise = (async () => {
    const primaryQuery = buildOverpassRegionQuery(region, categoryMode)
    try {
      const elements = await runOverpassWithFallback(primaryQuery, signal)
      if (elements.length > 0) {
        return { elements, fallbackRadiusKm: null }
      }
    } catch (firstErr) {
      if (firstErr?.name === 'AbortError') throw firstErr
    }

    // Fast fallback around state's capital / hub city when statewide bbox times out or is empty
    const fallbackQuery = buildOverpassRegionQuery(region, categoryMode, {
      aroundRadiusKm: 25,
    })
    const elements = await runOverpassWithFallback(fallbackQuery, signal)
    return { elements, fallbackRadiusKm: 25 }
  })()

  inFlightRequests.set(cacheKey, fetchPromise)

  try {
    const { elements, fallbackRadiusKm } = await fetchPromise
    const now = Date.now()
    queryCache.set(cacheKey, {
      kind: 'region',
      categoryMode,
      elements,
      fallbackRadiusKm,
      timestamp: now,
    })

    return {
      places: processOverpassElements(elements, refLat, refLng, null),
      fromCache: false,
      fetchedAt: now,
      capped: elements.length >= REGION_RESULT_LIMIT,
      fallbackRadiusKm,
    }
  } finally {
    inFlightRequests.delete(cacheKey)
  }
}

export async function fetchNearbyPharmacies(options) {
  const result = await fetchNearbyPlaces({ ...options, categoryMode: 'pharmacy' })
  return {
    pharmacies: result.places,
    fromCache: result.fromCache,
    fetchedAt: result.fetchedAt,
  }
}

export async function fetchNearbyHospitals(options) {
  const result = await fetchNearbyPlaces({ ...options, categoryMode: 'hospital' })
  return {
    hospitals: result.places,
    fromCache: result.fromCache,
    fetchedAt: result.fetchedAt,
  }
}
