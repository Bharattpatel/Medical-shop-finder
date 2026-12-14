import { useCallback, useEffect, useRef, useState } from 'react'
import { BottomNav } from './components/BottomNav.jsx'
import { CompassView } from './components/CompassView.jsx'
import { FavoritesView } from './components/FavoritesView.jsx'
import { Header } from './components/Header.jsx'
import { HomeView } from './components/HomeView.jsx'
import { PharmacyMap } from './components/PharmacyMap.jsx'
import { SettingsView } from './components/SettingsView.jsx'
import { useGeolocation } from './hooks/useGeolocation.js'
import { clearOverpassCache, fetchNearbyPharmacies } from './utils/overpass.js'
import {
  clearConsentedLocation,
  loadConsentedLocation,
  loadFavorites,
  loadSettings,
  saveConsentedLocation,
  saveFavorites,
  saveSettings,
} from './utils/storage.js'

function getSystemPrefersDark() {
  if (typeof window === 'undefined' || !window.matchMedia) return false
  return window.matchMedia('(prefers-color-scheme: dark)').matches
}

export default function App() {
  const [settings, setSettings] = useState(() => loadSettings())
  const [favorites, setFavorites] = useState(() => loadFavorites())
  const [location, setLocation] = useState(() => loadConsentedLocation(loadSettings().locationConsent))
  const [radiusKm, setRadiusKm] = useState(() => loadSettings().defaultRadiusKm)

  const [activeTab, setActiveTab] = useState('home')
  const [searchQuery, setSearchQuery] = useState('')
  const [filterOpenNow, setFilterOpenNow] = useState(false)
  const [filter247, setFilter247] = useState(false)

  const [pharmacies, setPharmacies] = useState([])
  const [loadingPharmacies, setLoadingPharmacies] = useState(false)
  const [apiError, setApiError] = useState(null)
  const [fromCache, setFromCache] = useState(false)

  const [selectedPharmacyId, setSelectedPharmacyId] = useState(null)
  const [compassTargetId, setCompassTargetId] = useState(null)
  const [isPickingLocation, setIsPickingLocation] = useState(false)
  const [fetchNonce, setFetchNonce] = useState(0)
  const [forceNextRefresh, setForceNextRefresh] = useState(false)
  const [cacheNotice, setCacheNotice] = useState('')
  const [toastMessage, setToastMessage] = useState('')
  const toastTimerRef = useRef(null)

  const showToast = useCallback((message) => {
    setToastMessage(message)
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current)
    toastTimerRef.current = setTimeout(() => {
      setToastMessage('')
    }, 2400)
  }, [])

  const [systemDark, setSystemDark] = useState(() => getSystemPrefersDark())
  const [installPromptEvent, setInstallPromptEvent] = useState(null)
  const [isStandalone, setIsStandalone] = useState(() =>
    typeof window !== 'undefined'
      ? window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone === true
      : false,
  )

  const { locating, geoError, clearGeoError, requestLocation } = useGeolocation()
  const initialAutoLocatedRef = useRef(false)

  const resolvedTheme =
    settings.theme === 'system' ? (systemDark ? 'dark' : 'light') : settings.theme

  // Sync dark mode class on <html>
  useEffect(() => {
    const root = document.documentElement
    if (resolvedTheme === 'dark') {
      root.classList.add('dark')
    } else {
      root.classList.remove('dark')
    }
  }, [resolvedTheme])

  // Watch OS color scheme changes when theme === 'system'
  useEffect(() => {
    const media = window.matchMedia?.('(prefers-color-scheme: dark)')
    if (!media) return
    const handleChange = (e) => setSystemDark(e.matches)
    media.addEventListener('change', handleChange)
    return () => media.removeEventListener('change', handleChange)
  }, [])

  // PWA install prompt listener
  useEffect(() => {
    const onBeforeInstallPrompt = (e) => {
      e.preventDefault()
      setInstallPromptEvent(e)
    }
    const onAppInstalled = () => {
      setInstallPromptEvent(null)
      setIsStandalone(true)
    }
    window.addEventListener('beforeinstallprompt', onBeforeInstallPrompt)
    window.addEventListener('appinstalled', onAppInstalled)
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstallPrompt)
      window.removeEventListener('appinstalled', onAppInstalled)
    }
  }, [])

  const applyLocation = useCallback(
    (nextLocation) => {
      setLocation(nextLocation)
      saveConsentedLocation(nextLocation, settings.locationConsent)
    },
    [settings.locationConsent],
  )

  const handleRequestGps = useCallback(async () => {
    setIsPickingLocation(false)
    const detected = await requestLocation()
    if (detected) {
      applyLocation(detected)
      setSelectedPharmacyId(null)
    }
  }, [requestLocation, applyLocation])

  // Attempt GPS detection on initial load when no consented saved location is active
  useEffect(() => {
    if (initialAutoLocatedRef.current || location) return
    let cancelled = false
    Promise.resolve().then(() => {
      if (cancelled || initialAutoLocatedRef.current) return
      initialAutoLocatedRef.current = true
      handleRequestGps()
    })
    return () => {
      cancelled = true
    }
  }, [location, handleRequestGps])

  // Fetch pharmacies from Overpass API whenever location or radius changes
  useEffect(() => {
    if (!location) {
      return
    }

    const controller = new AbortController()
    let active = true

    async function load() {
      await Promise.resolve()
      if (!active) return
      setLoadingPharmacies(true)
      setApiError(null)
      try {
        const result = await fetchNearbyPharmacies({
          lat: location.lat,
          lng: location.lng,
          radiusKm,
          forceRefresh: forceNextRefresh,
          signal: controller.signal,
        })
        if (!active) return
        setPharmacies(result.pharmacies)
        setFromCache(result.fromCache)
      } catch (err) {
        if (!active || err?.name === 'AbortError') return
        setApiError(err?.message || 'Unable to load nearby pharmacies from Overpass API.')
      } finally {
        if (active) {
          setLoadingPharmacies(false)
          setForceNextRefresh(false)
        }
      }
    }

    load()

    return () => {
      active = false
      controller.abort()
    }
  }, [location, radiusKm, fetchNonce, forceNextRefresh])

  const activePharmacies = location ? pharmacies : []
  const activeApiError = location ? apiError : null

  const handleUpdateSettings = useCallback(
    (patch) => {
      setSettings((prev) => {
        const next = { ...prev, ...patch }
        saveSettings(next)
        if (patch.locationConsent === true && location) {
          saveConsentedLocation(location, true)
        } else if (patch.locationConsent === false) {
          clearConsentedLocation()
        }
        if (patch.defaultRadiusKm) {
          setRadiusKm(patch.defaultRadiusKm)
        }
        return next
      })
    },
    [location],
  )

  const handleToggleFavorite = useCallback(
    (pharmacy) => {
      const exists = favorites.some((item) => item.id === pharmacy.id)
      const next = exists
        ? favorites.filter((item) => item.id !== pharmacy.id)
        : [
            {
              id: pharmacy.id,
              osmType: pharmacy.osmType,
              osmId: pharmacy.osmId,
              lat: pharmacy.lat,
              lng: pharmacy.lng,
              name: pharmacy.name,
              address: pharmacy.address,
              phone: pharmacy.phone,
              openingHours: pharmacy.openingHours,
              website: pharmacy.website,
              category: pharmacy.category,
              dispensing: pharmacy.dispensing,
            },
            ...favorites,
          ]
      setFavorites(next)
      saveFavorites(next)
      showToast(exists ? 'Removed from Favorites' : 'Saved to Favorites')
    },
    [favorites, showToast],
  )

  const isFavorite = useCallback(
    (id) => favorites.some((item) => item.id === id),
    [favorites],
  )

  const handleClearAllFavorites = useCallback(() => {
    setFavorites([])
    saveFavorites([])
  }, [])

  const handleViewOnMap = useCallback((pharmacy) => {
    setSelectedPharmacyId(pharmacy.id)
    setIsPickingLocation(false)
    setActiveTab('map')
  }, [])

  const handleOpenCompass = useCallback((pharmacy) => {
    setCompassTargetId(pharmacy?.id || null)
    setActiveTab('compass')
  }, [])

  const handleOpenManualPicker = useCallback(() => {
    setSelectedPharmacyId(null)
    setIsPickingLocation(true)
    setActiveTab('map')
  }, [])

  const handlePickManualLocation = useCallback(
    ({ lat, lng }) => {
      clearGeoError()
      setIsPickingLocation(false)
      setSelectedPharmacyId(null)
      applyLocation({ lat, lng, source: 'manual' })
      showToast('Search location updated on map')
    },
    [applyLocation, clearGeoError, showToast],
  )

  const handleRefreshPharmacies = useCallback(() => {
    setForceNextRefresh(true)
    setFetchNonce((n) => n + 1)
  }, [])

  const handleToggleTheme = useCallback(() => {
    const nextTheme = resolvedTheme === 'dark' ? 'light' : 'dark'
    handleUpdateSettings({ theme: nextTheme })
  }, [resolvedTheme, handleUpdateSettings])

  const handleClearSavedLocation = useCallback(() => {
    clearConsentedLocation()
    setCacheNotice('Stored location cleared')
    setTimeout(() => setCacheNotice(''), 2500)
  }, [])

  const handleClearApiCache = useCallback(() => {
    clearOverpassCache()
    setCacheNotice('API cache cleared')
    setTimeout(() => setCacheNotice(''), 2500)
  }, [])

  const handleTriggerInstall = useCallback(async () => {
    if (!installPromptEvent) return
    installPromptEvent.prompt()
    await installPromptEvent.userChoice
    setInstallPromptEvent(null)
  }, [installPromptEvent])

  return (
    <div className="flex min-h-dvh flex-col bg-slate-50 text-slate-900 transition-colors dark:bg-[#071121] dark:text-slate-100">
      <Header
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        favoritesCount={favorites.length}
        location={location}
        locating={locating}
        onRefreshLocation={handleRequestGps}
        resolvedTheme={resolvedTheme}
        onToggleTheme={handleToggleTheme}
      />

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 pt-4 pb-24 md:pb-10">
        {activeTab === 'home' && (
          <HomeView
            location={location}
            locating={locating}
            geoError={geoError}
            radiusKm={radiusKm}
            onChangeRadius={setRadiusKm}
            searchQuery={searchQuery}
            onChangeSearchQuery={setSearchQuery}
            filterOpenNow={filterOpenNow}
            onToggleOpenNow={() => setFilterOpenNow((v) => !v)}
            filter247={filter247}
            onToggle247={() => setFilter247((v) => !v)}
            pharmacies={activePharmacies}
            loadingPharmacies={loadingPharmacies}
            apiError={activeApiError}
            fromCache={fromCache}
            onRequestGps={handleRequestGps}
            onPickOnMap={handleOpenManualPicker}
            onOpenMapTab={() => setActiveTab('map')}
            onOpenCompassTab={() => handleOpenCompass(null)}
            onRetryFetch={handleRefreshPharmacies}
            onRefreshPharmacies={handleRefreshPharmacies}
            isFavorite={isFavorite}
            onToggleFavorite={handleToggleFavorite}
            onViewOnMap={handleViewOnMap}
            onOpenCompass={handleOpenCompass}
          />
        )}

        {activeTab === 'compass' && (
          <CompassView
            location={location}
            locating={locating}
            radiusKm={radiusKm}
            pharmacies={activePharmacies}
            selectedTargetId={compassTargetId}
            onSelectTargetId={setCompassTargetId}
            onRequestGps={handleRequestGps}
            onPickOnMap={handleOpenManualPicker}
          />
        )}

        {activeTab === 'map' && (
          <PharmacyMap
            location={location}
            radiusKm={radiusKm}
            onChangeRadius={setRadiusKm}
            pharmacies={activePharmacies}
            selectedPharmacyId={selectedPharmacyId}
            onSelectPharmacy={setSelectedPharmacyId}
            isPickingLocation={isPickingLocation}
            onTogglePickMode={() => setIsPickingLocation((v) => !v)}
            onPickManualLocation={handlePickManualLocation}
            onUseGps={handleRequestGps}
            locating={locating}
            geoError={geoError}
            loading={loadingPharmacies}
            isFavorite={isFavorite}
            onToggleFavorite={handleToggleFavorite}
          />
        )}

        {activeTab === 'favorites' && (
          <FavoritesView
            favorites={favorites}
            location={location}
            onToggleFavorite={handleToggleFavorite}
            onClearAllFavorites={handleClearAllFavorites}
            onViewOnMap={handleViewOnMap}
            onOpenCompass={handleOpenCompass}
            onGoToHome={() => setActiveTab('home')}
          />
        )}

        {activeTab === 'settings' && (
          <SettingsView
            settings={settings}
            onUpdateSettings={handleUpdateSettings}
            onClearSavedLocation={handleClearSavedLocation}
            onClearApiCache={handleClearApiCache}
            cacheClearedNotice={cacheNotice}
            installPromptEvent={installPromptEvent}
            isStandalone={isStandalone}
            onTriggerInstall={handleTriggerInstall}
          />
        )}
      </main>

      <footer className="hidden border-t border-slate-200/80 bg-white/80 py-4 text-center text-xs text-slate-500 md:block dark:border-slate-800 dark:bg-[#09172e]/80 dark:text-slate-400">
        MediNear · Map &amp; pharmacy data &copy;{' '}
        <a
          href="https://www.openstreetmap.org/copyright"
          target="_blank"
          rel="noopener noreferrer"
          className="font-semibold text-emerald-600 hover:underline dark:text-emerald-400"
        >
          OpenStreetMap contributors
        </a>{' '}
        via Overpass API · Straight-line distances are approximate.
      </footer>

      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="animate-fade-slide-up fixed bottom-20 left-1/2 z-40 -translate-x-1/2 rounded-full bg-[#0b1b34] px-4 py-2 text-xs font-semibold text-white shadow-lg ring-1 ring-emerald-400/30 md:bottom-6 dark:bg-emerald-500 dark:text-[#071121]"
        >
          {toastMessage}
        </div>
      )}

      <BottomNav
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        favoritesCount={favorites.length}
      />
    </div>
  )
}
