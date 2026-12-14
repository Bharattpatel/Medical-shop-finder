const EARTH_RADIUS_KM = 6371

const CARDINALS = [
  { short: 'N', full: 'North' },
  { short: 'NE', full: 'North-East' },
  { short: 'E', full: 'East' },
  { short: 'SE', full: 'South-East' },
  { short: 'S', full: 'South' },
  { short: 'SW', full: 'South-West' },
  { short: 'W', full: 'West' },
  { short: 'NW', full: 'North-West' },
]

function toRadians(degrees) {
  return (degrees * Math.PI) / 180
}

/**
 * Computes straight-line great-circle distance between two coordinates in kilometers
 * using the Haversine formula.
 */
export function haversineDistanceKm(lat1, lng1, lat2, lng2) {
  const dLat = toRadians(lat2 - lat1)
  const dLng = toRadians(lng2 - lng1)
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRadians(lat1)) *
      Math.cos(toRadians(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2)
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
  return EARTH_RADIUS_KM * c
}

/**
 * Computes initial forward bearing (azimuth) in degrees [0, 360) from point 1 to point 2.
 * 0° = North, 90° = East, 180° = South, 270° = West.
 */
export function calculateBearingDegrees(lat1, lng1, lat2, lng2) {
  const lat1Rad = toRadians(lat1)
  const lat2Rad = toRadians(lat2)
  const dLng = toRadians(lng2 - lng1)

  const y = Math.sin(dLng) * Math.cos(lat2Rad)
  const x =
    Math.cos(lat1Rad) * Math.sin(lat2Rad) -
    Math.sin(lat1Rad) * Math.cos(lat2Rad) * Math.cos(dLng)

  const deg = (Math.atan2(y, x) * 180) / Math.PI
  return (deg + 360) % 360
}

/**
 * Converts a bearing in degrees [0, 360) to a cardinal direction label.
 */
export function getCardinalDirection(bearingDeg) {
  if (typeof bearingDeg !== 'number' || Number.isNaN(bearingDeg)) {
    return { short: '--', full: 'Unknown' }
  }
  const normalized = ((bearingDeg % 360) + 360) % 360
  const index = Math.round(normalized / 45) % 8
  return CARDINALS[index]
}

/**
 * Formats an approximate straight-line distance for display.
 */
export function formatApproxDistance(distanceKm) {
  if (typeof distanceKm !== 'number' || Number.isNaN(distanceKm)) {
    return 'Distance unavailable'
  }
  if (distanceKm < 1) {
    const meters = Math.max(10, Math.round((distanceKm * 1000) / 10) * 10)
    return `~${meters} m`
  }
  if (distanceKm < 10) {
    return `~${distanceKm.toFixed(1)} km`
  }
  return `~${Math.round(distanceKm)} km`
}

/**
 * Builds a Google Maps navigation URL using destination coordinates without requiring an API key.
 */
export function getGoogleMapsDirectionsUrl(lat, lng) {
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`${lat},${lng}`)}`
}
