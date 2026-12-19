// "Nasıl giderim?" motoru: RAPTOR (tur tabanlı toplu taşıma rotalama), en çok 2 aktarma.
import { DETOUR, metres, walkMin, type LL } from './geo'
import { lowerBound, serviceOn, type Network, type Stop, type Trip } from './network'
import type { Now } from './time'

export type Leg =
  | { kind: 'walk'; from: LL; to: LL; toStop?: Stop; m: number; min: number }
  | { kind: 'ride'; trip: Trip; dep: number; from: number; to: number; start: number; end: number }
export interface Journey { legs: Leg[]; leave: number; arrive: number; transfers: number; walk: number; ride: number }

const ROUNDS = 3
export const CHANGE = 3 // dk: araç değiştirirken en az pay; saatler tarifeden geldiği için kıl payı aktarma önerilmez
const TRANSFER_M = 450
const ACCESS_M = [1300, 500] // önce en hızlısı, sonra az yürümelisi aranır

const feet = new WeakMap<Network, { to: number; m: number }[][]>()
function footpaths(net: Network) {
  let f = feet.get(net)
  if (!f) {
    f = net.stops.map((a) => net.stops.flatMap((b) => { const m = metres(a.ll, b.ll) * DETOUR; return b !== a && m <= TRANSFER_M ? [{ to: b.i, m }] : [] }))
    feet.set(net, f)
  }
  return f
}

/** Noktaya yürünebilir duraklar; çevrede durak yoksa en yakın üçü */
function around(net: Network, p: LL, limit: number) {
  const all = net.stops.map((s) => ({ s: s.i, m: metres(p, s.ll) * DETOUR })).sort((a, b) => a.m - b.m)
  const near = all.filter((x) => x.m <= limit)
  return near.length ? near : all.slice(0, 3)
}

// Her turda durak başına iki ayrı etiket: araçtan orada inmek ve başka duraktan yürüyerek gelmek.
// Ayrı tutulur; yoksa yürüyüş, altındaki iniş bilgisini ezer.
interface Round { ride: ({ trip: Trip; from: number; to: number } | undefined)[]; foot: ({ from: number; m: number } | undefined)[] }
interface Found { stop: number; k: number; back: Round[] }

function search(net: Network, deps: number[][], access: { s: number; m: number }[], egress: Map<number, number>, start: number): Found[] {
  const n = net.stops.length, foot = footpaths(net)
  const best = new Float64Array(n).fill(Infinity)
  let prev = new Float64Array(n).fill(Infinity)
  const back: Round[] = [{ ride: [], foot: [] }]
  let marked = new Set<number>()
  for (const { s, m } of access) { const t = start + walkMin(m); prev[s] = t; best[s] = t; marked.add(s) }
  let target = Infinity
  const found: Found[] = []

  for (let k = 1; k <= ROUNDS && marked.size; k++) {
    const cur = new Float64Array(n).fill(Infinity)
    const b: Round = (back[k] = { ride: [], foot: [] })
    const queue = new Map<Trip, number>()
    for (const s of marked) for (const { trip, pos } of net.stops[s].calls) if (pos < (queue.get(trip) ?? Infinity)) queue.set(trip, pos)
    const rode = new Set<number>()
    for (const [trip, first] of queue) {
      const list = deps[trip.i]
      let dep = Infinity, board = -1
      for (let p = first; p < trip.stops.length; p++) {
        const s = trip.stops[p].i
        if (board >= 0) {
          const t = dep + trip.off[p]
          if (t < Math.min(best[s], target)) { cur[s] = best[s] = t; b.ride[s] = { trip, from: board, to: p }; rode.add(s) }
        }
        const ready = prev[s] + (k > 1 ? CHANGE : 0)
        if (ready < Infinity && ready <= dep + trip.off[p]) {
          const d = list[lowerBound(list, ready - trip.off[p])]
          if (d !== undefined && d < dep) { dep = d; board = p }
        }
      }
    }
    // Varış: araçtan inilen duraktan hedefe yürünür
    let end = -1
    for (const [s, m] of egress) if (rode.has(s) && cur[s] + walkMin(m) < target) { target = cur[s] + walkMin(m); end = s }
    if (end >= 0) found.push({ stop: end, k, back: back.map((x) => ({ ride: x.ride.slice(), foot: x.foot.slice() })) })
    // Aktarma yürüyüşleri, iniş saatlerinin kopyası üzerinden (art arda iki yürüyüş olmasın)
    marked = new Set(rode)
    const landed = [...rode].map((s) => [s, cur[s]] as const)
    for (const [s, at] of landed) for (const { to, m } of foot[s]) {
      const t = at + walkMin(m)
      if (t < best[to] && t < target) { cur[to] = best[to] = t; b.foot[to] = { from: s, m }; marked.add(to) }
    }
    prev = cur
  }
  return found
}

