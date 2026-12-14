import { useCallback, useEffect, useState } from 'react'

function extractHeadingDegrees(event) {
  if (!event) return null
  if (typeof event.webkitCompassHeading === 'number' && !Number.isNaN(event.webkitCompassHeading)) {
    return ((event.webkitCompassHeading % 360) + 360) % 360
  }
  if (event.absolute === true && typeof event.alpha === 'number' && !Number.isNaN(event.alpha)) {
    return ((360 - event.alpha) % 360 + 360) % 360
  }
  if (event.type === 'deviceorientationabsolute' && typeof event.alpha === 'number' && !Number.isNaN(event.alpha)) {
    return ((360 - event.alpha) % 360 + 360) % 360
  }
  return null
}

function hasIosPermissionApi() {
  return (
    typeof window !== 'undefined' &&
    typeof window.DeviceOrientationEvent !== 'undefined' &&
    typeof window.DeviceOrientationEvent.requestPermission === 'function'
  )
}

export function useDeviceCompass(enabled = true) {
  const [deviceHeading, setDeviceHeading] = useState(null)
  const [permissionState, setPermissionState] = useState(() =>
    hasIosPermissionApi() ? 'prompt' : 'granted',
  )
  const [sensorError, setSensorError] = useState('')

  const requestSensorPermission = useCallback(async () => {
    setSensorError('')
    if (!hasIosPermissionApi()) {
      setPermissionState('granted')
      return true
    }
    try {
      const response = await window.DeviceOrientationEvent.requestPermission()
      if (response === 'granted') {
        setPermissionState('granted')
        return true
      }
      setPermissionState('denied')
      setSensorError('Compass sensor permission was denied. Showing North-Up bearing mode.')
      return false
    } catch {
      setPermissionState('denied')
      setSensorError('Unable to access motion compass sensor. Showing North-Up bearing mode.')
      return false
    }
  }, [])

  useEffect(() => {
    if (!enabled || permissionState !== 'granted' || typeof window === 'undefined') {
      return
    }

    const handleOrientation = (event) => {
      const heading = extractHeadingDegrees(event)
      if (heading !== null) {
        setDeviceHeading(heading)
      }
    }

    window.addEventListener('deviceorientationabsolute', handleOrientation, true)
    window.addEventListener('deviceorientation', handleOrientation, true)

    return () => {
      window.removeEventListener('deviceorientationabsolute', handleOrientation, true)
      window.removeEventListener('deviceorientation', handleOrientation, true)
    }
  }, [enabled, permissionState])

  return {
    deviceHeading: enabled ? deviceHeading : null,
    sensorMode: deviceHeading !== null ? 'live' : 'north-up',
    needsIosPermission: hasIosPermissionApi() && permissionState === 'prompt',
    permissionDenied: permissionState === 'denied',
    sensorError,
    requestSensorPermission,
  }
}
