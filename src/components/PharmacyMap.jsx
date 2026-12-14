import L from 'leaflet'
import {
  AlertTriangle,
  Clock,
  Crosshair,
  ExternalLink,
  Heart,
  LocateFixed,
  MapPin,
  Navigation,
  Phone,
  X,
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import {
  Circle,
  MapContainer,
  Marker,
  Popup,
  TileLayer,
  useMap,
  useMapEvents,
} from 'react-leaflet'
import { formatApproxDistance, getGoogleMapsDirectionsUrl } from '../utils/distance.js'
import { evaluateOpeningHours } from '../utils/openingHours.js'
import { RADIUS_OPTIONS_KM } from '../utils/overpass.js'

const DEFAULT_FALLBACK_CENTER = [20, 0]

function zoomForRadius(radiusKm) {
  if (radiusKm <= 1) return 15
  if (radiusKm <= 3) return 14
  if (radiusKm <= 5) return 13
  return 12
}

const userGpsIcon = L.divIcon({
  className: 'medinear-div-icon',
  html: `
    <div style="position:relative;width:28px;height:28px;display:flex;align-items:center;justify-content:center;">
      <span class="user-pulse-ring" style="position:absolute;inset:0;border-radius:9999px;background:rgba(16,185,129,0.45);"></span>
      <span style="position:relative;width:15px;height:15px;border-radius:9999px;background:#0b1b34;border:3px solid #ffffff;box-shadow:0 2px 8px rgba(0,0,0,0.35);"></span>
    </div>
  `,
  iconSize: [28, 28],
  iconAnchor: [14, 14],
})

const manualCenterIcon = L.divIcon({
  className: 'medinear-div-icon',
  html: `
    <div style="display:flex;align-items:center;justify-content:center;width:30px;height:30px;border-radius:9999px;background:#0b1b34;border:3px solid #ffffff;box-shadow:0 3px 10px rgba(0,0,0,0.35);">
      <span style="width:8px;height:8px;border-radius:9999px;background:#34d399;"></span>
    </div>
  `,
  iconSize: [30, 30],
  iconAnchor: [15, 15],
})

function createPlaceIcon(isSelected, isHospital) {
  const size = isSelected ? 38 : 30
  const bg = isSelected ? '#0b1b34' : isHospital ? '#0284c7' : '#059669'
  const border = isSelected ? (isHospital ? '#38bdf8' : '#34d399') : '#ffffff'
  const symbolColor = isSelected ? (isHospital ? '#38bdf8' : '#34d399') : '#ffffff'

  const glyph = isHospital
    ? `<text x="12" y="16.5" text-anchor="middle" fill="${symbolColor}" font-size="14" font-weight="800" font-family="system-ui,sans-serif">H</text>`
    : `<path d="M10 4h4v6h6v4h-6v6h-4v-6H4v-4h6V4z" fill="${symbolColor}" />`

  return L.divIcon({
    className: 'medinear-div-icon',
    html: `
      <div style="width:${size}px;height:${size}px;border-radius:9999px;background:${bg};border:2.5px solid ${border};box-shadow:0 4px 12px rgba(11,27,52,0.3);display:flex;align-items:center;justify-content:center;transition:transform 0.15s ease;">
        <svg width="${Math.round(size * 0.56)}" height="${Math.round(size * 0.56)}" viewBox="0 0 24 24" fill="none">
          ${glyph}
        </svg>
      </div>
    `,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    popupAnchor: [0, -size / 2],
  })
}

function MapViewportController({
  searchMode,
  selectedRegion,
  location,
  radiusKm,
  selectedPharmacy,
  recenterNonce,
}) {
  const map = useMap()

  useEffect(() => {
    const timer = setTimeout(() => {
      map.invalidateSize()
    }, 120)
    return () => clearTimeout(timer)
  }, [map])

  useEffect(() => {
    if (selectedPharmacy) {
      map.flyTo([selectedPharmacy.lat, selectedPharmacy.lng], Math.max(map.getZoom(), 15), {
        duration: 0.55,
      })
    }
  }, [map, selectedPharmacy])

  useEffect(() => {
    if (selectedPharmacy) return
    if (searchMode === 'region' && selectedRegion) {
      if (selectedRegion.boundingbox && selectedRegion.boundingbox.length === 4) {
        const [south, north, west, east] = selectedRegion.boundingbox
        map.fitBounds(
          [
            [south, west],
            [north, east],
          ],
          { padding: [24, 24], maxZoom: 13 },
        )
      } else {
        map.flyTo([selectedRegion.lat, selectedRegion.lng], 8, { duration: 0.6 })
      }
      return
    }
    if (!location) return
    map.flyTo([location.lat, location.lng], zoomForRadius(radiusKm), {
      duration: 0.6,
    })
  }, [map, searchMode, selectedRegion, location, radiusKm, recenterNonce, selectedPharmacy])

  return null
}

function MapClickHandler({ isPickingLocation, onPickLocation }) {
  useMapEvents({
    click(event) {
      if (!isPickingLocation) return
      onPickLocation({
        lat: event.latlng.lat,
        lng: event.latlng.lng,
      })
    },
  })
  return null
}

export function PharmacyMap({
  searchMode = 'nearby',
  selectedRegion = null,
  location,
  radiusKm,
  onChangeRadius,
  pharmacies,
  selectedPharmacyId,
  onSelectPharmacy,
  isPickingLocation,
  onTogglePickMode,
  onPickManualLocation,
  onUseGps,
  locating,
  geoError,
  loading,
  isFavorite,
  onToggleFavorite,
}) {
  const [recenterNonce, setRecenterNonce] = useState(0)

  const selectedPharmacy = useMemo(
    () => pharmacies.find((p) => p.id === selectedPharmacyId) || null,
    [pharmacies, selectedPharmacyId],
  )

  const pharmacyIcon = useMemo(() => createPlaceIcon(false, false), [])
  const selectedPharmacyIcon = useMemo(() => createPlaceIcon(true, false), [])
  const hospitalIcon = useMemo(() => createPlaceIcon(false, true), [])
  const selectedHospitalIcon = useMemo(() => createPlaceIcon(true, true), [])

  const initialCenter =
    searchMode === 'region' && selectedRegion
      ? [selectedRegion.lat, selectedRegion.lng]
      : location
        ? [location.lat, location.lng]
        : DEFAULT_FALLBACK_CENTER
  const initialZoom =
    searchMode === 'region' && selectedRegion ? 7 : location ? zoomForRadius(radiusKm) : 2

  const selectedHours = selectedPharmacy
    ? evaluateOpeningHours(selectedPharmacy.openingHours)
    : null

  return (
    <div className="animate-fade-slide-up space-y-3">
      {/* Map controls toolbar */}
      <div className="flex flex-col gap-2.5 rounded-3xl border border-slate-200/90 bg-white p-3.5 shadow-sm dark:border-slate-800 dark:bg-[#0d1f3a]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onTogglePickMode}
              className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-2xl px-3.5 py-2 text-xs font-semibold transition-all ${
                isPickingLocation
                  ? 'bg-[#0b1b34] text-white shadow-sm ring-2 ring-emerald-400 dark:bg-emerald-500 dark:text-[#071121]'
                  : 'border border-slate-200 bg-slate-50 text-[#0b1b34] hover:border-emerald-300 hover:bg-emerald-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100'
              }`}
            >
              <Crosshair className="h-3.5 w-3.5" />
              {isPickingLocation ? 'Tap Map to Set Pin...' : 'Pick Location on Map'}
            </button>

            <button
              type="button"
              onClick={onUseGps}
              disabled={locating}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-2xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-700 transition-colors hover:bg-emerald-100 disabled:opacity-60 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300"
            >
              <LocateFixed className={`h-3.5 w-3.5 ${locating ? 'animate-spin' : ''}`} />
              {locating ? 'Locating...' : 'Use GPS'}
            </button>

            {(location || selectedRegion) && (
              <button
                type="button"
                onClick={() => {
                  onSelectPharmacy(null)
                  setRecenterNonce((n) => n + 1)
                }}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-2xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-200"
              >
                <MapPin className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                Re-center
              </button>
            )}
          </div>

          <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
            {loading
              ? 'Loading places...'
              : searchMode === 'region' && selectedRegion
                ? `${pharmacies.length} places in ${selectedRegion.shortName}`
                : `${pharmacies.length} places within ${radiusKm} km`}
          </span>
        </div>

        {/* Inline Radius Selector & Pin Legend */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5 dark:border-slate-800">
          {searchMode === 'nearby' && onChangeRadius ? (
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Radius:
              </span>
              <div className="inline-flex rounded-xl bg-slate-100 p-0.5 dark:bg-[#081529]">
                {RADIUS_OPTIONS_KM.map((km) => (
                  <button
                    key={km}
                    type="button"
                    onClick={() => onChangeRadius(km)}
                    className={`rounded-lg px-2.5 py-1 text-xs font-bold transition-all ${
                      radiusKm === km
                        ? 'bg-[#0b1b34] text-white dark:bg-emerald-500 dark:text-[#071121]'
                        : 'text-slate-600 hover:text-[#0b1b34] dark:text-slate-300'
                    }`}
                  >
                    {km} km
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              {selectedRegion ? `Showing ${selectedRegion.displayName}` : 'State & City View'}
            </span>
          )}

          <div className="flex items-center gap-3 text-[11px] font-medium text-slate-500 dark:text-slate-400">
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-600" />
              Medical Shop
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-full bg-sky-600" />
              Hospital / Clinic
            </span>
          </div>
        </div>
      </div>

      {geoError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-2xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-950 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-200"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
          <div className="space-y-0.5">
            <p className="font-bold">GPS unavailable ({geoError.code})</p>
            <p className="opacity-90">{geoError.message}</p>
            {geoError.rawMessage && (
              <p className="font-mono text-[11px] opacity-75">
                Browser detail: {geoError.rawMessage}
              </p>
            )}
          </div>
        </div>
      )}

      {isPickingLocation && (
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-emerald-300 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-900 dark:border-emerald-500/40 dark:bg-emerald-500/15 dark:text-emerald-200">
          <span>
            Tap anywhere on the map to set your manual search center and fetch places within{' '}
            {radiusKm} km.
          </span>
          <button
            type="button"
            onClick={onTogglePickMode}
            className="shrink-0 rounded-xl bg-white px-3 py-1 text-xs font-semibold text-[#0b1b34] shadow-xs dark:bg-slate-800 dark:text-white"
          >
            Cancel
          </button>
        </div>
      )}

      {/* Map wrapper */}
      <div
        className={`relative overflow-hidden rounded-3xl border border-slate-200 shadow-md dark:border-slate-800 ${
          isPickingLocation ? 'cursor-crosshair' : ''
        }`}
      >
        <MapContainer
          center={initialCenter}
          zoom={initialZoom}
          scrollWheelZoom
          className="h-[52dvh] min-h-[340px] w-full md:h-[540px]"
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          />

          <MapViewportController
            searchMode={searchMode}
            selectedRegion={selectedRegion}
            location={location}
            radiusKm={radiusKm}
            selectedPharmacy={selectedPharmacy}
            recenterNonce={recenterNonce}
          />

          <MapClickHandler
            isPickingLocation={isPickingLocation}
            onPickLocation={onPickManualLocation}
          />

          {location && (
            <>
              {searchMode === 'nearby' && (
                <Circle
                  center={[location.lat, location.lng]}
                  radius={radiusKm * 1000}
                  pathOptions={{
                    color: '#059669',
                    fillColor: '#10b981',
                    fillOpacity: 0.08,
                    weight: 1.5,
                    dashArray: '6 6',
                  }}
                />
              )}

              <Marker
                position={[location.lat, location.lng]}
                icon={location.source === 'gps' ? userGpsIcon : manualCenterIcon}
              >
                <Popup>
                  <div className="min-w-[160px] space-y-1">
                    <p className="text-xs font-bold text-[#0b1b34] dark:text-white">
                      {location.source === 'gps' ? 'Your GPS Location' : 'Selected Search Center'}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-300">
                      {location.lat.toFixed(4)}, {location.lng.toFixed(4)}
                    </p>
                  </div>
                </Popup>
              </Marker>
            </>
          )}

          {pharmacies.map((pharmacy) => {
            const isSelected = pharmacy.id === selectedPharmacyId
            const isHospital = pharmacy.category === 'Hospital' || pharmacy.category === 'Clinic'
            const icon = isHospital
              ? isSelected
                ? selectedHospitalIcon
                : hospitalIcon
              : isSelected
                ? selectedPharmacyIcon
                : pharmacyIcon
            const hours = evaluateOpeningHours(pharmacy.openingHours)
            return (
              <Marker
                key={pharmacy.id}
                position={[pharmacy.lat, pharmacy.lng]}
                icon={icon}
                eventHandlers={{
                  click: () => {
                    if (!isPickingLocation) {
                      onSelectPharmacy(pharmacy.id)
                    }
                  },
                }}
              >
                <Popup>
                  <div className="min-w-[200px] max-w-[240px] space-y-2">
                    <div>
                      <span className="text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400">
                        {pharmacy.category}
                      </span>
                      <p className="text-sm font-bold text-[#0b1b34] dark:text-white">
                        {pharmacy.name || 'Name unavailable'}
                      </p>
                      <p className="mt-0.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                        {formatApproxDistance(pharmacy.distanceKm)} (approx. straight-line)
                      </p>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300">
                      {pharmacy.address || 'Address unavailable'}
                    </p>
                    <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      {hours.label}
                    </p>
                    <a
                      href={getGoogleMapsDirectionsUrl(pharmacy.lat, pharmacy.lng)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-2.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                    >
                      <Navigation className="h-3.5 w-3.5" />
                      Get Directions
                    </a>
                  </div>
                </Popup>
              </Marker>
            )
          })}
        </MapContainer>

        {!location && !selectedRegion && !isPickingLocation && (
          <div className="pointer-events-none absolute inset-x-4 top-4 z-[400] flex justify-center">
            <div className="pointer-events-auto flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200 bg-white/95 px-4 py-2.5 text-xs shadow-lg backdrop-blur dark:border-slate-700 dark:bg-[#0b1b34]/95">
              <span className="font-medium text-slate-700 dark:text-slate-200">
                No active location yet. Enable GPS, search a state, or tap{' '}
                <strong>Pick Location on Map</strong>.
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Selected preview sheet OR quick nearest strip */}
      {selectedPharmacy ? (
        <div className="animate-fade-slide-up rounded-3xl border border-emerald-300 bg-white p-4 shadow-md dark:border-emerald-500/40 dark:bg-[#0d1f3a]">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-[#0b1b34]/10 px-2.5 py-0.5 text-[11px] font-bold uppercase text-[#0b1b34] dark:bg-slate-700 dark:text-slate-200">
                  {selectedPharmacy.category}
                </span>
                <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                  {formatApproxDistance(selectedPharmacy.distanceKm)} approx.
                </span>
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  {selectedHours?.label}
                </span>
              </div>
              <h3 className="mt-1.5 truncate text-base font-bold text-[#0b1b34] dark:text-white">
                {selectedPharmacy.name || 'Name unavailable'}
              </h3>
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                {selectedPharmacy.address || 'Address unavailable'}
              </p>
              <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600 dark:text-slate-300">
                <span className="inline-flex items-center gap-1">
                  <Phone className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                  {selectedPharmacy.phone || 'Phone unavailable'}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Clock className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                  {selectedPharmacy.openingHours || 'Hours unavailable'}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onSelectPharmacy(null)}
              aria-label="Close preview"
              className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <a
              href={getGoogleMapsDirectionsUrl(selectedPharmacy.lat, selectedPharmacy.lng)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-2 rounded-2xl bg-emerald-600 px-3.5 py-2 text-sm font-bold text-white hover:bg-emerald-700 dark:bg-emerald-500 dark:text-[#071121]"
            >
              <Navigation className="h-4 w-4" />
              Get Directions
              <ExternalLink className="h-3.5 w-3.5" />
            </a>

            {selectedPharmacy.phone && (
              <a
                href={`tel:${selectedPharmacy.phone.replace(/\s+/g, '')}`}
                className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-2xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-sm font-semibold text-emerald-700 hover:bg-emerald-100 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300"
              >
                <Phone className="h-4 w-4" />
                Call
              </a>
            )}

            <button
              type="button"
              onClick={() => onToggleFavorite(selectedPharmacy)}
              aria-label="Toggle favorite"
              className={`inline-flex min-h-[42px] items-center justify-center rounded-2xl border px-3.5 py-2 text-sm font-semibold ${
                isFavorite(selectedPharmacy.id)
                  ? 'border-rose-200 bg-rose-50 text-rose-600 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-400'
                  : 'border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              <Heart
                className={`h-4 w-4 ${isFavorite(selectedPharmacy.id) ? 'fill-current' : ''}`}
              />
            </button>
          </div>
        </div>
      ) : (
        pharmacies.length > 0 && (
          <div className="space-y-2">
            <p className="px-1 text-xs font-bold tracking-wide text-slate-500 uppercase dark:text-slate-400">
              Quick Jump · Nearest Places
            </p>
            <div className="flex gap-2.5 overflow-x-auto pb-1">
              {pharmacies.slice(0, 10).map((pharmacy) => (
                <button
                  key={pharmacy.id}
                  type="button"
                  onClick={() => onSelectPharmacy(pharmacy.id)}
                  className="flex min-w-[205px] max-w-[225px] shrink-0 flex-col items-start gap-1 rounded-2xl border border-slate-200 bg-white p-3 text-left shadow-xs transition-all hover:border-emerald-400 hover:shadow-sm dark:border-slate-800 dark:bg-[#0d1f3a] dark:hover:border-emerald-500/50"
                >
                  <div className="flex w-full items-center justify-between gap-2">
                    <span className="rounded-lg bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                      {formatApproxDistance(pharmacy.distanceKm)}
                    </span>
                    <span className="text-[10px] font-bold uppercase text-slate-400">
                      {pharmacy.category}
                    </span>
                  </div>
                  <span className="line-clamp-1 text-xs font-bold text-[#0b1b34] dark:text-white">
                    {pharmacy.name || 'Name unavailable'}
                  </span>
                  <span className="line-clamp-1 text-[11px] text-slate-500 dark:text-slate-400">
                    {pharmacy.address || 'Address unavailable'}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )
      )}
    </div>
  )
}
