import {
  AlertTriangle,
  Building2,
  Clock,
  Compass,
  Crosshair,
  Globe2,
  Info,
  LocateFixed,
  Map,
  MapPin,
  Pill,
  RefreshCw,
  Search,
  Shield,
  X,
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import {
  ALL_INDIAN_STATES_AND_UTS,
  INDIAN_STATES,
  INDIAN_UNION_TERRITORIES,
} from '../data/indianStates.js'
import { evaluateOpeningHours } from '../utils/openingHours.js'
import { RADIUS_OPTIONS_KM, REGION_RESULT_LIMIT } from '../utils/overpass.js'
import { PharmacyCard } from './PharmacyCard.jsx'

const FEATURED_STATES = [
  'Gujarat',
  'Maharashtra',
  'Karnataka',
  'Delhi',
  'Tamil Nadu',
  'Rajasthan',
  'Uttar Pradesh',
  'Kerala',
]

const FACILITY_OPTIONS = [
  { id: 'pharmacy', label: 'Medical Shops', icon: Pill },
  { id: 'hospital', label: 'Hospitals & Clinics', icon: Building2 },
  { id: 'all', label: 'All Medical & Hospitals', icon: Globe2 },
]

function SkeletonCard() {
  return (
    <div className="animate-pulse rounded-3xl border border-slate-200 bg-white p-4.5 dark:border-slate-800 dark:bg-[#0d1f3a]">
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1 space-y-2.5">
          <div className="flex gap-2">
            <div className="h-5 w-16 rounded-full bg-slate-200 dark:bg-slate-700" />
            <div className="h-5 w-24 rounded-full bg-slate-200 dark:bg-slate-700" />
          </div>
          <div className="h-5 w-3/4 rounded-lg bg-slate-200 dark:bg-slate-700" />
        </div>
        <div className="h-10 w-10 rounded-2xl bg-slate-200 dark:bg-slate-700" />
      </div>
      <div className="mt-4 space-y-2 rounded-2xl bg-slate-50 p-3 dark:bg-[#081529]">
        <div className="h-4 w-5/6 rounded bg-slate-200 dark:bg-slate-800" />
        <div className="h-4 w-1/2 rounded bg-slate-200 dark:bg-slate-800" />
        <div className="h-4 w-2/3 rounded bg-slate-200 dark:bg-slate-800" />
      </div>
      <div className="mt-4 h-10 w-full rounded-2xl bg-slate-200 dark:bg-slate-700" />
    </div>
  )
}

function formatShortCoords(lat, lng) {
  const ns = lat >= 0 ? 'N' : 'S'
  const ew = lng >= 0 ? 'E' : 'W'
  return `${Math.abs(lat).toFixed(2)}°${ns}, ${Math.abs(lng).toFixed(2)}°${ew}`
}

export function HomeView({
  searchMode,
  onChangeSearchMode,
  facilityType,
  onChangeFacilityType,
  location,
  locating,
  geoError,
  radiusKm,
  onChangeRadius,
  selectedRegion,
  regionQuery,
  onChangeRegionQuery,
  regionMatches,
  searchingRegion,
  regionSearchError,
  onSearchRegion,
  onSelectRegion,
  resultsCapped,
  fallbackRadiusKm,
  searchQuery,
  onChangeSearchQuery,
  filterOpenNow,
  onToggleOpenNow,
  filter247,
  onToggle247,
  pharmacies,
  loadingPharmacies,
  apiError,
  fromCache,
  onRequestGps,
  onPickOnMap,
  onOpenMapTab,
  onOpenCompassTab,
  onRetryFetch,
  onRefreshPharmacies,
  isFavorite,
  onToggleFavorite,
  onViewOnMap,
  onOpenCompass,
}) {
  const [now, setNow] = useState(() => new Date())
  const [showAllStates, setShowAllStates] = useState(false)

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 60000)
    return () => clearInterval(id)
  }, [])

  const hoursStats = useMemo(() => {
    let supportedCount = 0
    let openCount = 0
    let count247 = 0

    for (const pharmacy of pharmacies) {
      const info = evaluateOpeningHours(pharmacy.openingHours, now)
      if (info.supported) {
        supportedCount += 1
        if (info.status === 'open') openCount += 1
        if (info.is247) count247 += 1
      }
    }

    return { supportedCount, openCount, count247 }
  }, [pharmacies, now])

  const filteredPharmacies = useMemo(() => {
    const query = searchQuery.trim().toLowerCase()

    return pharmacies.filter((pharmacy) => {
      if (query) {
        const nameText = (pharmacy.name || '').toLowerCase()
        const addressText = (pharmacy.address || '').toLowerCase()
        const cityText = (pharmacy.city || '').toLowerCase()
        if (
          !nameText.includes(query) &&
          !addressText.includes(query) &&
          !cityText.includes(query)
        ) {
          return false
        }
      }

      if (filterOpenNow || filter247) {
        const info = evaluateOpeningHours(pharmacy.openingHours, now)
        if (!info.supported) return false
        if (filterOpenNow && info.status !== 'open') return false
        if (filter247 && !info.is247) return false
      }

      return true
    })
  }, [pharmacies, searchQuery, filterOpenNow, filter247, now])

  const hoursFiltersSupported = hoursStats.supportedCount > 0
  const hasActiveFilters = Boolean(searchQuery.trim() || filterOpenNow || filter247)
  const hasActiveScope = searchMode === 'region' ? Boolean(selectedRegion) : Boolean(location)

  const resetFilters = () => {
    onChangeSearchQuery('')
    if (filterOpenNow) onToggleOpenNow()
    if (filter247) onToggle247()
  }

  return (
    <div className="space-y-4">
      {/* Mode Switcher: Nearby GPS vs State / City Search */}
      <div className="grid grid-cols-2 gap-2 rounded-3xl border border-slate-200/90 bg-white p-1.5 shadow-sm dark:border-slate-800 dark:bg-[#0d1f3a]">
        <button
          type="button"
          onClick={() => onChangeSearchMode('nearby')}
          className={`flex min-h-[42px] items-center justify-center gap-2 rounded-2xl px-3 py-2 text-xs font-bold transition-all sm:text-sm ${
            searchMode === 'nearby'
              ? 'bg-[#0b1b34] text-white shadow-sm dark:bg-emerald-500 dark:text-[#071121]'
              : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
          }`}
        >
          <LocateFixed className="h-4 w-4" />
          Nearby GPS (1–10 km)
        </button>

        <button
          type="button"
          onClick={() => onChangeSearchMode('region')}
          className={`flex min-h-[42px] items-center justify-center gap-2 rounded-2xl px-3 py-2 text-xs font-bold transition-all sm:text-sm ${
            searchMode === 'region'
              ? 'bg-[#0b1b34] text-white shadow-sm dark:bg-emerald-500 dark:text-[#071121]'
              : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
          }`}
        >
          <Globe2 className="h-4 w-4" />
          State &amp; City Search
        </button>
      </div>

      {/* NEARBY MODE: Hero when no location is active */}
      {searchMode === 'nearby' && !location && (
        <section className="animate-fade-slide-up overflow-hidden rounded-3xl bg-gradient-to-br from-[#0b1b34] via-[#10284c] to-emerald-900 p-5 text-white shadow-lg sm:p-6">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-2.5">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/20 px-3 py-1 text-xs font-semibold text-emerald-300 ring-1 ring-emerald-400/30">
                <Shield className="h-3.5 w-3.5" />
                Privacy-first · No backend · Live OpenStreetMap
              </span>
              <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
                Find nearby medical shops &amp; hospitals
              </h1>
              <p className="max-w-xl text-sm leading-relaxed text-slate-200/90">
                Use your GPS location within {radiusKm} km, tap a pin on the map, or switch to{' '}
                <strong>State &amp; City Search</strong> to browse any state.
              </p>
            </div>

            <div className="flex shrink-0 flex-col gap-2.5 sm:min-w-[215px]">
              <button
                type="button"
                onClick={onRequestGps}
                disabled={locating}
                className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-2xl bg-emerald-500 px-4 py-3 text-sm font-bold text-[#071121] shadow-sm transition-all hover:bg-emerald-400 active:scale-[0.98] disabled:opacity-60"
              >
                <LocateFixed className={`h-4 w-4 ${locating ? 'animate-spin' : ''}`} />
                {locating ? 'Detecting GPS...' : 'Use My GPS Location'}
              </button>
              <button
                type="button"
                onClick={onPickOnMap}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-2xl border border-white/25 bg-white/10 px-4 py-2.5 text-sm font-semibold text-white backdrop-blur transition-colors hover:bg-white/20 active:scale-[0.98]"
              >
                <Crosshair className="h-4 w-4" />
                Pick Location on Map
              </button>
            </div>
          </div>
        </section>
      )}

      {/* STATE / CITY MODE: State & District Picker */}
      {searchMode === 'region' && (
        <section className="animate-fade-slide-up space-y-3 rounded-3xl border border-emerald-200/80 bg-white p-4 shadow-sm dark:border-emerald-500/30 dark:bg-[#0d1f3a]">
          <div>
            <h1 className="text-base font-extrabold text-[#0b1b34] dark:text-white">
              Search Medical Shops &amp; Hospitals Across Any State or City
            </h1>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Type a state, district, or city (e.g. &ldquo;Gujarat&rdquo;, &ldquo;Pune,
              Maharashtra&rdquo;, &ldquo;Texas&rdquo;) or pick a quick state below.
            </p>
          </div>

          {/* State/UT Selector Dropdown + Search Form */}
          <div className="grid gap-2.5 sm:grid-cols-12">
            <div className="sm:col-span-5">
              <label htmlFor="state-ut-select" className="sr-only">
                Select any Indian State or Union Territory
              </label>
              <select
                id="state-ut-select"
                value={
                  ALL_INDIAN_STATES_AND_UTS.find(
                    (name) => name.toLowerCase() === (selectedRegion?.shortName || '').toLowerCase(),
                  ) || ''
                }
                onChange={(e) => {
                  const chosen = e.target.value
                  if (!chosen) return
                  const q = `${chosen}, India`
                  onChangeRegionQuery(q)
                  onSearchRegion(q)
                }}
                className="min-h-[44px] w-full rounded-2xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-semibold text-[#0b1b34] transition-colors focus:border-emerald-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-[#081529] dark:text-white dark:focus:border-emerald-400 dark:focus:bg-[#0b1b34]"
              >
                <option value="">Select any State / UT (36)...</option>
                <optgroup label="States (28)">
                  {INDIAN_STATES.map((stateName) => (
                    <option key={stateName} value={stateName}>
                      {stateName}
                    </option>
                  ))}
                </optgroup>
                <optgroup label="Union Territories (8)">
                  {INDIAN_UNION_TERRITORIES.map((utName) => (
                    <option key={utName} value={utName}>
                      {utName}
                    </option>
                  ))}
                </optgroup>
              </select>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault()
                onSearchRegion(regionQuery)
              }}
              className="flex flex-col gap-2 sm:col-span-7 sm:flex-row"
            >
              <div className="relative flex-1">
                <Globe2 className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-emerald-600 dark:text-emerald-400" />
                <input
                  type="text"
                  value={regionQuery}
                  onChange={(e) => onChangeRegionQuery(e.target.value)}
                  placeholder="Or type any district, city, or state..."
                  aria-label="Enter state, district, or city name"
                  className="min-h-[44px] w-full rounded-2xl border border-slate-200 bg-slate-50 py-2.5 pr-4 pl-10 text-sm text-[#0b1b34] caret-emerald-600 placeholder-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-[#081529] dark:text-white dark:caret-emerald-400 dark:focus:border-emerald-400 dark:focus:bg-[#0b1b34]"
                />
              </div>

              <button
                type="submit"
                disabled={searchingRegion || regionQuery.trim().length < 2}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-2xl bg-emerald-600 px-5 py-2.5 text-sm font-bold text-white shadow-sm transition-colors hover:bg-emerald-700 disabled:opacity-55 dark:bg-emerald-500 dark:text-[#071121]"
              >
                <Search className={`h-4 w-4 ${searchingRegion ? 'animate-pulse' : ''}`} />
                {searchingRegion ? 'Finding...' : 'Search'}
              </button>
            </form>
          </div>

          {/* Quick State Chips (expandable to all 36 States & UTs) */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="mr-1 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                States &amp; UTs:
              </span>
              {(showAllStates ? ALL_INDIAN_STATES_AND_UTS : FEATURED_STATES).map((stateName) => {
                const isSelected =
                  selectedRegion?.shortName?.toLowerCase() === stateName.toLowerCase()
                const queryLabel = `${stateName}, India`
                return (
                  <button
                    key={stateName}
                    type="button"
                    onClick={() => {
                      onChangeRegionQuery(queryLabel)
                      onSearchRegion(queryLabel)
                    }}
                    className={`rounded-xl px-2.5 py-1 text-xs font-semibold transition-all ${
                      isSelected
                        ? 'bg-[#0b1b34] text-white dark:bg-emerald-500 dark:text-[#071121]'
                        : 'bg-slate-100 text-slate-700 hover:bg-emerald-50 hover:text-emerald-700 dark:bg-[#081529] dark:text-slate-300 dark:hover:bg-slate-800'
                    }`}
                  >
                    {stateName}
                  </button>
                )
              })}
              <button
                type="button"
                onClick={() => setShowAllStates((v) => !v)}
                className="rounded-xl border border-emerald-300 bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-700 hover:bg-emerald-100 dark:border-emerald-500/35 dark:bg-emerald-500/15 dark:text-emerald-300"
              >
                {showAllStates
                  ? 'Show fewer'
                  : `View all ${ALL_INDIAN_STATES_AND_UTS.length} States & UTs`}
              </button>
            </div>
          </div>

          {regionSearchError && (
            <p className="text-xs font-medium text-rose-600 dark:text-rose-400">
              {regionSearchError}
            </p>
          )}

          {/* Nominatim matched regions */}
          {regionMatches.length > 0 && (
            <div className="space-y-1.5 border-t border-slate-100 pt-2.5 dark:border-slate-800">
              <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                Matching places (select one):
              </p>
              <div className="flex flex-wrap gap-1.5">
                {regionMatches.map((item) => {
                  const active = selectedRegion?.key === item.key
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => onSelectRegion(item)}
                      className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-left text-xs font-semibold transition-all ${
                        active
                          ? 'border-emerald-500 bg-emerald-50 text-emerald-800 dark:border-emerald-400 dark:bg-emerald-500/20 dark:text-emerald-200'
                          : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-emerald-300 dark:border-slate-700 dark:bg-[#081529] dark:text-slate-200'
                      }`}
                    >
                      <MapPin className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                      <span className="max-w-[260px] truncate">{item.displayName}</span>
                      <span className="rounded bg-slate-200/80 px-1.5 py-0.5 text-[10px] uppercase text-slate-600 dark:bg-slate-700 dark:text-slate-300">
                        {item.addressType}
                      </span>
                    </button>
                  )
                })}
              </div>
            </div>
          )}
        </section>
      )}

      {/* Compact Active Location / Region Strip */}
      {hasActiveScope && (
        <section className="animate-fade-slide-up flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-200/80 bg-emerald-50/70 px-4 py-3 dark:border-emerald-500/25 dark:bg-emerald-500/10">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-xs dark:bg-emerald-500 dark:text-[#071121]">
              {searchMode === 'region' ? (
                <Globe2 className="h-4 w-4" />
              ) : (
                <LocateFixed className="h-4 w-4" />
              )}
            </span>
            <div>
              <p className="text-xs font-bold text-[#0b1b34] dark:text-white">
                {searchMode === 'region'
                  ? `Area: ${selectedRegion.shortName}`
                  : location.source === 'gps'
                    ? 'GPS Location Active'
                    : 'Custom Map Pin Active'}
              </p>
              <p className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
                {searchMode === 'region'
                  ? `${selectedRegion.displayName}${location ? ' · Distances from your GPS' : ' · Distances from area center'}`
                  : `Center: ${formatShortCoords(location.lat, location.lng)} · Searching within ${radiusKm} km`}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onOpenCompassTab}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-700 dark:bg-emerald-500 dark:text-[#071121] dark:hover:bg-emerald-400"
            >
              <Compass className="h-3.5 w-3.5" />
              Compass
            </button>
            <button
              type="button"
              onClick={onOpenMapTab}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-[#0b1b34] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-slate-800 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
            >
              <Map className="h-3.5 w-3.5" />
              View on Map
            </button>
            {searchMode === 'nearby' && (
              <>
                <button
                  type="button"
                  onClick={onPickOnMap}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#0b1b34] transition-colors hover:border-emerald-300 dark:border-slate-700 dark:bg-[#0d1f3a] dark:text-slate-100"
                >
                  <Crosshair className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                  Change Pin
                </button>
                <button
                  type="button"
                  onClick={onRequestGps}
                  disabled={locating}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-emerald-300 bg-white px-3 py-1.5 text-xs font-semibold text-emerald-700 transition-colors hover:bg-emerald-50 disabled:opacity-60 dark:border-emerald-500/35 dark:bg-[#0d1f3a] dark:text-emerald-300"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${locating ? 'animate-spin' : ''}`} />
                  {locating ? 'Locating...' : 'Update GPS'}
                </button>
              </>
            )}
          </div>
        </section>
      )}

      {/* GPS / Permission Error Banner */}
      {searchMode === 'nearby' && geoError && (
        <div
          role="alert"
          className="animate-fade-slide-up rounded-2xl border border-amber-300 bg-amber-50 p-4 text-amber-950 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-200"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" />
            <div className="min-w-0 flex-1 space-y-2">
              <p className="text-sm font-bold">Location access issue ({geoError.code})</p>
              <p className="text-xs leading-relaxed opacity-90">{geoError.message}</p>
              {geoError.rawMessage && (
                <p className="font-mono text-[11px] opacity-75">
                  Browser detail: {geoError.rawMessage}
                </p>
              )}
              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="button"
                  onClick={onRequestGps}
                  disabled={locating}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-700"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${locating ? 'animate-spin' : ''}`} />
                  Try GPS Again
                </button>
                <button
                  type="button"
                  onClick={onPickOnMap}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-amber-400/60 bg-white px-3 py-1.5 text-xs font-semibold text-amber-950 hover:bg-amber-100 dark:bg-slate-900 dark:text-amber-200"
                >
                  <Crosshair className="h-3.5 w-3.5" />
                  Select on Map Instead
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Search & Filter Panel */}
      <section className="rounded-3xl border border-slate-200/90 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-[#0d1f3a]">
        {/* Facility Type Pills */}
        <div className="mb-3 flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-xs font-semibold text-slate-500 dark:text-slate-400">
            Show:
          </span>
          {FACILITY_OPTIONS.map(({ id, label, icon: Icon }) => {
            const active = facilityType === id
            return (
              <button
                key={id}
                type="button"
                onClick={() => onChangeFacilityType(id)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition-all ${
                  active
                    ? 'bg-emerald-600 text-white shadow-xs dark:bg-emerald-500 dark:text-[#071121]'
                    : 'bg-slate-100 text-slate-600 hover:bg-emerald-50 hover:text-emerald-700 dark:bg-[#081529] dark:text-slate-300'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {label}
              </button>
            )
          })}
        </div>

        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              role="searchbox"
              value={searchQuery}
              onChange={(e) => onChangeSearchQuery(e.target.value)}
              placeholder={
                searchMode === 'region'
                  ? 'Filter by name, city, or address (e.g. Surat, Apollo, Civil)...'
                  : 'Filter by pharmacy or hospital name...'
              }
              aria-label="Filter results by name or city"
              className="min-h-[44px] w-full rounded-2xl border border-slate-200 bg-slate-50 py-2.5 pr-10 pl-10 text-sm text-[#0b1b34] caret-emerald-600 placeholder-slate-400 transition-colors focus:border-emerald-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-[#081529] dark:text-white dark:caret-emerald-400 dark:placeholder-slate-400 dark:focus:border-emerald-400 dark:focus:bg-[#0b1b34]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onChangeSearchQuery('')}
                aria-label="Clear search"
                className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-xl p-1.5 text-slate-400 hover:bg-slate-200/70 hover:text-slate-600 dark:hover:bg-slate-700 dark:hover:text-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          {hasActiveScope && (
            <button
              type="button"
              onClick={onRefreshPharmacies}
              disabled={loadingPharmacies}
              title="Fetch latest data from Overpass API"
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs font-bold text-emerald-700 transition-colors hover:bg-emerald-100 disabled:opacity-60 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loadingPharmacies ? 'animate-spin' : ''}`} />
              {loadingPharmacies ? 'Refreshing...' : 'Refresh List'}
            </button>
          )}
        </div>

        {/* Radius (Nearby mode) & Opening Hours Filters */}
        <div className="mt-3.5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3.5 dark:border-slate-800">
          {searchMode === 'nearby' ? (
            <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Search radius">
              <span className="mr-1 text-xs font-semibold text-slate-500 dark:text-slate-400">
                Within:
              </span>
              <div className="inline-flex rounded-2xl bg-slate-100 p-1 dark:bg-[#081529]">
                {RADIUS_OPTIONS_KM.map((km) => {
                  const selected = radiusKm === km
                  return (
                    <button
                      key={km}
                      type="button"
                      onClick={() => onChangeRadius(km)}
                      className={`rounded-xl px-3 py-1.5 text-xs font-bold transition-all ${
                        selected
                          ? 'bg-[#0b1b34] text-white shadow-xs dark:bg-emerald-500 dark:text-[#071121]'
                          : 'text-slate-600 hover:text-[#0b1b34] dark:text-slate-300 dark:hover:text-white'
                      }`}
                    >
                      {km} km
                    </button>
                  )
                })}
              </div>
            </div>
          ) : (
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Statewide / citywide query (up to {REGION_RESULT_LIMIT} mapped facilities)
            </span>
          )}

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={!hoursFiltersSupported}
              onClick={onToggleOpenNow}
              title={
                hoursFiltersSupported
                  ? `Filter currently open (${hoursStats.supportedCount} with hours data)`
                  : 'Unavailable: no parseable opening hours data in current results'
              }
              className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-all disabled:cursor-not-allowed disabled:opacity-45 ${
                filterOpenNow && hoursFiltersSupported
                  ? 'bg-emerald-600 text-white shadow-xs dark:bg-emerald-500 dark:text-[#071121]'
                  : 'border border-slate-200 bg-white text-slate-700 hover:border-emerald-300 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
              }`}
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  filterOpenNow && hoursFiltersSupported ? 'bg-white dark:bg-[#071121]' : 'bg-emerald-500'
                }`}
              />
              Open Now
              {hoursFiltersSupported && <span className="opacity-80">({hoursStats.openCount})</span>}
            </button>

            <button
              type="button"
              disabled={!hoursFiltersSupported}
              onClick={onToggle247}
              title={
                hoursFiltersSupported
                  ? 'Filter tagged 24/7 in OpenStreetMap'
                  : 'Unavailable: no parseable opening hours data in current results'
              }
              className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-all disabled:cursor-not-allowed disabled:opacity-45 ${
                filter247 && hoursFiltersSupported
                  ? 'bg-emerald-600 text-white shadow-xs dark:bg-emerald-500 dark:text-[#071121]'
                  : 'border border-slate-200 bg-white text-slate-700 hover:border-emerald-300 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
              }`}
            >
              <Clock className="h-3.5 w-3.5" />
              24/7
              {hoursFiltersSupported && <span className="opacity-80">({hoursStats.count247})</span>}
            </button>
          </div>
        </div>

        {hasActiveScope && pharmacies.length > 0 && !hoursFiltersSupported && (
          <p className="mt-2.5 flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
            <Info className="h-3.5 w-3.5 shrink-0 text-slate-400" />
            Open Now and 24/7 filters are disabled because none of these {pharmacies.length} OSM
            entries include parseable opening hours.
          </p>
        )}
      </section>

      {/* Capped / fallback state notice */}
      {searchMode === 'region' &&
        (resultsCapped || fallbackRadiusKm) &&
        !loadingPharmacies &&
        selectedRegion && (
          <div className="flex items-start gap-2.5 rounded-2xl border border-sky-200 bg-sky-50 px-4 py-3 text-xs text-sky-900 dark:border-sky-500/30 dark:bg-sky-500/10 dark:text-sky-200">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-sky-600 dark:text-sky-400" />
            <span>
              {fallbackRadiusKm ? (
                <>
                  Statewide Overpass mirror was busy — showing mapped facilities within{' '}
                  <strong>{fallbackRadiusKm} km</strong> of{' '}
                  <strong>
                    {selectedRegion.hubCity
                      ? `${selectedRegion.hubCity}, ${selectedRegion.shortName}`
                      : selectedRegion.shortName}
                  </strong>
                  . Search any other city or district above for exact local results.
                </>
              ) : (
                <>
                  Showing the first {REGION_RESULT_LIMIT} mapped facilities in{' '}
                  <strong>{selectedRegion.shortName}</strong> to keep Overpass API fast. To inspect
                  every local shop in one town, search a specific city or district (e.g.{' '}
                  <em>&ldquo;Ahmedabad, Gujarat&rdquo;</em>).
                </>
              )}
            </span>
          </div>
        )}

      {/* Overpass API error */}
      {apiError && (
        <div
          role="alert"
          className="animate-fade-slide-up rounded-2xl border border-rose-200 bg-rose-50 p-4 text-rose-900 dark:border-rose-500/35 dark:bg-rose-500/10 dark:text-rose-200"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1">
              <p className="text-sm font-bold">Could not load places</p>
              <p className="text-xs opacity-90">{apiError}</p>
            </div>
            <button
              type="button"
              onClick={onRetryFetch}
              className="shrink-0 rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-rose-700"
            >
              Retry
            </button>
          </div>
        </div>
      )}

      {/* Results meta bar */}
      {hasActiveScope && !loadingPharmacies && !apiError && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-slate-500 dark:text-slate-400">
          <p>
            Showing <strong className="text-[#0b1b34] dark:text-white">{filteredPharmacies.length}</strong>{' '}
            {filteredPharmacies.length === 1 ? 'result' : 'results'}{' '}
            {searchMode === 'region'
              ? `in ${selectedRegion.shortName}`
              : `within ${radiusKm} km`}{' '}
            · Sorted nearest first (approx. straight-line distance)
          </p>
          <div className="flex items-center gap-2">
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="font-semibold text-emerald-600 hover:underline dark:text-emerald-400"
              >
                Reset filters
              </button>
            )}
            <span className="rounded-full bg-slate-200/70 px-2.5 py-0.5 text-[11px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
              {fromCache ? 'Cached (5m TTL)' : 'Live Overpass API'}
            </span>
          </div>
        </div>
      )}

      {/* Loading Skeletons */}
      {(locating || loadingPharmacies || searchingRegion) && (
        <div className="grid gap-3.5 md:grid-cols-2">
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </div>
      )}

      {/* Results list */}
      {!locating && !loadingPharmacies && !searchingRegion && hasActiveScope && filteredPharmacies.length > 0 && (
        <div className="grid gap-3.5 md:grid-cols-2">
          {filteredPharmacies.map((pharmacy, idx) => (
            <PharmacyCard
              key={pharmacy.id}
              pharmacy={pharmacy}
              isFavorite={isFavorite(pharmacy.id)}
              onToggleFavorite={onToggleFavorite}
              onViewOnMap={onViewOnMap}
              onOpenCompass={onOpenCompass}
              isNearest={idx === 0 && !hasActiveFilters}
              now={now}
              animationDelayMs={idx * 25}
            />
          ))}
        </div>
      )}

      {/* Empty States */}
      {!locating && !loadingPharmacies && !searchingRegion && hasActiveScope && !apiError && pharmacies.length === 0 && (
        <div className="animate-fade-slide-up rounded-3xl border border-dashed border-slate-300 bg-white p-8 text-center dark:border-slate-700 dark:bg-[#0d1f3a]">
          <MapPin className="mx-auto h-10 w-10 text-emerald-500" />
          <h2 className="mt-3 text-base font-bold text-[#0b1b34] dark:text-white">
            {searchMode === 'region'
              ? `No mapped facilities found in ${selectedRegion.shortName}`
              : `No results found within ${radiusKm} km`}
          </h2>
          <p className="mx-auto mt-1 max-w-md text-xs text-slate-500 dark:text-slate-400">
            {searchMode === 'region'
              ? 'Try switching to "All Medical & Hospitals" or search a larger city/state.'
              : 'Expand the radius to 10 km, switch to "All Medical & Hospitals", or try State & City Search.'}
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            {searchMode === 'nearby' && radiusKm < 10 && (
              <button
                type="button"
                onClick={() => onChangeRadius(10)}
                className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
              >
                Expand to 10 km
              </button>
            )}
            <button
              type="button"
              onClick={onPickOnMap}
              className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 text-xs font-semibold text-[#0b1b34] hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            >
              Pick Location on Map
            </button>
          </div>
        </div>
      )}

      {!locating &&
        !loadingPharmacies &&
        hasActiveScope &&
        pharmacies.length > 0 &&
        filteredPharmacies.length === 0 &&
        hasActiveFilters && (
          <div className="animate-fade-slide-up rounded-3xl border border-dashed border-slate-300 bg-white p-8 text-center dark:border-slate-700 dark:bg-[#0d1f3a]">
            <Search className="mx-auto h-9 w-9 text-slate-400" />
            <h2 className="mt-3 text-base font-bold text-[#0b1b34] dark:text-white">
              No matching medical shops or hospitals
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Try clearing your search term or opening-hours filters.
            </p>
            <button
              type="button"
              onClick={resetFilters}
              className="mt-4 rounded-xl bg-[#0b1b34] px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-emerald-500 dark:text-[#071121]"
            >
              Reset Filters
            </button>
          </div>
        )}
    </div>
  )
}
