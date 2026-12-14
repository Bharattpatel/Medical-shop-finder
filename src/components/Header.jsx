import { Compass, Heart, Home, Map, Moon, RefreshCw, Settings, Sun } from 'lucide-react'

const NAV_ITEMS = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'map', label: 'Map', icon: Map },
  { id: 'compass', label: 'Compass', icon: Compass },
  { id: 'favorites', label: 'Favorites', icon: Heart },
  { id: 'settings', label: 'Settings', icon: Settings },
]

export function Header({
  activeTab,
  onSelectTab,
  favoritesCount,
  location,
  locating,
  onRefreshLocation,
  resolvedTheme,
  onToggleTheme,
}) {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-md dark:border-slate-800 dark:bg-[#09172e]/90">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3">
        {/* Brand */}
        <div className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-600 to-[#0b1b34] text-white shadow-sm">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path
                d="M12 2.5C7.86 2.5 4.5 5.86 4.5 10c0 5.45 6.45 10.7 7.12 11.24a.6.6 0 0 0 .76 0C13.05 20.7 19.5 15.45 19.5 10c0-4.14-3.36-7.5-7.5-7.5Z"
                fill="currentColor"
                opacity="0.95"
              />
              <path d="M10.8 6.5h2.4v2.3h2.3v2.4h-2.3v2.3h-2.4v-2.3H8.5V8.8h2.3V6.5Z" fill="#059669" />
            </svg>
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-lg font-extrabold tracking-tight text-[#0b1b34] dark:text-white">
                Medi<span className="text-emerald-600 dark:text-emerald-400">Near</span>
              </span>
            </div>
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              {location
                ? location.source === 'gps'
                  ? 'GPS location active'
                  : 'Manual map pin active'
                : 'Location not set'}
            </p>
          </div>
        </div>

        {/* Desktop navigation */}
        <nav aria-label="Primary navigation" className="hidden items-center gap-1 md:flex">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const active = activeTab === id
            return (
              <button
                key={id}
                type="button"
                onClick={() => onSelectTab(id)}
                className={`relative inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-semibold transition-all ${
                  active
                    ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-[#0b1b34] dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white'
                }`}
              >
                <Icon className="h-4 w-4" />
                {label}
                {id === 'favorites' && favoritesCount > 0 && (
                  <span className="rounded-full bg-emerald-600 px-1.5 py-0.5 text-[10px] font-bold leading-none text-white dark:bg-emerald-500 dark:text-[#071121]">
                    {favoritesCount}
                  </span>
                )}
              </button>
            )
          })}
        </nav>

        {/* Quick actions */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onRefreshLocation}
            disabled={locating}
            title="Refresh GPS location"
            aria-label="Refresh GPS location"
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-semibold text-[#0b1b34] transition-colors hover:border-emerald-300 hover:bg-emerald-50 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-100 dark:hover:border-emerald-500/40"
          >
            <RefreshCw className={`h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 ${locating ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">{locating ? 'Locating...' : 'Refresh'}</span>
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            title={`Switch to ${resolvedTheme === 'dark' ? 'light' : 'dark'} mode`}
            aria-label={`Switch to ${resolvedTheme === 'dark' ? 'light' : 'dark'} mode`}
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-[#0b1b34] transition-colors hover:border-emerald-300 hover:bg-emerald-50 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-100"
          >
            {resolvedTheme === 'dark' ? (
              <Sun className="h-4 w-4 text-amber-400" />
            ) : (
              <Moon className="h-4 w-4 text-[#0b1b34]" />
            )}
          </button>
        </div>
      </div>
    </header>
  )
}
