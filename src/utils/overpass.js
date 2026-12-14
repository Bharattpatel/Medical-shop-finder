import { haversineDistanceKm } from './distance.js'

export const RADIUS_OPTIONS_KM = [1, 3, 5, 10]
export const DEFAULT_RADIUS_KM = 5

const OVERPASS_ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
  'https://overpass.osm.ch/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
]

const CACHE_TTL_MS = 5 * 60 * 1000 // 5 minutes brief cache for fair-use
const CACHE_MATCH_DISTANCE_KM = 0.15 // Reuse cache if user moved <= 150m
const REQUEST_TIMEOUT_MS = 22000

const queryCache = new Map()
const inFlightRequests = new Map()

function buildAddress(tags = {}) {
  if (tags['addr:full']) {
    return tags['addr:full'].trim()
  }

  const streetLine = [tags['addr:housenumber'], tags['addr:street']].filter(Boolean).join(' ').trim()
  const locality = tags['addr:suburb'] || tags['addr:neighbourhood'] || tags['addr:quarter']
  const city = tags['addr:city'] || tags['addr:town'] || tags['addr:village'] || tags['addr:municipality']
  const postcode = tags['addr:postcode']

  const parts = [streetLine, locality, city, postcode].filter((part) => Boolean(part && String(part).trim()))
  return parts.length > 0 ? parts.join(', ') : null
}

function resolveCategory(tags = {}) {
  if (tags.amenity === 'hospital' || tags.healthcare === 'hospital') return 'Hospital'
  if (tags.amenity === 'clinic' || tags.healthcare === 'clinic') return 'Clinic'
  if (tags.amenity === 'pharmacy') return 'Pharmacy'
  if (tags.shop === 'chemist') return 'Chemist'
  return 'Pharmacy'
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

  const distanceKm = haversineDistanceKm(centerLat, centerLng, lat, lng)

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
    operator: tags.operator || null,
    dispensing: tags.dispensing || null,
    wheelchair: tags.wheelchair || null,
    distanceKm,
  }
}

export function processOverpassElements(elements, centerLat, centerLng, radiusKm) {
  const deduped = new Map()

  for (const el of elements) {
    const normalized = normalizeOsmElement(el, centerLat, centerLng)
    if (!normalized) continue
    if (normalized.distanceKm > radiusKm) continue
    if (!deduped.has(normalized.id)) {
      deduped.set(normalized.id, normalized)
    }
  }

  return Array.from(deduped.values()).sort((a, b) => a.distanceKm - b.distanceKm)
}

function buildOverpassQuery(lat, lng, radiusMeters, categoryMode = 'pharmacy') {
  if (categoryMode === 'hospital') {
    return `[out:json][timeout:25];
(
  nwr["amenity"="hospital"](around:${radiusMeters},${lat},${lng});
  nwr["healthcare"="hospital"](around:${radiusMeters},${lat},${lng});
  nwr["amenity"="clinic"](around:${radiusMeters},${lat},${lng});
);
out center tags;`
  }

  return `[out:json][timeout:25];
(
  nwr["amenity"="pharmacy"](around:${radiusMeters},${lat},${lng});
  nwr["shop"="chemist"](around:${radiusMeters},${lat},${lng});
);
out center tags;`
}

function findReusableCacheEntry(lat, lng, radiusKm, categoryMode) {
  const now = Date.now()
  for (const [key, entry] of queryCache.entries()) {
    if (now - entry.timestamp > CACHE_TTL_MS) {
      queryCache.delete(key)
      continue
    }
    if (entry.categoryMode !== categoryMode) continue
    const dist = haversineDistanceKm(lat, lng, entry.lat, entry.lng)
    if (dist <= CACHE_MATCH_DISTANCE_KM && entry.maxRadiusKm >= radiusKm) {
      return entry
    }
  }
  return null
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
      const err = new Error('Overpass API rate limit reached. Please wait a moment and try again.')
      err.code = 'RATE_LIMIT'
      throw err
    }

    if (response.status === 504 || response.status === 408) {
      const err = new Error('Overpass API request timed out. Try a smaller radius or retry shortly.')
      err.code = 'TIMEOUT'
      throw err
    }

    if (!response.ok) {
      throw new Error(`Overpass API returned HTTP ${response.status}.`)
    }

    const text = await response.text()
    const trimmed = text.trim()
    if (!trimmed || trimmed.startsWith('<')) {
      throw new Error('Overpass API mirror returned an XML/HTML error response.')
    }

    let data
    try {
      data = JSON.parse(trimmed)
    } catch {
      throw new Error('Invalid JSON received from Overpass API.')
    }

    if (data?.error) {
      throw new Error(`Overpass API error: ${data.error}`)
    }

    if (!data || !Array.isArray(data.elements)) {
      throw new Error('Unexpected response format from Overpass API.')
    }

    return data.elements
  } catch (error) {
    if (error?.name === 'AbortError' && timedOut) {
      const timeoutErr = new Error('Overpass API request timed out after 22 seconds.')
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

export function clearOverpassCache() {
  queryCache.clear()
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

  const requestKey = `${lat.toFixed(4)},${lng.toFixed(4)}:${categoryMode}:${radiusKm}`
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
    let lastError = null
    for (const endpoint of OVERPASS_ENDPOINTS) {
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
  })()

  inFlightRequests.set(requestKey, fetchPromise)

  try {
    const elements = await fetchPromise
    const now = Date.now()
    const cacheKey = `${lat.toFixed(3)},${lng.toFixed(3)}:${categoryMode}:${radiusKm}`
    queryCache.set(cacheKey, {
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
