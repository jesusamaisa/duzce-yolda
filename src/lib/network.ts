import { decode, measure, type LL, type Path } from './geo'
import { addDays, dayType, type Now } from './time'

export interface RawDir { head: string; stops: number[]; off: number[]; at: number[]; geo: string; dep: number[][] }
export interface RawNetwork {
  snapshot: string; validUntil: string
  stops: [id: string, name: string, lat: number, lon: number][]
  lines: { id: string; code: string; name: string; dirs: RawDir[] }[]
  inactive: { code: string; name: string }[]
}

export interface Stop { i: number; id: string; name: string; ll: LL; calls: Call[] }
/** Bir hattın tek yönü. off: ilk duraktan itibaren dakika, at: çizgi boyunca metre, dep: gün türüne göre kalkışlar */
export interface Trip { i: number; line: Line; dir: number; head: string; stops: Stop[]; off: number[]; at: number[]; path: Path; dep: number[][] }
export interface Call { trip: Trip; pos: number }
export interface Line { code: string; name: string; color: string; trips: Trip[] }
export interface Network { snapshot: string; validUntil: string; stops: Stop[]; lines: Line[]; trips: Trip[]; inactive: { code: string; name: string }[]; byStopId: Map<string, Stop>; byCode: Map<string, Line> }

// Beyaz yazıyla hepsi en az 4.5:1 karşıtlık verir
const COLORS = ['#B3243C', '#1F5FBF', '#0B7357', '#8A3FB0', '#A84A08', '#0A7185', '#A3246E', '#4B6B12', '#5A4BC4', '#85540F', '#2C6A8A', '#7A2E2E']

export function buildNetwork(raw: RawNetwork): Network {
  const stops: Stop[] = raw.stops.map(([id, name, lat, lon], i) => ({ i, id, name, ll: [lat, lon], calls: [] }))
  const trips: Trip[] = []
  const lines = raw.lines.map((l, n): Line => {
    const line: Line = { code: l.code, name: l.name, color: COLORS[n % COLORS.length], trips: [] }
    line.trips = l.dirs.map((d, dir) => {
      const t: Trip = { i: trips.length, line, dir, head: d.head, stops: d.stops.map((s) => stops[s]), off: d.off.map((s) => s / 60), at: d.at, path: measure(decode(d.geo)), dep: d.dep }
      trips.push(t)
      t.stops.forEach((s, pos) => s.calls.push({ trip: t, pos }))
      return t
    })
    return line
  })
  return { snapshot: raw.snapshot, validUntil: raw.validUntil, inactive: raw.inactive, stops, lines, trips, byStopId: new Map(stops.map((s) => [s.id, s])), byCode: new Map(lines.map((l) => [l.code, l])) }
}

/**
 * Bir tarihin çevresindeki kalkışlar, o günün gece yarısına göre dakika olarak:
 * dünün gece yarısını aşan seferleri (negatif taraf), bugün ve yarın (1440+).
 */
export type Service = number[][]
const services = new WeakMap<Network, Map<string, Service>>()
export function serviceOn(net: Network, date: Now['date']): Service {
  let cache = services.get(net)
  if (!cache) services.set(net, (cache = new Map()))
  let s = cache.get(date)
  if (!s) {
    const type = (n: number) => dayType(new Date(`${addDays(date, n)}T00:00:00Z`).getUTCDay())
    s = net.trips.map((t) => [-1, 0, 1].flatMap((n) => t.dep[type(n)].map((m) => m + n * 1440)).sort((a, b) => a - b))
    cache.set(date, s)
  }
  return s
}

/** Sıralı dizide x'ten küçük olmayan ilk öğenin yeri */
export function lowerBound(a: number[], x: number) {
  let lo = 0, hi = a.length
  while (lo < hi) { const m = (lo + hi) >> 1; if (a[m] < x) lo = m + 1; else hi = m }
  return lo
}
