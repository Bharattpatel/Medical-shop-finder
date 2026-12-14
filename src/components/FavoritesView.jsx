import { Heart, Map, Search, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { haversineDistanceKm } from '../utils/distance.js'
import { PharmacyCard } from './PharmacyCard.jsx'

export function FavoritesView({
  favorites,
  location,
  onToggleFavorite,
  onClearAllFavorites,
  onViewOnMap,
  onOpenCompass,
  onGoToHome,
}) {
  const [query, setQuery] = useState('')

  const enrichedFavorites = useMemo(() => {
    const q = query.trim().toLowerCase()
    const mapped = favorites
      .filter((item) => {
        if (!q) return true
        return (item.name || '').toLowerCase().includes(q)
      })
      .map((item) => ({
        ...item,
        distanceKm: location
          ? haversineDistanceKm(location.lat, location.lng, item.lat, item.lng)
          : undefined,
      }))

    if (location) {
      mapped.sort((a, b) => a.distanceKm - b.distanceKm)
    }
    return mapped
  }, [favorites, location, query])

  return (
    <div className="animate-fade-slide-up space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-slate-200/90 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-[#0d1f3a]">
        <div>
          <h1 className="text-lg font-extrabold text-[#0b1b34] dark:text-white">
            Saved Pharmacies
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Stored locally in your browser via localStorage.
            {location ? ' Sorted nearest first (approx. straight-line).' : ''}
          </p>
        </div>

        {favorites.length > 0 && (
          <button
            type="button"
            onClick={onClearAllFavorites}
            className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 transition-colors hover:bg-rose-100 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Clear All ({favorites.length})
          </button>
        )}
      </div>

      {favorites.length > 0 && (
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            role="searchbox"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter saved pharmacies..."
            aria-label="Filter saved pharmacies"
            className="w-full rounded-2xl border border-slate-200 bg-white py-2.5 pr-4 pl-10 text-sm text-[#0b1b34] caret-emerald-600 placeholder-slate-400 focus:border-emerald-500 focus:outline-none dark:border-slate-800 dark:bg-[#0d1f3a] dark:text-white dark:caret-emerald-400 dark:focus:border-emerald-400 dark:focus:bg-[#0b1b34]"
          />
        </div>
      )}

      {favorites.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-10 text-center dark:border-slate-700 dark:bg-[#0d1f3a]">
          <Heart className="mx-auto h-10 w-10 text-rose-400" />
          <h2 className="mt-3 text-base font-bold text-[#0b1b34] dark:text-white">
            No favorite pharmacies yet
          </h2>
          <p className="mx-auto mt-1 max-w-sm text-xs text-slate-500 dark:text-slate-400">
            Tap the heart icon on any pharmacy card or map marker to keep it handy for quick
            directions later.
          </p>
          <button
            type="button"
            onClick={onGoToHome}
            className="mt-4 inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
          >
            <Map className="h-3.5 w-3.5" />
            Browse Nearby Pharmacies
          </button>
        </div>
      ) : enrichedFavorites.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-8 text-center dark:border-slate-700 dark:bg-[#0d1f3a]">
          <p className="text-sm font-semibold text-[#0b1b34] dark:text-white">
            No saved pharmacies match "{query}"
          </p>
        </div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {enrichedFavorites.map((pharmacy, idx) => (
            <PharmacyCard
              key={pharmacy.id}
              pharmacy={pharmacy}
              isFavorite
              onToggleFavorite={onToggleFavorite}
              onViewOnMap={onViewOnMap}
              onOpenCompass={onOpenCompass}
              animationDelayMs={idx * 35}
            />
          ))}
        </div>
      )}
    </div>
  )
}
