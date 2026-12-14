import {
  AlertTriangle,
  Building2,
  Compass,
  Crosshair,
  ExternalLink,
  LocateFixed,
  MapPin,
  Navigation,
  Phone,
  Pill,
  RefreshCw,
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useDeviceCompass } from '../hooks/useDeviceCompass.js'
import {
  calculateBearingDegrees,
  formatApproxDistance,
  getCardinalDirection,
  getGoogleMapsDirectionsUrl,
  haversineDistanceKm,
} from '../utils/distance.js'
import { fetchNearbyHospitals } from '../utils/overpass.js'

const CATEGORY_TABS = [
  { id: 'all', label: 'All Medical & Hospitals' },
  { id: 'pharmacy', label: 'Pharmacies / Medical' },
  { id: 'hospital', label: 'Hospitals & Clinics' },
]

export function CompassView({
  location,
  locating,
  radiusKm,
  pharmacies,
  selectedTargetId,
  onSelectTargetId,
  onRequestGps,
  onPickOnMap,
}) {
  const [categoryFilter, setCategoryFilter] = useState('all')
  const [hospitals, setHospitals] = useState([])
  const [loadingHospitals, setLoadingHospitals] = useState(false)
  const [hospitalError, setHospitalError] = useState(null)

  const {
    deviceHeading,
    sensorMode,
    needsIosPermission,
    sensorError,
    requestSensorPermission,
  } = useDeviceCompass(Boolean(location))

  // Fetch nearby hospitals & clinics when location/radius changes and hospital data is needed
  useEffect(() => {
    if (!location || categoryFilter === 'pharmacy') {
      return
    }

    const controller = new AbortController()
    let active = true

    async function loadHospitals() {
      await Promise.resolve()
      if (!active) return
      setLoadingHospitals(true)
      setHospitalError(null)
      try {
        const result = await fetchNearbyHospitals({
          lat: location.lat,
          lng: location.lng,
          radiusKm,
          signal: controller.signal,
        })
        if (!active) return
        setHospitals(result.hospitals)
      } catch (err) {
        if (!active || err?.name === 'AbortError') return
        setHospitalError(err?.message || 'Unable to load nearby hospitals.')
      } finally {
        if (active) setLoadingHospitals(false)
      }
    }

    loadHospitals()
    return () => {
      active = false
      controller.abort()
    }
  }, [location, radiusKm, categoryFilter])

  const combinedTargets = useMemo(() => {
    if (!location) return []
    const map = new Map()

    const matchesCategory = (item) => {
      if (categoryFilter === 'all') return true
      const isHospital = item.category === 'Hospital' || item.category === 'Clinic'
      return categoryFilter === 'hospital' ? isHospital : !isHospital
    }

    for (const item of pharmacies) {
      if (matchesCategory(item) && !map.has(item.id)) {
        map.set(item.id, item)
      }
    }

    if (categoryFilter === 'hospital' || categoryFilter === 'all') {
      for (const item of hospitals) {
        if (matchesCategory(item) && !map.has(item.id)) {
          map.set(item.id, item)
        }
      }
    }

    return Array.from(map.values())
      .map((item) => {
        const distanceKm = haversineDistanceKm(location.lat, location.lng, item.lat, item.lng)
        const bearingDeg = calculateBearingDegrees(location.lat, location.lng, item.lat, item.lng)
        return {
          ...item,
          distanceKm,
          bearingDeg,
          cardinal: getCardinalDirection(bearingDeg),
        }
      })
      .sort((a, b) => a.distanceKm - b.distanceKm)
  }, [location, categoryFilter, pharmacies, hospitals])

  const activeTarget = useMemo(() => {
    if (combinedTargets.length === 0) return null
    return combinedTargets.find((t) => t.id === selectedTargetId) || combinedTargets[0]
  }, [combinedTargets, selectedTargetId])

  const roseRotation = deviceHeading !== null ? -deviceHeading : 0
  const needleRotation = activeTarget
    ? deviceHeading !== null
      ? (activeTarget.bearingDeg - deviceHeading + 360) % 360
      : activeTarget.bearingDeg
    : 0

  if (!location) {
    return (
      <div className="animate-fade-slide-up rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-sm dark:border-slate-800 dark:bg-[#0d1f3a]">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400">
          <Compass className="h-7 w-7" />
        </div>
        <h1 className="mt-4 text-lg font-extrabold text-[#0b1b34] dark:text-white">
          Enable Location for Medical Compass
        </h1>
        <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-slate-500 dark:text-slate-400">
          To point you toward the nearest pharmacy, medical store, or hospital, MediNear needs your
          current GPS location or a manually chosen pin on the map.
        </p>
        <div className="mt-5 flex flex-wrap justify-center gap-2.5">
          <button
            type="button"
            onClick={onRequestGps}
            disabled={locating}
            className="inline-flex items-center gap-2 rounded-2xl bg-emerald-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-emerald-700 disabled:opacity-60"
          >
            <LocateFixed className={`h-4 w-4 ${locating ? 'animate-spin' : ''}`} />
            {locating ? 'Detecting GPS...' : 'Use My GPS Location'}
          </button>
          <button
            type="button"
            onClick={onPickOnMap}
            className="inline-flex items-center gap-2 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm font-semibold text-[#0b1b34] hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          >
            <Crosshair className="h-4 w-4" />
            Pick on Map
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="animate-fade-slide-up space-y-4">
      {/* Category & Sensor Header */}
      <section className="rounded-3xl border border-slate-200/90 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-[#0d1f3a]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-lg font-extrabold text-[#0b1b34] dark:text-white">
              Medical &amp; Hospital Compass
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Straight-line bearing from your {location.source === 'gps' ? 'GPS' : 'selected'}{' '}
              location within {radiusKm} km.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-semibold ${
                sensorMode === 'live'
                  ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-500/25 dark:bg-emerald-500/15 dark:text-emerald-300'
                  : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  sensorMode === 'live' ? 'bg-emerald-500 animate-pulse' : 'bg-slate-400'
                }`}
              />
              {sensorMode === 'live'
                ? `Live Phone Compass (${Math.round(deviceHeading)}°)`
                : 'North-Up Bearing Mode'}
            </span>

            <button
              type="button"
              onClick={onRequestGps}
              disabled={locating}
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 disabled:opacity-60 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${locating ? 'animate-spin' : ''}`} />
              Update GPS
            </button>
          </div>
        </div>

        {/* Category Switcher */}
        <div className="mt-3 flex flex-wrap gap-1.5 border-t border-slate-100 pt-3 dark:border-slate-800">
          {CATEGORY_TABS.map((tab) => {
            const active = categoryFilter === tab.id
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setCategoryFilter(tab.id)}
                className={`rounded-xl px-3 py-1.5 text-xs font-bold transition-all ${
                  active
                    ? 'bg-[#0b1b34] text-white shadow-xs dark:bg-emerald-500 dark:text-[#071121]'
                    : 'bg-slate-100 text-slate-600 hover:bg-emerald-50 hover:text-emerald-700 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                {tab.label}
              </button>
            )
          })}

          {needsIosPermission && (
            <button
              type="button"
              onClick={requestSensorPermission}
              className="ml-auto rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
            >
              Enable Live Phone Compass
            </button>
          )}
        </div>

        {sensorError && (
          <p className="mt-2 text-xs text-amber-600 dark:text-amber-400">{sensorError}</p>
        )}
      </section>

      {hospitalError && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-950 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-200"
        >
          <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
          <span>{hospitalError}</span>
        </div>
      )}

      {/* Main Compass Dial + Active Target Card */}
      <div className="grid gap-4 lg:grid-cols-12">
        <section className="flex flex-col items-center justify-center rounded-3xl border border-slate-200/90 bg-white p-6 shadow-sm lg:col-span-6 dark:border-slate-800 dark:bg-[#0d1f3a]">
          {activeTarget ? (
            <>
              <div className="relative flex h-64 w-64 items-center justify-center sm:h-72 sm:w-72">
                {/* Rotating Cardinal Dial */}
                <svg
                  viewBox="0 0 240 240"
                  style={{
                    transform: `rotate(${roseRotation}deg)`,
                    transition: 'transform 0.25s ease-out',
                  }}
                  className="h-full w-full"
                  aria-label="Compass rose"
                >
                  <circle
                    cx="120"
                    cy="120"
                    r="110"
                    className="fill-slate-50 stroke-slate-200 dark:fill-[#081529] dark:stroke-slate-700"
                    strokeWidth="2"
                  />
                  <circle
                    cx="120"
                    cy="120"
                    r="86"
                    fill="none"
                    className="stroke-slate-200/80 dark:stroke-slate-800"
                    strokeWidth="1"
                    strokeDasharray="4 4"
                  />

                  {/* Degree ticks every 30° */}
                  {Array.from({ length: 12 }).map((_, i) => {
                    const angle = i * 30
                    const isMajor = angle % 90 === 0
                    return (
                      <line
                        key={angle}
                        x1="120"
                        y1={isMajor ? '12' : '16'}
                        x2="120"
                        y2={isMajor ? '24' : '22'}
                        transform={`rotate(${angle} 120 120)`}
                        className={
                          angle === 0
                            ? 'stroke-rose-500'
                            : 'stroke-slate-400 dark:stroke-slate-500'
                        }
                        strokeWidth={isMajor ? '2.5' : '1.5'}
                        strokeLinecap="round"
                      />
                    )
                  })}

                  {/* N / E / S / W labels */}
                  <text
                    x="120"
                    y="40"
                    textAnchor="middle"
                    className="fill-rose-600 text-xs font-extrabold dark:fill-rose-400"
                  >
                    N
                  </text>
                  <text
                    x="202"
                    y="124"
                    textAnchor="middle"
                    className="fill-slate-500 text-xs font-bold dark:fill-slate-400"
                  >
                    E
                  </text>
                  <text
                    x="120"
                    y="208"
                    textAnchor="middle"
                    className="fill-slate-500 text-xs font-bold dark:fill-slate-400"
                  >
                    S
                  </text>
                  <text
                    x="38"
                    y="124"
                    textAnchor="middle"
                    className="fill-slate-500 text-xs font-bold dark:fill-slate-400"
                  >
                    W
                  </text>
                </svg>

                {/* Target Direction Needle */}
                <svg
                  viewBox="0 0 240 240"
                  style={{
                    transform: `rotate(${needleRotation}deg)`,
                    transition: 'transform 0.25s ease-out',
                  }}
                  className="pointer-events-none absolute inset-0 h-full w-full"
                  aria-hidden="true"
                >
                  {/* Emerald pointer */}
                  <polygon
                    points="120,28 133,120 120,106 107,120"
                    className="fill-emerald-600 dark:fill-emerald-400"
                  />
                  {/* Tail */}
                  <polygon
                    points="120,192 127,120 120,132 113,120"
                    className="fill-slate-300 dark:fill-slate-600"
                  />
                </svg>

                {/* Center Readout Badge */}
                <div className="absolute flex h-24 w-24 flex-col items-center justify-center rounded-full border-2 border-emerald-500/40 bg-white/95 text-center shadow-md backdrop-blur dark:bg-[#0b1b34]/95">
                  <span className="text-lg font-black text-[#0b1b34] dark:text-white">
                    {Math.round(activeTarget.bearingDeg)}°
                  </span>
                  <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                    {activeTarget.cardinal.short}
                  </span>
                  <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                    {formatApproxDistance(activeTarget.distanceKm)}
                  </span>
                </div>
              </div>

              {/* Direction Summary & Actions */}
              <div className="mt-4 w-full space-y-3 text-center">
                <div className="rounded-2xl bg-emerald-50 px-4 py-3 dark:bg-emerald-500/15">
                  <p className="text-xs font-bold text-emerald-800 dark:text-emerald-300">
                    Head {formatApproxDistance(activeTarget.distanceKm)} {activeTarget.cardinal.full}{' '}
                    ({Math.round(activeTarget.bearingDeg)}°)
                  </p>
                  <p className="mt-0.5 truncate text-sm font-extrabold text-[#0b1b34] dark:text-white">
                    {activeTarget.name || `Unnamed ${activeTarget.category}`}
                  </p>
                  <p className="mt-0.5 truncate text-[11px] text-slate-600 dark:text-slate-300">
                    {activeTarget.address || 'Address unavailable'}
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  <a
                    href={getGoogleMapsDirectionsUrl(activeTarget.lat, activeTarget.lng)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-2 rounded-2xl bg-emerald-600 px-4 py-2 text-sm font-bold text-white hover:bg-emerald-700 dark:bg-emerald-500 dark:text-[#071121]"
                  >
                    <Navigation className="h-4 w-4" />
                    Get Directions
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>

                  {activeTarget.phone && (
                    <a
                      href={`tel:${activeTarget.phone.replace(/\s+/g, '')}`}
                      className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-2 text-sm font-semibold text-emerald-700 hover:bg-emerald-100 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300"
                    >
                      <Phone className="h-4 w-4" />
                      Call
                    </a>
                  )}
                </div>

                <p className="text-[11px] text-slate-400 dark:text-slate-500">
                  {sensorMode === 'live'
                    ? 'Point your phone forward — the green arrow rotates live toward your destination.'
                    : 'No phone magnetometer detected on this device; arrow shows true North-Up bearing.'}
                </p>
              </div>
            </>
          ) : (
            <div className="py-10 text-center">
              <Compass className="mx-auto h-10 w-10 text-slate-400" />
              <p className="mt-3 text-sm font-bold text-[#0b1b34] dark:text-white">
                {loadingHospitals
                  ? 'Searching nearby hospitals & clinics...'
                  : `No nearby places found within ${radiusKm} km`}
              </p>
            </div>
          )}
        </section>

        {/* Nearby Target Picker List */}
        <section className="rounded-3xl border border-slate-200/90 bg-white p-4 shadow-sm lg:col-span-6 dark:border-slate-800 dark:bg-[#0d1f3a]">
          <div className="flex items-center justify-between gap-2 pb-3">
            <h2 className="text-sm font-extrabold text-[#0b1b34] dark:text-white">
              Select Destination ({combinedTargets.length})
            </h2>
            {loadingHospitals && (
              <span className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                Loading hospitals...
              </span>
            )}
          </div>

          <div className="max-h-[430px] space-y-2 overflow-y-auto pr-1">
            {combinedTargets.map((target) => {
              const isSelected = activeTarget?.id === target.id
              const isHospital = target.category === 'Hospital' || target.category === 'Clinic'
              return (
                <button
                  key={target.id}
                  type="button"
                  onClick={() => onSelectTargetId(target.id)}
                  className={`flex w-full items-center justify-between gap-3 rounded-2xl border p-3 text-left transition-all ${
                    isSelected
                      ? 'border-emerald-500 bg-emerald-50/80 ring-1 ring-emerald-500/30 dark:border-emerald-400 dark:bg-emerald-500/15'
                      : 'border-slate-200 bg-slate-50/60 hover:border-emerald-300 dark:border-slate-800 dark:bg-[#081529]'
                  }`}
                >
                  <div className="flex min-w-0 flex-1 items-start gap-2.5">
                    <span
                      className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${
                        isHospital
                          ? 'bg-sky-100 text-sky-700 dark:bg-sky-500/20 dark:text-sky-300'
                          : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300'
                      }`}
                    >
                      {isHospital ? (
                        <Building2 className="h-4 w-4" />
                      ) : (
                        <Pill className="h-4 w-4" />
                      )}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="text-[10px] font-bold tracking-wide text-slate-500 uppercase dark:text-slate-400">
                          {target.category}
                        </span>
                      </div>
                      <p className="truncate text-xs font-bold text-[#0b1b34] dark:text-white">
                        {target.name || 'Name unavailable'}
                      </p>
                      <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                        {target.address || 'Address unavailable'}
                      </p>
                    </div>
                  </div>

                  <div className="shrink-0 text-right">
                    <span className="block text-xs font-extrabold text-emerald-700 dark:text-emerald-300">
                      {formatApproxDistance(target.distanceKm)}
                    </span>
                    <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                      <MapPin className="h-3 w-3" />
                      {Math.round(target.bearingDeg)}° {target.cardinal.short}
                    </span>
                  </div>
                </button>
              )
            })}
          </div>
        </section>
      </div>
    </div>
  )
}
