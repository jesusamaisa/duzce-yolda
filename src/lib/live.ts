// "Otobüs nerede?" hesapları. Kaynak: sefer tarifesi. Canlı GPS akışı bağlandığında
// yalnızca bu dosyanın döndürdüğü değerler değişecek, ekranlar aynı kalacak.
import { pointAt, type LL } from './geo'
import { lowerBound, serviceOn, type Call, type Network, type Stop, type Trip } from './network'
import type { Now } from './time'

export interface Arrival { call: Call; dep: number; at: number; wait: number; started: boolean; stopsAway: number; later: number[] }

/** Duraktan geçecek seferler: her hat-yön için en yakın sefer + sonrakiler. Son durakta biten hatlar listelenmez. */
export function arrivalsAt(net: Network, stop: Stop, now: Now, horizon = 24 * 60): { next: Arrival[]; done: Call[] } {
  const svc = serviceOn(net, now.date)
  const next: Arrival[] = [], done: Call[] = []
  const seen = new Set<Trip>()
  for (const call of stop.calls) {
    const { trip, pos } = call
    if (pos === trip.stops.length - 1 || seen.has(trip)) continue
    seen.add(trip)
    const deps = svc[trip.i], off = trip.off[pos]
    const k = lowerBound(deps, now.min - 0.5 - off)
    const dep = deps[k]
    // gece yarısından sonrasına kalan ilk sefer "yarın" demektir; bugünün listesinde yer almaz
    if (dep === undefined || dep + off - now.min > horizon || dep >= 1440 + 180) { done.push(call); continue }
    const started = dep <= now.min
    next.push({
      call, dep, at: dep + off, wait: Math.max(0, dep + off - now.min), started,
      stopsAway: started ? Math.max(0, pos - positionAt(trip, now.min - dep)) : pos,
      later: deps.slice(k + 1, k + 4).filter((d) => d < 1440 + 180).map((d) => d + off),
    })
  }
  next.sort((a, b) => a.wait - b.wait)
  return { next, done }
}

/** Kalkıştan t dakika sonra geçilmiş son durağın sırası */
export function positionAt(trip: Trip, t: number) {
  let i = 0
  while (i + 1 < trip.off.length && trip.off[i + 1] <= t) i++
  return i
}

/** m: hattın başından metre, f: iki durak arasında ne kadar ilerlediği (0–1) */
export interface Vehicle { trip: Trip; dep: number; pos: number; ll: LL; nextIn: number; m: number; f: number }
export const busKey = (v: { trip: Trip; dep: number }) => `${v.trip.i}:${v.dep}`
export function vehicleAt(trip: Trip, dep: number, min: number): Vehicle | null {
  const t = min - dep, end = trip.off[trip.off.length - 1]
  if (t < 0 || t > end) return null
  const pos = Math.min(positionAt(trip, t), trip.off.length - 2)
  const span = trip.off[pos + 1] - trip.off[pos] || 1, f = Math.min(1, (t - trip.off[pos]) / span)
  const m = trip.at[pos] + f * (trip.at[pos + 1] - trip.at[pos])
  return { trip, dep, pos, m, f, ll: pointAt(trip.path, m), nextIn: trip.off[pos + 1] - t }
}
export function vehiclesOn(net: Network, trip: Trip, now: Now): Vehicle[] {
  return serviceOn(net, now.date)[trip.i].flatMap((dep) => vehicleAt(trip, dep, now.min) ?? [])
}
