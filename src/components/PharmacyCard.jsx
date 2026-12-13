import {
  Clock,
  ExternalLink,
  Heart,
  MapPin,
  Navigation,
  Phone,
  ShieldCheck,
} from 'lucide-react'
import { formatApproxDistance, getGoogleMapsDirectionsUrl } from '../utils/distance.js'
import { evaluateOpeningHours } from '../utils/openingHours.js'

export function PharmacyCard({
  pharmacy,
  isFavorite,
  onToggleFavorite,
  onViewOnMap,
  now,
  animationDelayMs = 0,
}) {
  const hoursInfo = evaluateOpeningHours(pharmacy.openingHours, now)
  const directionsUrl = getGoogleMapsDirectionsUrl(pharmacy.lat, pharmacy.lng)
  const hasDistance = typeof pharmacy.distanceKm === 'number' && !Number.isNaN(pharmacy.distanceKm)

  const statusStyles =
    hoursInfo.status === 'open'
      ? 'bg-emerald-50 text-emerald-700 ring-emerald-600/20 dark:bg-emerald-500/15 dark:text-emerald-300 dark:ring-emerald-400/25'
      : hoursInfo.status === 'closed'
        ? 'bg-rose-50 text-rose-700 ring-rose-600/20 dark:bg-rose-500/15 dark:text-rose-300 dark:ring-rose-400/25'
        : 'bg-slate-100 text-slate-600 ring-slate-500/15 dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-600/30'

  return (
    <article
      style={{ animationDelay: `${Math.min(animationDelayMs, 240)}ms` }}
      className="animate-fade-slide-up group rounded-2xl border border-slate-200/90 bg-white p-4 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-emerald-300 hover:shadow-md dark:border-slate-800 dark:bg-[#0d1f3a] dark:hover:border-emerald-500/50"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center rounded-full bg-[#0b1b34]/8 px-2.5 py-0.5 text-[11px] font-semibold tracking-wide text-[#0b1b34] uppercase dark:bg-slate-700/60 dark:text-slate-200">
              {pharmacy.category || 'Pharmacy'}
            </span>

            <span
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${statusStyles}`}
            >
              <Clock className="h-3 w-3" />
              {hoursInfo.label}
            </span>

            {pharmacy.dispensing === 'yes' && (
              <span className="inline-flex items-center gap-1 rounded-full bg-sky-50 px-2 py-0.5 text-[11px] font-medium text-sky-700 dark:bg-sky-500/15 dark:text-sky-300">
                <ShieldCheck className="h-3 w-3" />
                Dispensing
              </span>
            )}
          </div>

          <h3 className="mt-2 truncate text-base font-bold text-[#0b1b34] dark:text-white">
            {pharmacy.name ? (
              pharmacy.name
            ) : (
              <span className="font-semibold text-slate-500 italic dark:text-slate-400">
                Name unavailable (OSM {pharmacy.osmType})
              </span>
            )}
          </h3>
        </div>

        <div className="flex shrink-0 flex-col items-end gap-2">
          <button
            type="button"
            onClick={() => onToggleFavorite(pharmacy)}
            aria-label={isFavorite ? 'Remove from favorites' : 'Save to favorites'}
            className={`inline-flex h-9 w-9 items-center justify-center rounded-xl border transition-all duration-150 ${
              isFavorite
                ? 'border-rose-200 bg-rose-50 text-rose-600 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-400'
                : 'border-slate-200 bg-slate-50 text-slate-500 hover:border-rose-200 hover:text-rose-500 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-400 dark:hover:text-rose-400'
            }`}
          >
            <Heart className={`h-4 w-4 ${isFavorite ? 'fill-current' : ''}`} />
          </button>

          {hasDistance ? (
            <span
              title="Approximate straight-line (Haversine) distance"
              className="inline-flex items-center rounded-lg bg-emerald-50 px-2 py-1 text-xs font-bold text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"
            >
              {formatApproxDistance(pharmacy.distanceKm)}
            </span>
          ) : (
            <span className="text-[11px] font-medium text-slate-400 dark:text-slate-500">
              Distance unavailable
            </span>
          )}
        </div>
      </div>

      <dl className="mt-3 space-y-2 text-sm">
        <div className="flex items-start gap-2.5 text-slate-600 dark:text-slate-300">
          <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
          <dd className="min-w-0 flex-1 leading-snug">
            {pharmacy.address ? (
              pharmacy.address
            ) : (
              <span className="text-slate-400 italic dark:text-slate-500">Address unavailable</span>
            )}
          </dd>
        </div>

        <div className="flex items-center gap-2.5 text-slate-600 dark:text-slate-300">
          <Phone className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
          <dd className="min-w-0 flex-1">
            {pharmacy.phone ? (
              <a
                href={`tel:${pharmacy.phone.replace(/\s+/g, '')}`}
                className="font-medium text-[#0b1b34] underline decoration-emerald-500/40 underline-offset-2 hover:text-emerald-600 dark:text-slate-200 dark:hover:text-emerald-400"
              >
                {pharmacy.phone}
              </a>
            ) : (
              <span className="text-slate-400 italic dark:text-slate-500">Phone unavailable</span>
            )}
          </dd>
        </div>

        <div className="flex items-start gap-2.5 text-slate-600 dark:text-slate-300">
          <Clock className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
          <dd className="min-w-0 flex-1 break-words leading-snug">
            {pharmacy.openingHours ? (
              <span className="font-mono text-xs text-slate-700 dark:text-slate-300">
                {pharmacy.openingHours}
              </span>
            ) : (
              <span className="text-slate-400 italic dark:text-slate-500">
                Opening hours unavailable
              </span>
            )}
          </dd>
        </div>
      </dl>

      <div className="mt-4 flex flex-wrap items-center gap-2 pt-3 border-t border-slate-100 dark:border-slate-800/90">
        <a
          href={directionsUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-3.5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-emerald-700 active:scale-[0.99] dark:bg-emerald-500 dark:text-[#071121] dark:hover:bg-emerald-400"
        >
          <Navigation className="h-4 w-4" />
          Get Directions
          <ExternalLink className="h-3.5 w-3.5 opacity-80" />
        </a>

        {onViewOnMap && (
          <button
            type="button"
            onClick={() => onViewOnMap(pharmacy)}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-semibold text-[#0b1b34] transition-colors hover:border-emerald-300 hover:bg-emerald-50/60 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-100 dark:hover:border-emerald-500/40 dark:hover:bg-slate-800"
          >
            <MapPin className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            Map
          </button>
        )}
      </div>
    </article>
  )
}
