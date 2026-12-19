import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { checkCard, formatCard } from '../src/lib/card'
import { DETOUR, metres, pointAt, walkMin, type LL } from '../src/lib/geo'
import { arrivalsAt, vehicleAt, vehiclesOn } from '../src/lib/live'
import { buildNetwork, lowerBound, serviceOn } from '../src/lib/network'
import { CHANGE, plan } from '../src/lib/router'
import { makeIndex, type Place } from '../src/lib/search'
import { atDate, dayType, hhmm, nowTR } from '../src/lib/time'

const load = (f: string) => JSON.parse(readFileSync(`public/data/${f}.json`, 'utf8'))
const net = buildNetwork(load('network'))
const places: Place[] = load('places').map(([name, kind, hood, lat, lon]: [string, string, string, number, number]) => ({ name, kind, hood, ll: [lat, lon] }))
const FRI = '2026-12-18'
const stop = (id: string) => net.byStopId.get(id)!

describe('veri', () => {
  it('her yönde süre ve mesafe artar, çizgi duraklara yakındır', () => {
    for (const t of net.trips) {
      expect(t.off[0]).toBe(0)
      for (let i = 1; i < t.off.length; i++) { expect(t.off[i]).toBeGreaterThanOrEqual(t.off[i - 1]); expect(t.at[i]).toBeGreaterThanOrEqual(t.at[i - 1]) }
      expect(Math.abs(t.path.cum.at(-1)! - t.at.at(-1)!)).toBeLessThan(60)
      for (const d of t.dep) for (let i = 1; i < d.length; i++) expect(d[i]).toBeGreaterThan(d[i - 1])
    }
  })
  it('videodaki Kentkart ekranıyla aynı: 1 numara, 10872 Konuralp Merkez', () => {
    const t = net.byCode.get('1')!.trips[0]
    expect(t.stops.slice(0, 4).map((s) => s.id)).toEqual(['10872', '10870', '10868', '10861'])
    expect(stop('10872').name).toBe('Konuralp Merkez')
  })
})

describe('zaman', () => {
  it('Türkiye saatini kullanır', () => {
    const n = nowTR(new Date('2026-12-18T21:30:00Z'))
    expect([n.date, n.dow, Math.round(n.min)]).toEqual(['2026-12-19', 6, 30])
    expect([5, 6, 0].map(dayType)).toEqual([0, 1, 2])
    expect(hhmm(1445)).toBe('00:05')
  })
})

describe('varışlar', () => {
  it('1 numara 08:00 seferi Konuralp Merkez’de görünür', () => {
    const { next } = arrivalsAt(net, stop('10872'), atDate(FRI, 7 * 60 + 50))
    const a = next.find((x) => x.call.trip.line.code === '1' && x.call.trip.dir === 0)!
    expect(a.wait).toBe(10); expect(a.started).toBe(false)
  })
  it('gece yarısını aşan dünkü sefer ertesi gün hâlâ yolda görünür', () => {
    const t = net.byCode.get('7')!.trips[0] // 24:00 kalkışı var
    const v = vehiclesOn(net, t, atDate('2026-12-19', 10))
    expect(v.some((x) => x.dep === 0)).toBe(true)
  })
  it('hafta sonu çalışmayan hat “sefer yok” listesine düşer', () => {
    const { next, done } = arrivalsAt(net, stop('10872'), atDate('2026-12-20', 12 * 60))
    expect(next.some((x) => x.call.trip.line.code === '1')).toBe(false)
    expect(done.some((c) => c.trip.line.code === '1')).toBe(true)
  })
})

/** Bağımsız denetçi: aktarma sınırı olmayan, zamana bağlı Dijkstra ile en erken varış */
function dijkstra(from: LL, to: LL, start: number) {
  const deps = serviceOn(net, FRI), walk = (a: LL, b: LL) => metres(a, b) * DETOUR
  // düğüm: durak × (araçtan yeni indi mi); yürüyüşten sonra tekrar yürünmez
  const T = [new Map<number, number>(), new Map<number, number>()], open: [number, number, number][] = []
  const put = (t: number, s: number, m: 0 | 1) => { if (t < (T[m].get(s) ?? Infinity)) { T[m].set(s, t); open.push([t, s, m]) } }
  // motorla aynı kural: 1300 m içinde durak yoksa en yakın üçü
  const near = (p: LL) => { const l = net.stops.map((s) => [s.i, walk(p, s.ll)] as const).sort((a, b) => a[1] - b[1]); const n = l.filter((x) => x[1] <= 1300); return new Map(n.length ? n : l.slice(0, 3)) }
  const out = near(to)
  for (const [s, m] of near(from)) put(start + walkMin(m) - CHANGE, s, 0)
  let best = Infinity
  while (open.length) {
    open.sort((a, b) => b[0] - a[0])
    const [t, i, m] = open.pop()!
    if (t >= best || T[m].get(i)! < t) continue
    const s = net.stops[i]
    if (m === 1) {
      if (out.has(i)) best = Math.min(best, t + walkMin(out.get(i)!))
      for (const o of net.stops) if (o !== s && walk(s.ll, o.ll) <= 450) put(t + walkMin(walk(s.ll, o.ll)), o.i, 0)
    }
    for (const { trip, pos } of s.calls) {
      const l = deps[trip.i], d = l[lowerBound(l, t + CHANGE - trip.off[pos] - 1e-9)]
      if (d !== undefined) for (let p = pos + 1; p < trip.stops.length; p++) put(d + trip.off[p], trip.stops[p].i, 1)
    }
  }
  return best
}

