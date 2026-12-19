// Ham GTFS + OpenStreetMap verisini uygulamanın okuduğu iki dosyaya çevirir:
//   public/data/network.json  (hatlar, duraklar, saatler, güzergâh çizgileri)
//   public/data/places.json   (aranabilir yerler)
// Çalıştırma: npm run data
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const RAW = path.join(ROOT, 'data/raw')
const OUT = path.join(ROOT, 'public/data')

// ---------- yardımcılar ----------
const readCsv = (file) => {
  const [head, ...lines] = fs.readFileSync(path.join(RAW, 'gtfs', file), 'utf8').replace(/^\uFEFF/, '').trim().split(/\r?\n/)
  const keys = head.split(',')
  return lines.map((line) => {
    const cells = line.match(/("([^"]|"")*"|[^,]*)(,|$)/g).map((c) => c.replace(/,$/, '').replace(/^"|"$/g, '').replace(/""/g, '"'))
    return Object.fromEntries(keys.map((k, i) => [k, cells[i] ?? '']))
  })
}
const KX = Math.cos((40.84 * Math.PI) / 180) * 111320
const KY = 110950
const toXY = ([lat, lon]) => [lon * KX, lat * KY]
const toLL = ([x, y]) => [y / KY, x / KX]
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1])
const pathLen = (p) => p.slice(1).reduce((s, q, i) => s + dist(p[i], q), 0)
const seconds = (t) => t.split(':').reduce((s, v) => s * 60 + Number(v), 0)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

const KEEP_UPPER = new Set(['TOKİ', 'AVM', 'KYK', 'PTT', 'AFAD', 'OSB', 'TEDAŞ', 'DSİ', 'TEM', 'SGK', 'MHP', 'AKP', 'CHP', 'ASM', 'ATM', 'BİM', 'TIR', 'D', 'M', 'K', 'Y'])
const titleTr = (s) =>
  s.trim().replace(/\s+/g, ' ').split(/([\s\-–./()]+)/).map((w) => {
    const up = w.toLocaleUpperCase('tr')
    return KEEP_UPPER.has(up) ? up : up.slice(0, 1) + up.slice(1).toLocaleLowerCase('tr')
  }).join('')
// Kaynaktaki yazım hataları (noktasız I, bitişik kelime vb.)
const typo = (s) =>
  s.replace(/\bCAMI\b/g, 'CAMİ').replace(/POLİKİLİNİK/g, 'POLİKLİNİK').replace(/KIREMIT/g, 'KİREMİT')
    .replace(/\bD ?MALL?\b/g, 'D MALL').replace(/OSMANÇA/g, 'OSMANCA')
