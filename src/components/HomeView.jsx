import {
  AlertTriangle,
  Clock,
  Crosshair,
  Info,
  LocateFixed,
  MapPin,
  RefreshCw,
  Search,
  Shield,
  X,
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { evaluateOpeningHours } from '../utils/openingHours.js'
import { RADIUS_OPTIONS_KM } from '../utils/overpass.js'
import { PharmacyCard } from './PharmacyCard.jsx'

function SkeletonCard() {
  return (
    <div className="animate-pulse rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#0d1f3a]">
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1 space-y-2.5">
          <div className="flex gap-2">
            <div className="h-5 w-16 rounded-full bg-slate-200 dark:bg-slate-700" />
            <div className="h-5 w-24 rounded-full bg-slate-200 dark:bg-slate-700" />
          </div>
          <div className="h-5 w-3/4 rounded-lg bg-slate-200 dark:bg-slate-700" />
        </div>
        <div className="h-9 w-9 rounded-xl bg-slate-200 dark:bg-slate-700" />
      </div>
      <div className="mt-4 space-y-2">
        <div className="h-4 w-5/6 rounded bg-slate-100 dark:bg-slate-800" />
        <div className="h-4 w-1/2 rounded bg-slate-100 dark:bg-slate-800" />
        <div className="h-4 w-2/3 rounded bg-slate-100 dark:bg-slate-800" />
      </div>
      <div className="mt-4 h-10 w-full rounded-xl bg-slate-200 dark:bg-slate-700" />
    </div>
  )
}

export function HomeView({
  location,
  locating,
  geoError,
  radiusKm,
  onChangeRadius,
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
  onRetryFetch,
  onRefreshPharmacies,
  isFavorite,
  onToggleFavorite,
  onViewOnMap,
}) {
  const [now, setNow] = useState(() => new Date())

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
        const nameMatch = (pharmacy.name || '').toLowerCase().includes(query)
        if (!nameMatch) return false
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

  const resetFilters = () => {
    onChangeSearchQuery('')
    if (filterOpenNow) onToggleOpenNow()
    if (filter247) onToggle247()
  }

  return (
    <div className="space-y-4">
      {/* Location prompt / error banner */}
      {!location && (
        <section className="animate-fade-slide-up overflow-hidden rounded-3xl bg-gradient-to-br from-[#0b1b34] via-[#10284c] to-emerald-900 p-5 text-white shadow-lg">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/20 px-3 py-1 text-xs font-semibold text-emerald-300 ring-1 ring-emerald-400/30">
                <Shield className="h-3.5 w-3.5" />
                Privacy-first · No backend · Live OpenStreetMap
              </span>
              <h1 className="text-xl font-extrabold tracking-tight sm:text-2xl">
                Find nearby pharmacies in seconds
              </h1>
              <p className="max-w-xl text-sm text-slate-200/90">
                Allow GPS access to detect nearby pharmacies within {radiusKm} km, or tap a
                location directly on the map. Your coordinates stay in memory only unless you opt
                in under Settings.
              </p>
            </div>

            <div className="flex shrink-0 flex-col gap-2 sm:min-w-[200px]">
              <button
                type="button"
                onClick={onRequestGps}
                disabled={locating}
                className="inline-flex items-center justify-center gap-2 rounded-2xl bg-emerald-500 px-4 py-3 text-sm font-bold text-[#071121] shadow-sm transition-all hover:bg-emerald-400 disabled:opacity-60"
              >
                <LocateFixed className={`h-4 w-4 ${locating ? 'animate-spin' : ''}`} />
                {locating ? 'Detecting GPS...' : 'Use My GPS Location'}
              </button>
              <button
                type="button"
                onClick={onPickOnMap}
                className="inline-flex items-center justify-center gap-2 rounded-2xl border border-white/25 bg-white/10 px-4 py-2.5 text-sm font-semibold text-white backdrop-blur transition-colors hover:bg-white/20"
              >
                <Crosshair className="h-4 w-4" />
                Pick Location on Map
              </button>
            </div>
          </div>
        </section>
      )}

      {geoError && (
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
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              role="searchbox"
              value={searchQuery}
              onChange={(e) => onChangeSearchQuery(e.target.value)}
              placeholder="Search by pharmacy name..."
              aria-label="Search by pharmacy name"
              className="w-full rounded-2xl border border-slate-200 bg-slate-50 py-2.5 pr-9 pl-10 text-sm text-[#0b1b34] caret-emerald-600 placeholder-slate-400 transition-colors focus:border-emerald-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-[#081529] dark:text-white dark:caret-emerald-400 dark:placeholder-slate-400 dark:focus:border-emerald-400 dark:focus:bg-[#0b1b34]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onChangeSearchQuery('')}
                aria-label="Clear search"
                className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-lg p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          {location && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onPickOnMap}
                className="inline-flex items-center gap-1.5 rounded-2xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-semibold text-[#0b1b34] transition-colors hover:border-emerald-300 hover:bg-emerald-50 dark:border-slate-700 dark:bg-[#081529] dark:text-slate-200"
              >
                <MapPin className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                Change Pin
              </button>
              <button
                type="button"
                onClick={onRefreshPharmacies}
                disabled={loadingPharmacies}
                title="Refresh pharmacy results"
                className="inline-flex items-center gap-1.5 rounded-2xl border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-xs font-semibold text-emerald-700 transition-colors hover:bg-emerald-100 disabled:opacity-60 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loadingPharmacies ? 'animate-spin' : ''}`} />
                Reload
              </button>
            </div>
          )}
        </div>

        {/* Radius & Opening Hours Filters */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Search radius">
            <span className="mr-1 text-xs font-semibold text-slate-500 dark:text-slate-400">
              Radius:
            </span>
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
                      : 'bg-slate-100 text-slate-600 hover:bg-emerald-50 hover:text-emerald-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                  }`}
                >
                  {km} km
                </button>
              )
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={!hoursFiltersSupported}
              onClick={onToggleOpenNow}
              title={
                hoursFiltersSupported
                  ? `Filter pharmacies currently open (${hoursStats.supportedCount} with hours data)`
                  : 'Unavailable: no parseable opening hours data in current results'
              }
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition-all disabled:cursor-not-allowed disabled:opacity-45 ${
                filterOpenNow && hoursFiltersSupported
                  ? 'bg-emerald-600 text-white shadow-xs dark:bg-emerald-500 dark:text-[#071121]'
                  : 'border border-slate-200 bg-white text-slate-700 hover:border-emerald-300 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
              }`}
            >
              <Clock className="h-3.5 w-3.5" />
              Open Now
              {hoursFiltersSupported && (
                <span className="opacity-75">({hoursStats.openCount})</span>
              )}
            </button>

            <button
              type="button"
              disabled={!hoursFiltersSupported}
              onClick={onToggle247}
              title={
                hoursFiltersSupported
                  ? 'Filter pharmacies tagged 24/7 in OpenStreetMap'
                  : 'Unavailable: no parseable opening hours data in current results'
              }
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition-all disabled:cursor-not-allowed disabled:opacity-45 ${
                filter247 && hoursFiltersSupported
                  ? 'bg-emerald-600 text-white shadow-xs dark:bg-emerald-500 dark:text-[#071121]'
                  : 'border border-slate-200 bg-white text-slate-700 hover:border-emerald-300 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
              }`}
            >
              24/7
              {hoursFiltersSupported && (
                <span className="opacity-75">({hoursStats.count247})</span>
              )}
            </button>
          </div>
        </div>

        {location && pharmacies.length > 0 && !hoursFiltersSupported && (
          <p className="mt-2.5 flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
            <Info className="h-3.5 w-3.5 shrink-0 text-slate-400" />
            Open Now and 24/7 filters are disabled because none of the {pharmacies.length} nearby
            OSM entries include parseable opening hours.
          </p>
        )}
      </section>

      {/* Overpass API error */}
      {apiError && (
        <div
          role="alert"
          className="animate-fade-slide-up rounded-2xl border border-rose-200 bg-rose-50 p-4 text-rose-900 dark:border-rose-500/35 dark:bg-rose-500/10 dark:text-rose-200"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1">
              <p className="text-sm font-bold">Could not load pharmacies</p>
              <p className="text-xs opacity-90">{apiError}</p>
            </div>
            <button
              type="button"
              onClick={onRetryFetch}
              className="shrink-0 rounded-xl bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700"
            >
              Retry
            </button>
          </div>
        </div>
      )}

      {/* Results meta bar */}
      {location && !loadingPharmacies && !apiError && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-slate-500 dark:text-slate-400">
          <p>
            Showing <strong className="text-[#0b1b34] dark:text-white">{filteredPharmacies.length}</strong>{' '}
            {filteredPharmacies.length === 1 ? 'pharmacy' : 'pharmacies'} within{' '}
            <strong className="text-[#0b1b34] dark:text-white">{radiusKm} km</strong> · Nearest first
            (approx. straight-line distance)
          </p>
          <span className="rounded-full bg-slate-200/70 px-2.5 py-0.5 text-[11px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
            {fromCache ? 'Cached (5m TTL)' : 'Live Overpass API'}
          </span>
        </div>
      )}

      {/* Loading Skeletons */}
      {(locating || loadingPharmacies) && (
        <div className="grid gap-3 md:grid-cols-2">
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </div>
      )}

      {/* Pharmacy list */}
      {!locating && !loadingPharmacies && location && filteredPharmacies.length > 0 && (
        <div className="grid gap-3 md:grid-cols-2">
          {filteredPharmacies.map((pharmacy, idx) => (
            <PharmacyCard
              key={pharmacy.id}
              pharmacy={pharmacy}
              isFavorite={isFavorite(pharmacy.id)}
              onToggleFavorite={onToggleFavorite}
              onViewOnMap={onViewOnMap}
              now={now}
              animationDelayMs={idx * 35}
            />
          ))}
        </div>
      )}

      {/* Empty States */}
      {!locating && !loadingPharmacies && location && !apiError && pharmacies.length === 0 && (
        <div className="animate-fade-slide-up rounded-3xl border border-dashed border-slate-300 bg-white p-8 text-center dark:border-slate-700 dark:bg-[#0d1f3a]">
          <MapPin className="mx-auto h-10 w-10 text-emerald-500" />
          <h2 className="mt-3 text-base font-bold text-[#0b1b34] dark:text-white">
            No pharmacies found within {radiusKm} km
          </h2>
          <p className="mx-auto mt-1 max-w-md text-xs text-slate-500 dark:text-slate-400">
            OpenStreetMap may not have mapped pharmacies inside this radius yet, or you can expand
            the search radius to 10 km or pick another area on the map.
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            {radiusKm < 10 && (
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
        location &&
        pharmacies.length > 0 &&
        filteredPharmacies.length === 0 &&
        hasActiveFilters && (
          <div className="animate-fade-slide-up rounded-3xl border border-dashed border-slate-300 bg-white p-8 text-center dark:border-slate-700 dark:bg-[#0d1f3a]">
            <Search className="mx-auto h-9 w-9 text-slate-400" />
            <h2 className="mt-3 text-base font-bold text-[#0b1b34] dark:text-white">
              No matching pharmacies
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
