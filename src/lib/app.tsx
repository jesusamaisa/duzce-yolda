import { createContext, useContext, useEffect, useState } from 'react'
import { APP } from './device'
import type { LL } from './geo'
import type { Vehicle } from './live'
import type { Network, Stop } from './network'
import type { Search } from './search'
import { nowTR, type Now } from './time'

export interface Scene {
  key: string // değişince harita yeniden ortalanır
  paths?: { pts: LL[]; color: string; width?: number; opacity?: number; dashed?: boolean }[]
  stops?: { stop: Stop; color: string; label?: string }[]
  vehicles?: Vehicle[]
  mini?: boolean // şehir görünümünde küçük otobüs simgeleri
  points?: { ll: LL; name: string; go: string }[] // dolum noktaları
  pins?: { ll: LL; kind: 'from' | 'to' | 'me' | 'stop' }[]
  fit?: LL[]
  onPick?: (ll: LL) => void
}
/** Merkez, Konuralp ve üniversiteyi içine alan varsayılan görünüm */
export const CITY: LL[] = [[40.822, 31.115], [40.912, 31.205]]
interface Ctx { net: Network; find: Search; now: Now; setScene: (s: Scene) => void; bus: string | null; setBus: (key: string | null) => void } // bus: haritada izlenen araç
export const AppCtx = createContext<Ctx>(null!)
export const useApp = () => useContext(AppCtx)

/** Sayfanın haritada göstereceği sahne. deps değişince yenilenir. */
export function useScene(make: () => Scene, deps: unknown[]) {
  const { setScene } = useApp()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { setScene(make()) }, deps)
}

export function useNow(every = 10_000) {
  const [now, set] = useState(() => nowTR())
  useEffect(() => {
    const tick = () => set(nowTR())
    const id = setInterval(tick, every)
    document.addEventListener('visibilitychange', tick)
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', tick) }
  }, [every])
  return now
}

export interface Route { path: string[]; q: URLSearchParams }
const parse = (): Route => {
  const [p, q] = location.hash.replace(/^#\/?/, '').split('?')
  return { path: p.split('/').filter(Boolean).map(decodeURIComponent), q: new URLSearchParams(q) }
}
export function useRoute() {
  const [r, set] = useState(parse)
  useEffect(() => { const f = () => set(parse()); addEventListener('hashchange', f); return () => removeEventListener('hashchange', f) }, [])
  return r
}
export const go = (to: string, replace = false) => (replace ? location.replace(`#${to}`) : (location.hash = to))
export const back = () => (history.length > 1 ? history.back() : go('/'))

export const spotParam = (s: { name: string; ll: LL }) => `${s.ll[0].toFixed(5)},${s.ll[1].toFixed(5)},${s.name}`
export const planLink = (to?: { name: string; ll: LL }, from?: { name: string; ll: LL }) => {
  const q = new URLSearchParams()
  if (from) q.set('from', spotParam(from))
  if (to) q.set('to', spotParam(to))
  return `/nasil?${q}`
}

export function locate(): Promise<LL> {
  return new Promise((ok, no) => {
    if (!navigator.geolocation) return no(new Error('Bu cihazda konum desteği yok.'))
    navigator.geolocation.getCurrentPosition(
      (p) => ok([p.coords.latitude, p.coords.longitude]),
      (e) => no(new Error(e.code === 1 ? `Konum izni kapalı. ${APP ? 'Telefonun' : 'Tarayıcı'} ayarlarından izin verebilir ya da haritadan bir nokta seçebilirsin.` : 'Konumun alınamadı. Haritadan bir nokta seçebilirsin.')),
      { enableHighAccuracy: true, timeout: 10_000, maximumAge: 30_000 },
    )
  })
}
