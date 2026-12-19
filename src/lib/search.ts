import type { LL } from './geo'
import type { Line, Network, Stop } from './network'

export interface Place { name: string; kind: string; hood: string; ll: LL }
export type Hit = { type: 'line'; line: Line } | { type: 'stop'; stop: Stop } | { type: 'place'; place: Place }

const MAP: Record<string, string> = { ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u', â: 'a', î: 'i', û: 'u' }
export const fold = (s: string) => s.toLocaleLowerCase('tr').replace(/[çğıöşüâîû]/g, (c) => MAP[c]).replace(/[^a-z0-9]+/g, ' ').trim()

/** Sorgunun her kelimesi adın bir kelimesinin başıyla eşleşmeli; küçük puan daha iyi. */
function score(q: string[], text: string): number {
  const words = text.split(' ')
  let s = 0
  for (const w of q) {
    const i = words.findIndex((x) => x.startsWith(w))
    if (i >= 0) s += i + (words[i] === w ? 0 : 0.5)
    else if (w.length > 2 && text.includes(w)) s += 6
    else return Infinity
  }
  return s + words.length * 0.1
}

interface Doc { hit: Hit; text: string; base: number }
export function makeIndex(net: Network, places: Place[]) {
  const KIND: Record<string, number> = { mahalle: 0, saglik: 0, universite: 0, otogar: 0, avm: 0, kultur: 0.5, kurum: 0.5, okul: 1, park: 1, cami: 3, eczane: 2, market: 2.5, yer: 2, sokak: 3 }
  const docs: Doc[] = [
    ...net.lines.map((line): Doc => ({ hit: { type: 'line', line }, text: fold(`${line.code} ${line.name}`), base: 1 })),
    ...net.stops.map((stop): Doc => ({ hit: { type: 'stop', stop }, text: fold(stop.name), base: 1.2 })),
    ...places.map((place): Doc => ({ hit: { type: 'place', place }, text: fold(`${place.name} ${place.hood}`), base: KIND[place.kind] ?? 2 })),
  ]
  return (query: string, types: Hit['type'][], limit = 30): Hit[] => {
    const f = fold(query)
    if (!f) return []
    const q = f.split(' ')
    const res: [number, Hit][] = []
    for (const d of docs) {
      if (!types.includes(d.hit.type)) continue
      let s = score(q, d.text) + d.base
      if (d.hit.type === 'stop' && /^\d+$/.test(f) && d.hit.stop.id.includes(f)) s = d.hit.stop.id === f ? -2 : d.hit.stop.id.startsWith(f) || d.hit.stop.id.endsWith(f) ? 0.5 : 2
      if (d.hit.type === 'line' && fold(d.hit.line.code) === f) s = -3
      if (s < Infinity) res.push([s, d.hit])
    }
    return res.sort((a, b) => a[0] - b[0]).slice(0, limit).map((r) => r[1])
  }
}
export type Search = ReturnType<typeof makeIndex>
