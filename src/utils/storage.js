const FAVORITES_KEY = 'medinear_favorites_v1'
const SETTINGS_KEY = 'medinear_settings_v1'
const CONSENTED_LOCATION_KEY = 'medinear_saved_location_v1'

export const DEFAULT_SETTINGS = {
  theme: 'system', // 'light' | 'dark' | 'system'
  defaultRadiusKm: 5,
  locationConsent: false,
}

export function loadFavorites() {
  try {
    const raw = localStorage.getItem(FAVORITES_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

export function saveFavorites(favorites) {
  try {
    localStorage.setItem(FAVORITES_KEY, JSON.stringify(favorites))
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function loadSettings() {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY)
    if (!raw) return { ...DEFAULT_SETTINGS }
    const parsed = JSON.parse(raw)
    return {
      theme: ['light', 'dark', 'system'].includes(parsed?.theme) ? parsed.theme : 'system',
      defaultRadiusKm: [1, 3, 5, 10].includes(parsed?.defaultRadiusKm)
        ? parsed.defaultRadiusKm
        : 5,
      locationConsent: Boolean(parsed?.locationConsent),
    }
  } catch {
    return { ...DEFAULT_SETTINGS }
  }
}

export function saveSettings(settings) {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings))
    if (!settings.locationConsent) {
      clearConsentedLocation()
    }
  } catch {
    // Ignore storage errors gracefully
  }
}

/**
 * Loads saved coordinates ONLY when explicit consent is enabled.
 */
export function loadConsentedLocation(hasConsent) {
  if (!hasConsent) return null
  try {
    const raw = localStorage.getItem(CONSENTED_LOCATION_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    if (typeof parsed?.lat === 'number' && typeof parsed?.lng === 'number') {
      return {
        lat: parsed.lat,
        lng: parsed.lng,
        source: parsed.source === 'manual' ? 'manual' : 'gps',
        updatedAt: parsed.updatedAt || null,
      }
    }
    return null
  } catch {
    return null
  }
}

/**
 * Persists user coordinates ONLY when explicit consent is enabled.
 */
export function saveConsentedLocation(location, hasConsent) {
  if (!hasConsent || !location) {
    clearConsentedLocation()
    return
  }
  try {
    localStorage.setItem(
      CONSENTED_LOCATION_KEY,
      JSON.stringify({
        lat: location.lat,
        lng: location.lng,
        source: location.source,
        updatedAt: Date.now(),
      }),
    )
  } catch {
    // Ignore storage errors gracefully
  }
}

export function clearConsentedLocation() {
  try {
    localStorage.removeItem(CONSENTED_LOCATION_KEY)
  } catch {
    // Ignore storage errors gracefully
  }
}