describe('rota', () => {
  it('Konuralp → Melen Park için 7 numarayı aktarmasız önerir', () => {
    const js = plan(net, stop('10872').ll, stop('10008').ll, atDate(FRI, 9 * 60))
    expect(js.some((j) => j.transfers === 0 && j.legs.some((l) => l.kind === 'ride' && l.trip.line.code === '7'))).toBe(true)
  })
  it('rastgele 60 yolculukta tutarlı ve en erken varış bağımsız denetçiyle aynı', () => {
    let seed = 7, checked = 0
    const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647
    for (let n = 0; n < 60; n++) {
      const a = net.stops[Math.floor(rnd() * net.stops.length)].ll, b = net.stops[Math.floor(rnd() * net.stops.length)].ll
      const start = Math.floor(420 + rnd() * 780)
      const js = plan(net, a, b, atDate(FRI, start)).filter((j) => j.legs.some((l) => l.kind === 'ride'))
      for (const j of js) {
        let t = j.leave, rides = 0
        expect(j.leave).toBeGreaterThanOrEqual(start)
        for (const l of j.legs) {
          if (l.kind === 'walk') t += l.min
          else {
            expect(l.start).toBeGreaterThanOrEqual(t + (rides++ ? CHANGE : 0) - 1e-6); expect(l.to).toBeGreaterThan(l.from)
            expect(serviceOn(net, FRI)[l.trip.i]).toContain(l.dep)
            t = l.end
          }
        }
        expect(j.arrive).toBeCloseTo(t, 6)
      }
      if (metres(a, b) * DETOUR > 2200 && js.length) {
        const ref = dijkstra(a, b, start), mine = Math.min(...js.map((j) => j.arrive))
        if (mine < ref - 1e-6) console.log(n, start, ref, JSON.stringify(js.find((j) => j.arrive === mine)!.legs.map((l) => l.kind === 'walk' ? ['w', Math.round(l.m), l.min, l.toStop?.id] : [l.trip.line.code, l.trip.dir, l.dep, l.trip.stops[l.from].id, l.start, l.trip.stops[l.to].id, l.end])))
        expect(mine).toBeGreaterThanOrEqual(ref - 1e-6)
        if (mine <= ref + 1e-6) checked++
        else console.log('fark', n, (mine - ref).toFixed(1), js[0].transfers)
      }
    }
    console.log('birebir eşleşen', checked)
    expect(checked).toBeGreaterThan(35)
  }, 60_000) // denetçi bilerek kaba kuvvet, yavaş makinede 5 saniyeyi geçiyor
  it('son seferden sonra ertesi sabahı önerir', () => {
    const js = plan(net, stop('10872').ll, stop('10008').ll, atDate(FRI, 1439))
    expect(js.at(-1)!.leave).toBeGreaterThanOrEqual(1439)
  })
  it('hızlıdır', () => {
    const t = performance.now()
    plan(net, stop('10872').ll, stop('10156').ll, atDate(FRI, 600))
    expect(performance.now() - t).toBeLessThan(400)
  })
})

describe('arama', () => {
  const find = makeIndex(net, places)
  it('Türkçe karakter olmadan da bulur', () => {
    const names = find('dogan', ['stop', 'place', 'line']).map((h) => (h.type === 'place' ? h.place.name : h.type === 'stop' ? h.stop.name : h.line.name))
    expect(names.some((n) => n.includes('Doğanlı'))).toBe(true)
  })
  it('durak numarası ve hat kodu tam eşleşince başa gelir', () => {
    const a = find('10872', ['stop'])[0], b = find('7', ['line', 'stop', 'place'])[0]
    expect(a.type === 'stop' && a.stop.id).toBe('10872'); expect(b.type === 'line' && b.line.code).toBe('7')
  })
  it('hastaneyi bulur', () => {
    const h = find('devlet hast', ['place'])[0]
    expect(h.type === 'place' && h.place.name).toContain('Devlet Hastanesi')
  })
})

describe('canlı araç', () => {
  it('tarifedeki dakikada durağın tam üstündedir, arada ileri gider', () => {
    for (const code of ['5', '7', '12']) for (const t of net.byCode.get(code)!.trips) {
      const dep = t.dep[0][0]
      let last = -1
      for (let i = 0; i < t.stops.length - 1; i++) {
        const v = vehicleAt(t, dep, dep + t.off[i])!
        expect(metres(v.ll, pointAt(t.path, t.at[i]))).toBeLessThan(1)
        const mid = vehicleAt(t, dep, dep + (t.off[i] + t.off[i + 1]) / 2)!
        expect(mid.m).toBeGreaterThanOrEqual(v.m); expect(v.m).toBeGreaterThanOrEqual(last)
        last = mid.m
      }
      expect(vehicleAt(t, dep, dep - 0.1)).toBeNull()
      expect(vehicleAt(t, dep, dep + t.off.at(-1)! + 0.1)).toBeNull()
    }
  })
})

describe('kentkart', () => {
  it('numarayı biçimler, yanlış ve banka kartı numarasını geri çevirir', () => {
    expect(formatCard('01234567890')).toBe('01234-56789-0')
    expect(checkCard('01234-56789-0', [])).toBe('')
    expect(checkCard('1234', [])).toContain('11 haneli')
    expect(checkCard('4111111111111111', [])).toContain('banka kartı')
    expect(checkCard('01234567890', [{ name: 'a', no: '01234567890', color: 0 }])).toContain('zaten')
  })
})
