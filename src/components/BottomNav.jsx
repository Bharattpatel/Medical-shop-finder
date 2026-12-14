import { Compass, Heart, Home, Map, Settings } from 'lucide-react'

const ITEMS = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'map', label: 'Map', icon: Map },
  { id: 'compass', label: 'Compass', icon: Compass },
  { id: 'favorites', label: 'Favorites', icon: Heart },
  { id: 'settings', label: 'Settings', icon: Settings },
]

export function BottomNav({ activeTab, onSelectTab, favoritesCount }) {
  return (
    <nav
      aria-label="Mobile navigation"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200/90 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden dark:border-slate-800 dark:bg-[#09172e]/95"
    >
      <div className="mx-auto grid max-w-md grid-cols-5 px-1 py-1.5">
        {ITEMS.map(({ id, label, icon: Icon }) => {
          const active = activeTab === id
          return (
            <button
              key={id}
              type="button"
              onClick={() => onSelectTab(id)}
              className={`relative flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[11px] font-semibold transition-colors ${
                active
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-slate-500 hover:text-[#0b1b34] dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              <div
                className={`relative flex h-7 w-12 items-center justify-center rounded-full transition-colors ${
                  active ? 'bg-emerald-50 dark:bg-emerald-500/15' : ''
                }`}
              >
                <Icon className="h-4.5 w-4.5" />
                {id === 'favorites' && favoritesCount > 0 && (
                  <span className="absolute -top-0.5 right-1.5 rounded-full bg-emerald-600 px-1.5 py-0.5 text-[9px] font-bold leading-none text-white dark:bg-emerald-500 dark:text-[#071121]">
                    {favoritesCount > 99 ? '99+' : favoritesCount}
                  </span>
                )}
              </div>
              <span>{label}</span>
            </button>
          )
        })}
      </div>
    </nav>
  )
}