const stopName = (s) => (titleTr(typo(s).replace(/\s*DURAĞI\s*$/i, '')) || titleTr(s)).replace('Total Enerdies', 'TotalEnergies')
const headName = (s, code = '') =>
  titleTr(
    typo(s.startsWith(code) ? s.slice(code.length) : s)
      .replace(/ÇAKLATEPEAKYAZI/g, 'ÇAKLATEPE-AKYAZI').replace(/AK\.ŞEM\.OKULU/g, 'AKŞEMSETTİN OKULU').replace(/AKŞAMSETTİN/g, 'AKŞEMSETTİN').replace(/GÜM\.PINAR/g, 'GÜMÜŞPINAR').replace(/(\S)\(/g, '$1 (')
      .replace(/M\.PARK|MELENPARK|\bMELEN\b(?!\s*PARK)/g, 'MELEN PARK')
      .replace(/D\.HASTANESİ/g, 'DEVLET HASTANESİ')
      .replace(/D\.ÜNİVERSİTESİ/g, 'DÜZCE ÜNİVERSİTESİ')
      .replace(/Ç\.TAŞKÖPRÜ/g, 'ÇERKEZ TAŞKÖPRÜ')
      .replace(/K\.SANAYİ/g, 'KÜÇÜK SANAYİ')
      .replace(/PAZARYE-PAZARYERİ/g, 'PAZARYERİ')
      .replace(/NECLA PEK\. KYK/g, 'NECLA PEKOLCAY KYK'),
  ).split(/\s*-\s*/).filter(Boolean).join(' – ')

// Google "encoded polyline" biçimi, 5 ondalık
const encode = (pts) => {
  let out = '', pa = 0, po = 0
  const put = (v) => { v = v < 0 ? ~(v << 1) : v << 1; while (v >= 32) { out += String.fromCharCode((32 | (v & 31)) + 63); v >>= 5 } out += String.fromCharCode(v + 63) }
  for (const [la, lo] of pts) { const a = Math.round(la * 1e5), o = Math.round(lo * 1e5); put(a - pa); put(o - po); pa = a; po = o }
  return out
}

// ---------- güzergâh çizgisine oturtma ----------
const NEAR = 120 // m: durak çizgiye bundan uzaksa çizgi o bölümde eskimiş sayılır
const SKIP = 200 // m: bir durağı "çizgi dışı" saymanın bedeli

/** Her durağı çizgi üzerinde, sıra bozulmadan en yakın noktaya oturtur. Oturmayan durak null döner. */
export function snapStops(stops, line) {
  const cum = [0]
  for (let i = 1; i < line.length; i++) cum.push(cum[i - 1] + dist(line[i - 1], line[i]))
  const cands = stops.map((p) => {
    const c = []
    for (let i = 1; i < line.length; i++) {
      const [a, b] = [line[i - 1], line[i]]
      const dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy
      const t = L ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L)) : 0
      const q = [a[0] + t * dx, a[1] + t * dy], d = dist(p, q)
      if (d < NEAR) c.push({ d, at: cum[i - 1] + t * Math.sqrt(L) })
    }
    return c
  })
  // states: şimdiye kadarki (konum, bedel, seçimler) – konuma göre baskın olanlar tutulur
  let states = [{ at: 0, cost: 0, prev: null, pick: null }]
  for (const c of cands) {
    const next = states.map((s) => ({ at: s.at, cost: s.cost + SKIP, prev: s, pick: null }))
    for (const k of c) {
      let best = null
      for (const s of states) if (s.at <= k.at + 1 && (!best || s.cost < best.cost)) best = s
      if (best) next.push({ at: Math.max(k.at, best.at), cost: best.cost + k.d, prev: best, pick: Math.max(k.at, best.at) })
    }
    next.sort((a, b) => a.at - b.at || a.cost - b.cost)
    states = []
    let min = Infinity
    for (const s of next) if (s.cost < min) { states.push(s); min = s.cost }
  }
  let s = states.reduce((a, b) => (b.cost < a.cost ? b : a))
  const picks = [], cost = s.cost
  while (s.prev) { picks.unshift(s.pick); s = s.prev }
  return { picks, cum, cost }
}

const slice = (line, cum, from, to) => {
  const at = (m) => {
    let i = cum.findIndex((c) => c >= m)
    if (i <= 0) return line[0]
    const t = (m - cum[i - 1]) / (cum[i] - cum[i - 1] || 1)
    return [line[i - 1][0] + t * (line[i][0] - line[i - 1][0]), line[i - 1][1] + t * (line[i][1] - line[i - 1][1])]
  }
  return [at(from), ...line.filter((_, i) => cum[i] > from && cum[i] < to), at(to)]
}

// ---------- OSRM: yalnızca eskimiş bölümler için, sonuçlar önbellekte ----------
const CACHE = path.join(RAW, 'osrm-cache.json')
const cache = fs.existsSync(CACHE) ? JSON.parse(fs.readFileSync(CACHE, 'utf8')) : {}
async function roadPath(points) {
  const straight = pathLen(points)
  if (points.length < 2 || straight < 1) return points
  const key = points.map((p) => toLL(p).reverse().map((v) => v.toFixed(5)).join(',')).join(';')
  if (!(key in cache)) {
    await sleep(1100) // açık sunucunun kullanım sınırı: saniyede 1 istek
    try {
      const r = await fetch(`https://router.project-osrm.org/route/v1/driving/${key}?overview=full&geometries=geojson&continue_straight=true`)
      const j = await r.json()
      cache[key] = j.code === 'Ok' ? j.routes[0].geometry.coordinates : null
    } catch { return points }
    fs.writeFileSync(CACHE, JSON.stringify(cache))
  }
  const road = cache[key]?.map(([lo, la]) => toXY([la, lo]))
  return road && pathLen(road) < straight * 2.5 ? road : points
}

