import {
  Building2,
  Clock,
  Compass,
  ExternalLink,
  Heart,
  MapPin,
  Navigation,
  Phone,
  ShieldCheck,
  Sparkles,
} from 'lucide-react'
import { formatApproxDistance, getGoogleMapsDirectionsUrl } from '../utils/distance.js'
import { evaluateOpeningHours } from '../utils/openingHours.js'

export function PharmacyCard({
  pharmacy,
  isFavorite,
  onToggleFavorite,
  onViewOnMap,
  onOpenCompass,
  isNearest = false,
  now,
  animationDelayMs = 0,
}) {
  const hoursInfo = evaluateOpeningHours(pharmacy.openingHours, now)
  const directionsUrl = getGoogleMapsDirectionsUrl(pharmacy.lat, pharmacy.lng)
  const hasDistance = typeof pharmacy.distanceKm === 'number' && !Number.isNaN(pharmacy.distanceKm)
  const isHospital = pharmacy.category === 'Hospital' || pharmacy.category === 'Clinic'

  const statusStyles =
    hoursInfo.status === 'open'
      ? 'bg-emerald-50 text-emerald-700 ring-emerald-600/20 dark:bg-emerald-500/15 dark:text-emerald-300 dark:ring-emerald-400/25'
      : hoursInfo.status === 'closed'
        ? 'bg-rose-50 text-rose-700 ring-rose-600/20 dark:bg-rose-500/15 dark:text-rose-300 dark:ring-rose-400/25'
        : 'bg-slate-100 text-slate-600 ring-slate-500/15 dark:bg-slate-800/90 dark:text-slate-300 dark:ring-slate-600/30'

  return (
    <article
      style={{ animationDelay: `${Math.min(animationDelayMs, 240)}ms` }}
      className={`animate-fade-slide-up group relative flex flex-col justify-between rounded-3xl border bg-white p-4.5 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md dark:bg-[#0d1f3a] ${
        isNearest
          ? 'border-emerald-300 ring-1 ring-emerald-500/20 hover:border-emerald-400 dark:border-emerald-500/45 dark:ring-emerald-400/20'
          : 'border-slate-200/90 hover:border-emerald-300 dark:border-slate-800 dark:hover:border-emerald-500/45'
      }`}
    >
      <div>
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              {isNearest && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-2.5 py-0.5 text-[11px] font-bold text-white shadow-xs dark:bg-emerald-500 dark:text-[#071121]">
                  <Sparkles className="h-3 w-3" />
                  Nearest
                </span>
              )}

              <span
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold tracking-wide uppercase ${
                  isHospital
                    ? 'bg-sky-100 text-sky-800 dark:bg-sky-500/20 dark:text-sky-300'
                    : 'bg-[#0b1b34]/8 text-[#0b1b34] dark:bg-slate-700/60 dark:text-slate-200'
                }`}
              >
                {isHospital && <Building2 className="h-3 w-3" />}
                {pharmacy.category || 'Pharmacy'}
              </span>

              {pharmacy.emergency === 'yes' && (
                <span className="inline-flex items-center rounded-full bg-rose-100 px-2 py-0.5 text-[11px] font-bold text-rose-700 dark:bg-rose-500/20 dark:text-rose-300">
                  Emergency
                </span>
              )}

              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${statusStyles}`}
              >
                {hoursInfo.status === 'open' ? (
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 dark:bg-emerald-400" />
                ) : (
                  <Clock className="h-3 w-3" />
                )}
                {hoursInfo.label}
              </span>

              {pharmacy.dispensing === 'yes' && (
                <span className="inline-flex items-center gap-1 rounded-full bg-sky-50 px-2 py-0.5 text-[11px] font-medium text-sky-700 dark:bg-sky-500/15 dark:text-sky-300">
                  <ShieldCheck className="h-3 w-3" />
                  Dispensing
                </span>
              )}
            </div>

            <h3 className="mt-2.5 text-base font-bold leading-snug text-[#0b1b34] dark:text-white">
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
              className={`inline-flex h-10 w-10 items-center justify-center rounded-2xl border transition-all duration-150 active:scale-95 ${
                isFavorite
                  ? 'border-rose-200 bg-rose-50 text-rose-600 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-400'
                  : 'border-slate-200 bg-slate-50 text-slate-500 hover:border-rose-200 hover:text-rose-500 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-400 dark:hover:text-rose-400'
              }`}
            >
              <Heart className={`h-4.5 w-4.5 ${isFavorite ? 'fill-current' : ''}`} />
            </button>

            {hasDistance ? (
              <div
                title="Approximate straight-line (Haversine) distance"
                className="inline-flex flex-col items-end rounded-xl bg-emerald-50 px-2.5 py-1 text-right dark:bg-emerald-500/15"
              >
                <span className="text-xs font-extrabold text-emerald-700 dark:text-emerald-300">
                  {formatApproxDistance(pharmacy.distanceKm)}
                </span>
                <span className="text-[9px] font-medium tracking-wide text-emerald-600/80 uppercase dark:text-emerald-300/75">
                  approx.
                </span>
              </div>
            ) : (
              <span className="text-[11px] font-medium text-slate-400 dark:text-slate-500">
                Distance unavailable
              </span>
            )}
          </div>
        </div>

        <dl className="mt-3.5 space-y-2 rounded-2xl bg-slate-50/90 p-3 text-sm dark:bg-[#081529]/80">
          <div className="flex items-start gap-2.5 text-slate-600 dark:text-slate-300">
            <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
            <dd className="min-w-0 flex-1 text-xs leading-relaxed">
              {pharmacy.address ? (
                pharmacy.address
              ) : (
                <span className="text-slate-400 italic dark:text-slate-500">
                  Address unavailable
                </span>
              )}
            </dd>
          </div>

          <div className="flex items-center gap-2.5 text-slate-600 dark:text-slate-300">
            <Phone className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
            <dd className="min-w-0 flex-1 text-xs">
              {pharmacy.phone ? (
                <a
                  href={`tel:${pharmacy.phone.replace(/\s+/g, '')}`}
                  className="font-semibold text-[#0b1b34] underline decoration-emerald-500/40 underline-offset-2 hover:text-emerald-600 dark:text-slate-200 dark:hover:text-emerald-400"
                >
                  {pharmacy.phone}
                </a>
              ) : (
                <span className="text-slate-400 italic dark:text-slate-500">
                  Phone unavailable
                </span>
              )}
            </dd>
          </div>

          <div className="flex items-start gap-2.5 text-slate-600 dark:text-slate-300">
            <Clock className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
            <dd className="min-w-0 flex-1 break-words text-xs leading-relaxed">
              {pharmacy.openingHours ? (
                <span className="font-mono text-[11px] text-slate-700 dark:text-slate-300">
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
      </div>

      <div className="mt-3.5 flex flex-wrap items-center gap-2">
        <a
          href={directionsUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-2 rounded-2xl bg-emerald-600 px-3.5 py-2 text-sm font-bold text-white shadow-sm transition-all hover:bg-emerald-700 active:scale-[0.98] dark:bg-emerald-500 dark:text-[#071121] dark:hover:bg-emerald-400"
        >
          <Navigation className="h-4 w-4" />
          Get Directions
          <ExternalLink className="h-3.5 w-3.5 opacity-80" />
        </a>

        {pharmacy.phone && (
          <a
            href={`tel:${pharmacy.phone.replace(/\s+/g, '')}`}
            className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-2xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-sm font-semibold text-emerald-700 transition-colors hover:bg-emerald-100 active:scale-[0.98] dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300 dark:hover:bg-emerald-500/25"
          >
            <Phone className="h-4 w-4" />
            Call
          </a>
        )}

        {onViewOnMap && (
          <button
            type="button"
            onClick={() => onViewOnMap(pharmacy)}
            className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-2xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-[#0b1b34] transition-colors hover:border-emerald-300 hover:bg-emerald-50/60 active:scale-[0.98] dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-100 dark:hover:border-emerald-500/40 dark:hover:bg-slate-800"
          >
            <MapPin className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            Map
          </button>
        )}

        {onOpenCompass && (
          <button
            type="button"
            onClick={() => onOpenCompass(pharmacy)}
            title="Open compass pointing to this pharmacy"
            aria-label="Open compass pointing to this pharmacy"
            className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-2xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-[#0b1b34] transition-colors hover:border-emerald-300 hover:bg-emerald-50/60 active:scale-[0.98] dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-100 dark:hover:border-emerald-500/40 dark:hover:bg-slate-800"
          >
            <Compass className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
          </button>
        )}
      </div>
    </article>
  )
}
