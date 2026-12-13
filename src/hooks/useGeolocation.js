import { useCallback, useState } from 'react'

function getPositionPromise(options) {
  return new Promise((resolve, reject) => {
    let settled = false
    const safetyTimer = setTimeout(() => {
      if (settled) return
      settled = true
      reject({ code: 3, message: 'Location request timed out.' })
    }, (options.timeout ?? 10000) + 2000)

    navigator.geolocation.getCurrentPosition(
      (position) => {
        if (settled) return
        settled = true
        clearTimeout(safetyTimer)
        resolve(position)
      },
      (error) => {
        if (settled) return
        settled = true
        clearTimeout(safetyTimer)
        reject(error)
      },
      options,
    )
  })
}

function mapGeolocationError(error) {
  const rawMessage = error?.message ? String(error.message) : ''
  switch (error?.code) {
    case 1: // PERMISSION_DENIED
      return {
        code: 'PERMISSION_DENIED',
        rawMessage,
        message:
          'Location permission was denied or blocked by the browser/OS. Enable Location Services & browser site permission, or pick a location manually on the map.',
      }
    case 3: // TIMEOUT
      return {
        code: 'TIMEOUT',
        rawMessage,
        message:
          'GPS location request timed out. Try refreshing your location or select a location manually on the map.',
      }
    case 2: // POSITION_UNAVAILABLE
    default:
      return {
        code: 'POSITION_UNAVAILABLE',
        rawMessage,
        message:
          'Your current position could not be determined (common on desktops without GPS or when OS location services are off). Pick a location manually on the map or retry.',
      }
  }
}

export function useGeolocation() {
  const [locating, setLocating] = useState(false)
  const [geoError, setGeoError] = useState(null)

  const clearGeoError = useCallback(() => {
    setGeoError(null)
  }, [])

  const requestLocation = useCallback(async () => {
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      setGeoError({
        code: 'UNSUPPORTED',
        rawMessage: '',
        message:
          'Geolocation is not supported by this browser. You can pick a location manually on the map.',
      })
      return null
    }

    if (typeof window !== 'undefined' && window.isSecureContext === false) {
      setGeoError({
        code: 'INSECURE_ORIGIN',
        rawMessage: 'Geolocation requires HTTPS or localhost.',
        message:
          'Browser GPS requires a secure context (HTTPS or http://localhost). Please use HTTPS/localhost or pick a location manually on the map.',
      })
      return null
    }

    setLocating(true)
    setGeoError(null)

    try {
      // First try high-accuracy GPS
      const position = await getPositionPromise({
        enableHighAccuracy: true,
        timeout: 8000,
        maximumAge: 60000,
      })

      setLocating(false)
      setGeoError(null)
      return {
        lat: position.coords.latitude,
        lng: position.coords.longitude,
        accuracyMeters: position.coords.accuracy,
        source: 'gps',
      }
    } catch (firstError) {
      // If permission was explicitly denied, do not retry
      if (firstError?.code === 1) {
        setLocating(false)
        setGeoError(mapGeolocationError(firstError))
        return null
      }

      // Fall back to standard/network accuracy (much more reliable on laptops/desktops)
      try {
        const fallbackPosition = await getPositionPromise({
          enableHighAccuracy: false,
          timeout: 10000,
          maximumAge: 300000,
        })

        setLocating(false)
        setGeoError(null)
        return {
          lat: fallbackPosition.coords.latitude,
          lng: fallbackPosition.coords.longitude,
          accuracyMeters: fallbackPosition.coords.accuracy,
          source: 'gps',
        }
      } catch (fallbackError) {
        setLocating(false)
        setGeoError(mapGeolocationError(fallbackError))
        return null
      }
    }
  }, [])

  return {
    locating,
    geoError,
    clearGeoError,
    requestLocation,
  }
}