// ---------- ana akış ----------
async function main() {
  // Kaynakta Melen Park ucuna bağlanmış ama koordinatı 5 km ötede olan duraklar (1 dakikada 5 km)
  const SUSPECT = new Set(['10001', '10002', '10003', '10004'])
  const report = { dropped: [], placeholders: [], rerouted: 0, evened: 0 }
  const gStops = new Map(readCsv('stops.txt').map((s) => [s.stop_id, { name: stopName(s.stop_name), ll: [Number(s.stop_lat), Number(s.stop_lon)] }]))
  const gRoutes = readCsv('routes.txt')
  const trips = new Map(readCsv('trips.txt').map((t) => [t.trip_id, t]))
  const shapes = {}
  for (const p of readCsv('shapes.txt')) (shapes[p.shape_id] ??= []).push([Number(p.shape_pt_sequence), toXY([Number(p.shape_pt_lat), Number(p.shape_pt_lon)])])
  for (const k in shapes) shapes[k] = shapes[k].sort((a, b) => a[0] - b[0]).map((p) => p[1])

  const tripStops = new Map()
  for (const x of readCsv('stop_times.txt')) {
    if (!tripStops.has(x.trip_id)) tripStops.set(x.trip_id, [])
    tripStops.get(x.trip_id).push([Number(x.stop_sequence), x.stop_id, seconds(x.departure_time)])
  }
  const dirs = new Map()
  for (const [id, list] of tripStops) {
    const t = trips.get(id)
    list.sort((a, b) => a[0] - b[0])
    const key = `${t.route_id}|${t.direction_id}`
    const sig = list.map((x) => `${x[1]}:${x[2] - list[0][2]}`).join()
    if (!dirs.has(key)) dirs.set(key, { sig, head: t.trip_headsign, shape: t.shape_id, ids: list.map((x) => x[1]), off: list.map((x) => x[2] - list[0][2]), dep: [new Set(), new Set(), new Set()] })
    const d = dirs.get(key)
    if (d.sig !== sig) throw new Error(`${key}: aynı yönde birden çok durak dizilimi var, biçim bunu desteklemiyor`)
    d.dep[Number(t.service_id.split('_')[1])].add(Math.round(list[0][2] / 60))
  }

  const stopIndex = new Map(), stops = []
  const useStop = (id) => {
    if (!stopIndex.has(id)) { const s = gStops.get(id); stopIndex.set(id, stops.length); stops.push([id, s.name, +s.ll[0].toFixed(6), +s.ll[1].toFixed(6)]) }
    return stopIndex.get(id)
  }

  const lines = [], inactive = []
  const byCode = (a, b) => a.route_short_name.localeCompare(b.route_short_name, 'tr', { numeric: true })
  for (const r of gRoutes.sort(byCode)) {
    const code = r.route_short_name
    if (['99', 'C1'].includes(code)) continue // sistemdeki deneme kayıtları
    const out = []
    for (const dir of ['0', '1']) {
      const d = dirs.get(`${r.route_id}|${dir}`)
      if (!d || d.ids.length < 5) continue
      let pts = d.ids.map((id) => toXY(gStops.get(id).ll)), ids = d.ids, off = d.off
      const uniform = new Set(off.slice(1).map((v, i) => v - off[i])).size === 1

      // 1) Koordinatı bariz hatalı durakları diziden çıkar
      const keep = ids.map((_, i) => {
        const a = pts[i - 1], b = pts[i + 1]
        const detour = a && b ? dist(a, pts[i]) + dist(pts[i], b) - dist(a, b) : 0
        if (detour > 3000) report.dropped.push(`${code}/${dir}: ${ids[i]} ${gStops.get(ids[i]).name} (+${Math.round(detour)} m sapma)`)
        return detour <= 3000 && !SUSPECT.has(ids[i])
      })
      ids = ids.filter((_, i) => keep[i]); pts = pts.filter((_, i) => keep[i]); off = off.filter((_, i) => keep[i]); off = off.map((v) => v - off[0])

      // 2) Durakları çizgiye oturt, çizginin eskidiği bölümü yol ağından tamamla
      //    (kaynakta bazı çizgiler ters yönde kayıtlı; hangisi oturuyorsa o)
      const raw = shapes[d.shape] ?? pts
      const [{ picks, cum, line }] = [raw, [...raw].reverse()].map((l) => ({ line: l, ...snapStops(pts, l) })).sort((a, b) => a.cost - b.cost)
      const geo = [], along = []
      const push = (seg) => { for (const p of seg) if (!geo.length || dist(geo.at(-1), p) > 0.5) geo.push(p) }
      let total = 0
      const mark = (n) => { total = pathLen(geo); while (along.length < n) along.push(total) }
      for (let i = 0; i < ids.length; ) {
        if (i === 0) { push([picks[0] == null ? pts[0] : slice(line, cum, picks[0], picks[0])[0]]); mark(1); i = 1; continue }
        if (picks[i - 1] != null && picks[i] != null) { push(slice(line, cum, picks[i - 1], picks[i])); mark(i + 1); i++; continue }
        const here = picks[i] == null ? pts[i] : slice(line, cum, picks[i], picks[i])[0]
        push(await roadPath([geo.at(-1), here])); mark(i + 1); report.rerouted++; i++
      }

      // 3) Kaynakta her durak arası sabit 1 dk ise toplam süreyi koruyup mesafeye göre dağıt
      if (uniform && total > 0) {
        report.evened++
        const T = off.at(-1), w = along.map((m, i) => m + i * 60), W = w.at(-1)
        off = w.map((v) => Math.round((v / W) * T))
      }

      // 4) Günün tek seferi gece yarısıysa bu gerçek sefer değil yer tutucudur
      const dep = d.dep.map((set, day) => {
        const list = [...set].sort((a, b) => a - b)
        if (list.length === 1 && list[0] >= 1440) { report.placeholders.push(`${code}/${dir} gün${day}`); return [] }
        return list
      })
      out.push({ head: headName(d.head, code), stops: ids.map(useStop), off, at: along.map(Math.round), geo: encode(geo.map(toLL)), dep })
    }
    if (out.length) lines.push({ id: r.route_id, code, name: headName(r.route_long_name), dirs: out })
    else inactive.push({ code, name: headName(r.route_long_name) })
  }

  fs.mkdirSync(OUT, { recursive: true })
  const network = { snapshot: '2026-11-01', validUntil: '2026-12-31', stops, lines, inactive }
  fs.writeFileSync(path.join(OUT, 'network.json'), JSON.stringify(network))
  const places = buildPlaces(stops)
  fs.writeFileSync(path.join(OUT, 'places.json'), JSON.stringify(places))

  console.log(`${lines.length} hat, ${stops.length} durak, ${places.length} yer`)
  console.log('Yol ağından tamamlanan bölüm:', report.rerouted, '| süresi mesafeye göre dağıtılan yön:', report.evened)
  console.log('Hatalı konum nedeniyle çıkarılan:', report.dropped)
  console.log('Yer tutucu saat:', report.placeholders.join(', '))
  console.log('Seferi olmayan:', inactive.map((l) => l.code).join(', '))
}

