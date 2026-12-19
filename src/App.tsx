import { Bus, House, MapPin, Menu, Route as RouteIcon, Star } from 'lucide-react'
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import TrackCard from './components/TrackCard'
import { AppCtx, useNow, useRoute, type Scene } from './lib/app'
import { setBars } from './lib/device'
import type { Network } from './lib/network'
import type { Search } from './lib/search'
import { useStore } from './lib/store'
import Favorites from './pages/Favorites'
import Find from './pages/Find'
import Home from './pages/Home'
import LinePage from './pages/Line'
import Lines from './pages/Lines'
import MenuPage from './pages/Menu'
import Kart from './pages/Kart'
import Stops from './pages/Stops'
import TopUp from './pages/TopUp'
import Plan from './pages/Plan'
import StopPage from './pages/Stop'

const MapView = lazy(() => import('./components/MapView')) // harita kütüphanesi büyük; saatler onu beklemesin

const NAV = [
  ['', 'Ana sayfa', House], ['duraklar', 'Duraklar', MapPin], ['hatlar', 'Hatlar', Bus], ['nasil', 'Nasıl giderim', RouteIcon], ['favoriler', 'Favoriler', Star], ['menu', 'Menü', Menu],
] as const
const PAGES = { '': Home, ara: Find, durak: StopPage, hatlar: Lines, hat: LinePage, duraklar: Stops, yakin: Stops, kart: Kart, dolum: TopUp, nasil: Plan, favoriler: Favorites, menu: MenuPage }
const TAB: Record<string, string> = { hat: 'hatlar', ara: '', durak: 'duraklar', yakin: 'duraklar', kart: '', dolum: '' }
const NO_MAP = ['ara', 'hatlar', 'favoriler', 'menu', 'kart'] // telefonda haritasız ekranlar

function useMedia(query: string) {
  const q = useMemo(() => matchMedia(query), [query])
  const [on, set] = useState(q.matches)
  useEffect(() => {
    const f = () => set(q.matches)
    q.addEventListener('change', f)
    return () => q.removeEventListener('change', f)
  }, [q])
  return on
}

export default function App({ net, find }: { net: Network; find: Search }) {
  const now = useNow()
  const route = useRoute()
  const { theme } = useStore()
  const dark = useMedia('(prefers-color-scheme: dark)')
  const wide = useMedia('(min-width: 900px)')
  const mode = theme ?? (dark ? 'dark' : 'light')
  const [scene, setScene] = useState<Scene>({ key: '' })
  const [bus, setBus] = useState<string | null>(null)
  const panel = useRef<HTMLElement>(null)

  const page = route.path[0] ?? ''
  const Page = PAGES[page as keyof typeof PAGES] ?? Home
  const id = route.path.slice(0, 3).join('/')
  useEffect(() => { document.documentElement.dataset.theme = mode; void setBars(mode) }, [mode])
  useEffect(() => { panel.current?.scrollTo(0, 0); setBus(null) }, [id])

  const ctx = useMemo(() => ({ net, find, now, setScene, bus, setBus }), [net, find, now, bus])
  const showMap = wide || !NO_MAP.includes(page)
  return (
    <AppCtx.Provider value={ctx}>
      <div className="app" data-map={!showMap ? 'none' : scene.onPick ? 'full' : 'half'} data-page={page || 'home'}>
        <nav className="nav" aria-label="Ana menü">
          {NAV.map(([p, label, Icon]) => (
            <a key={p} href={`#/${p}`} aria-current={(TAB[page] ?? page) === p ? 'page' : undefined}><Icon aria-hidden /><span>{label}</span></a>
          ))}
        </nav>
        <main className="panel" ref={panel}>
          <TrackCard net={net} now={now} />
          <Page key={id} route={route} />
        </main>
        {showMap && <Suspense fallback={<div className="map" />}><MapView net={net} scene={scene} theme={mode} bus={bus} setBus={setBus} /></Suspense>}
      </div>
    </AppCtx.Provider>
  )
}