function assemble(deps: number[][], from: LL, to: LL, r: Found & { startAt: number }, access: Map<number, number>, egress: Map<number, number>): Journey | null {
  type R = { trip: Trip; from: number; to: number; walkAfter: number }
  const rides: R[] = []
  let s = r.stop, walkAfter = egress.get(s)!
  for (let k = r.k; k > 0; k--) {
    const f = k < r.k ? r.back[k].foot[s] : undefined
    if (f) { walkAfter = f.m; s = f.from }
    const b = r.back[k].ride[s]
    if (!b) return null
    rides.unshift({ ...b, walkAfter })
    s = b.trip.stops[b.from].i
    walkAfter = 0
  }
  const first = access.get(s)
  if (first === undefined) return null

  // İleri doğru en erken binişler, sonra geriye doğru: son aracı kaçırmadan evden en geç çıkış
  const chosen: number[] = []
  let t = r.startAt + walkMin(first)
  rides.forEach((x, i) => {
    const list = deps[x.trip.i], d = list[lowerBound(list, t - x.trip.off[x.from] + (i ? CHANGE : 0))]
    chosen.push(d)
    t = d + x.trip.off[x.to] + (x.walkAfter && i < rides.length - 1 ? walkMin(x.walkAfter) : 0)
  })
  if (chosen.some((d) => d === undefined)) return null
  for (let i = rides.length - 2; i >= 0; i--) {
    const x = rides[i], y = rides[i + 1]
    const limit = chosen[i + 1] + y.trip.off[y.from] - CHANGE - (x.walkAfter ? walkMin(x.walkAfter) : 0) - x.trip.off[x.to]
    const list = deps[x.trip.i], k = lowerBound(list, limit + 1e-6) - 1
    if (list[k] > chosen[i]) chosen[i] = list[k]
  }

  const legs: Leg[] = []
  const a = rides[0], startStop = a.trip.stops[a.from]
  const leave = chosen[0] + a.trip.off[a.from] - walkMin(first)
  legs.push({ kind: 'walk', from, to: startStop.ll, toStop: startStop, m: first, min: walkMin(first) })
  rides.forEach((x, i) => {
    const start = chosen[i] + x.trip.off[x.from], end = chosen[i] + x.trip.off[x.to]
    legs.push({ kind: 'ride', trip: x.trip, dep: chosen[i], from: x.from, to: x.to, start, end })
    const off = x.trip.stops[x.to], nx = rides[i + 1]
    if (!nx) legs.push({ kind: 'walk', from: off.ll, to, m: x.walkAfter, min: walkMin(x.walkAfter) })
    else if (x.walkAfter) { const on = nx.trip.stops[nx.from]; legs.push({ kind: 'walk', from: off.ll, to: on.ll, toStop: on, m: x.walkAfter, min: walkMin(x.walkAfter) }) }
  })
  const last = rides[rides.length - 1]
  const sum = (kind: Leg['kind'], f: (l: Leg) => number) => legs.filter((l) => l.kind === kind).reduce((v, l) => v + f(l), 0)
  return {
    legs, leave, arrive: chosen[chosen.length - 1] + last.trip.off[last.to] + walkMin(last.walkAfter), transfers: rides.length - 1,
    walk: sum('walk', (l) => (l.kind === 'walk' ? l.m : 0)), ride: sum('ride', (l) => (l.kind === 'ride' ? l.end - l.start : 0)),
  }
}

/** İki nokta arasında seçenekler: ardışık kalkışlar için aranır, her bakımdan kötü olanlar elenir. */
export function plan(net: Network, from: LL, to: LL, when: Now): Journey[] {
  const deps = serviceOn(net, when.date)
  const all = new Map<string, Journey>()
  const direct = metres(from, to) * DETOUR
  for (const limit of ACCESS_M) {
    const acc = around(net, from, limit), accMap = new Map(acc.map((x) => [x.s, x.m])), egr = new Map(around(net, to, limit).map((x) => [x.s, x.m]))
    let t = when.min
    for (let i = 0; i < 5; i++) {
      const js = search(net, deps, acc, egr, t).flatMap((r) => assemble(deps, from, to, { ...r, startAt: t }, accMap, egr) ?? [])
      if (!js.length) break
      for (const j of js) all.set(j.legs.map((l) => (l.kind === 'ride' ? `${l.trip.i}:${l.dep}:${l.from}:${l.to}` : '')).join('|'), j)
      t = Math.floor(Math.min(...js.map((j) => j.leave))) + 1
    }
  }
  const list = [...all.values()].filter((j) => j.walk < direct * 1.5 + 300)
  const dominated = (a: Journey) => list.some((b) => b !== a && b.leave >= a.leave && b.arrive <= a.arrive && b.transfers <= a.transfers && b.walk <= a.walk + 50 && (b.leave > a.leave || b.arrive < a.arrive || b.transfers < a.transfers || b.walk < a.walk))
  const out = list.filter((a) => !dominated(a)).sort((a, b) => a.arrive - b.arrive || a.transfers - b.transfers)
  if (direct <= 2200) {
    const min = walkMin(direct)
    out.unshift({ legs: [{ kind: 'walk', from, to, m: direct, min }], leave: when.min, arrive: when.min + min, transfers: 0, walk: direct, ride: 0 })
  }
  return out.slice(0, 8)
}