function buildPlaces(stops) {
  const els = JSON.parse(fs.readFileSync(path.join(RAW, 'osm-poi.json'), 'utf8')).elements
  const kindOf = (t) => {
    if (t.highway) return 'sokak'
    if (t.place) return 'mahalle'
    const a = t.amenity
    if (a === 'hospital' || a === 'clinic') return 'saglik'
    if (a === 'pharmacy') return 'eczane'
    if (a === 'school') return 'okul'
    if (a === 'university' || a === 'college' || t.building === 'dormitory') return 'universite'
    if (a === 'place_of_worship') return 'cami'
    if (a === 'bus_station') return 'otogar'
    if (['police', 'townhall', 'courthouse', 'fire_station', 'post_office'].includes(a) || t.office) return 'kurum'
    if (t.shop === 'mall') return 'avm'
    if (t.shop === 'supermarket' || t.shop || a === 'marketplace') return 'market'
    if (t.leisure) return 'park'
    if (['library', 'theatre', 'cinema', 'community_centre'].includes(a) || t.tourism === 'museum' || t.historic) return 'kultur'
    return 'yer'
  }
  const pos = (e) => [e.lat ?? e.center?.lat, e.lon ?? e.center?.lon]
  const hoods = els.filter((e) => ['suburb', 'quarter', 'neighbourhood', 'village'].includes(e.tags.place)).map((e) => ({ name: e.tags.name, xy: toXY(pos(e)) }))
  const near = (xy) => { const h = hoods.map((h) => [dist(h.xy, xy), h.name]).sort((a, b) => a[0] - b[0])[0]; return h && h[0] < 1800 ? h[1] : '' }
  const served = stops.map((s) => toXY([s[2], s[3]]))
  const groups = new Map()
  for (const e of els) {
    const ll = pos(e), name = e.tags.name.trim()
    if (ll[0] == null || name.length < 3 || /^[.\d\s]*(Sokak|Cadde)?$/.test(name) && !e.tags.highway || ['Park', 'mahalle', 'Kütüphane', 'Tenis', 'Düzce'].includes(name) || name.startsWith('.')) continue
    const xy = toXY(ll), kind = kindOf(e.tags)
    if (Math.min(...served.map((s) => dist(s, xy))) > 1500) continue // otobüsün ulaşmadığı yer
    const hood = kind === 'mahalle' ? '' : near(xy)
    const key = `${kind}|${name.toLocaleLowerCase('tr')}|${hood}`
    if (!groups.has(key)) groups.set(key, { name, kind, hood, pts: [] })
    groups.get(key).pts.push(xy)
  }
  return [...groups.values()].map((g) => {
    const c = [0, 1].map((k) => g.pts.reduce((s, p) => s + p[k], 0) / g.pts.length)
    const p = g.pts.reduce((a, b) => (dist(b, c) < dist(a, c) ? b : a))
    return [g.name, g.kind, g.hood, ...toLL(p).map((v) => +v.toFixed(5))]
  })
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main()
