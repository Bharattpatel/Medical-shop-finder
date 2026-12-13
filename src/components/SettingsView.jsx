import {
  CheckCircle2,
  Database,
  Download,
  ExternalLink,
  Monitor,
  Moon,
  ShieldCheck,
  Smartphone,
  Sun,
  Trash2,
} from 'lucide-react'
import { RADIUS_OPTIONS_KM } from '../utils/overpass.js'

const THEME_OPTIONS = [
  { id: 'light', label: 'Light', icon: Sun },
  { id: 'dark', label: 'Dark', icon: Moon },
  { id: 'system', label: 'System', icon: Monitor },
]

export function SettingsView({
  settings,
  onUpdateSettings,
  onClearSavedLocation,
  onClearApiCache,
  cacheClearedNotice,
  installPromptEvent,
  isStandalone,
  onTriggerInstall,
}) {
  return (
    <div className="animate-fade-slide-up space-y-4">
      {/* Appearance & Default Radius */}
      <section className="rounded-3xl border border-slate-200/90 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-[#0d1f3a]">
        <h1 className="text-lg font-extrabold text-[#0b1b34] dark:text-white">Settings</h1>
        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
          Customize theme, search defaults, privacy preferences, and app installation.
        </p>

        <div className="mt-5 space-y-5">
          <div>
            <label className="text-xs font-bold tracking-wide text-slate-500 uppercase dark:text-slate-400">
              Appearance
            </label>
            <div className="mt-2 grid grid-cols-3 gap-2">
              {THEME_OPTIONS.map(({ id, label, icon: Icon }) => {
                const active = settings.theme === id
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => onUpdateSettings({ theme: id })}
                    className={`flex items-center justify-center gap-2 rounded-2xl border px-3 py-2.5 text-xs font-semibold transition-all ${
                      active
                        ? 'border-emerald-500 bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
                        : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-[#081529] dark:text-slate-300'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    {label}
                  </button>
                )
              })}
            </div>
          </div>

          <div>
            <label className="text-xs font-bold tracking-wide text-slate-500 uppercase dark:text-slate-400">
              Default Search Radius
            </label>
            <div className="mt-2 grid grid-cols-4 gap-2">
              {RADIUS_OPTIONS_KM.map((km) => {
                const active = settings.defaultRadiusKm === km
                return (
                  <button
                    key={km}
                    type="button"
                    onClick={() => onUpdateSettings({ defaultRadiusKm: km })}
                    className={`rounded-2xl border px-3 py-2 text-xs font-bold transition-all ${
                      active
                        ? 'border-emerald-500 bg-[#0b1b34] text-white dark:bg-emerald-500 dark:text-[#071121]'
                        : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-[#081529] dark:text-slate-300'
                    }`}
                  >
                    {km} km
                  </button>
                )
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Privacy Notice & Location Persistence Consent */}
      <section className="rounded-3xl border border-emerald-200 bg-white p-5 shadow-sm dark:border-emerald-500/30 dark:bg-[#0d1f3a]">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div className="flex-1 space-y-2">
            <h2 className="text-base font-bold text-[#0b1b34] dark:text-white">
              Privacy Notice & Location Consent
            </h2>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              MediNear runs 100% in your browser with no backend, no user accounts, and no analytics
              tracking. Your precise GPS or manual coordinates are kept in memory only to query
              nearby pharmacies from the public Overpass API and compute approximate straight-line
              distances.
            </p>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              Precise coordinates are <strong>never saved</strong> to localStorage unless you
              explicitly enable the consent toggle below. Your favorite pharmacies and theme
              preferences are stored locally on your device.
            </p>
          </div>
        </div>

        <div className="mt-4 flex items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-700 dark:bg-[#081529]">
          <div className="space-y-0.5">
            <p className="text-sm font-semibold text-[#0b1b34] dark:text-white">
              Remember last location on this device
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Optional consent: saves your last active coordinates in localStorage.
            </p>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={settings.locationConsent}
            onClick={() => onUpdateSettings({ locationConsent: !settings.locationConsent })}
            className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full transition-colors ${
              settings.locationConsent ? 'bg-emerald-600' : 'bg-slate-300 dark:bg-slate-700'
            }`}
          >
            <span
              className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                settings.locationConsent ? 'translate-x-6' : 'translate-x-1'
              }`}
            />
          </button>
        </div>

        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={onClearSavedLocation}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <Trash2 className="h-3.5 w-3.5 text-rose-500" />
            Clear Stored Location
          </button>

          <button
            type="button"
            onClick={onClearApiCache}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <Database className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
            Clear API Cache
          </button>

          {cacheClearedNotice && (
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
              <CheckCircle2 className="h-3.5 w-3.5" />
              {cacheClearedNotice}
            </span>
          )}
        </div>
      </section>

      {/* PWA Installation */}
      <section className="rounded-3xl border border-slate-200/90 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-[#0d1f3a]">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#0b1b34]/10 text-[#0b1b34] dark:bg-slate-700/60 dark:text-emerald-300">
            <Smartphone className="h-5 w-5" />
          </div>
          <div className="flex-1 space-y-2">
            <h2 className="text-base font-bold text-[#0b1b34] dark:text-white">
              Install MediNear (PWA)
            </h2>
            {isStandalone ? (
              <p className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
                MediNear is currently running as an installed app.
              </p>
            ) : installPromptEvent ? (
              <div className="space-y-2">
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  Install MediNear on your home screen for quick launch. Map tiles are never bulk
                  cached to respect OpenStreetMap tile usage policies.
                </p>
                <button
                  type="button"
                  onClick={onTriggerInstall}
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                >
                  <Download className="h-4 w-4" />
                  Install App
                </button>
              </div>
            ) : (
              <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                Use your browser&apos;s <strong>Add to Home Screen</strong> or{' '}
                <strong>Install App</strong> menu option to install MediNear. Note: the service
                worker caches only app shell files and strictly skips bulk caching OpenStreetMap
                tiles.
              </p>
            )}
          </div>
        </div>
      </section>

      {/* OpenStreetMap Attribution & Fair Use */}
      <section className="rounded-3xl border border-slate-200/90 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-[#0d1f3a]">
        <h2 className="text-base font-bold text-[#0b1b34] dark:text-white">
          OpenStreetMap Attribution & Fair Use
        </h2>
        <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
          <li>
            • Map tiles & pharmacy POI data: &copy;{' '}
            <a
              href="https://www.openstreetmap.org/copyright"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-0.5 font-semibold text-emerald-600 underline dark:text-emerald-400"
            >
              OpenStreetMap contributors
              <ExternalLink className="h-3 w-3" />
            </a>{' '}
            (ODbL).
          </li>
          <li>
            • Live queries via public Overpass API using <code>amenity=pharmacy</code> and{' '}
            <code>shop=chemist</code> across nodes, ways, and relations (<code>out center</code>).
          </li>
          <li>
            • Queries are cached briefly in memory (5 minutes) and filtered locally when shrinking
            radius to minimize public API load.
          </li>
          <li>
            • Distances are approximate straight-line Haversine calculations; driving directions
            open externally in Google Maps.
          </li>
        </ul>
      </section>
    </div>
  )
}
