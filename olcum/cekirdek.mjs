// Hesaplama süreleri: veri kurma, yol tarifi, arama, araç konumu.  Çalıştır: npm run olcum
import { readFileSync } from 'node:fs'
import { createServer } from 'vite'
import { makine, ozet, yaz } from './ortak.mjs'

const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' })
const [N, S, R, L, T] = await Promise.all(['network', 'search', 'router', 'live', 'time'].map((m) => vite.ssrLoadModule(`/src/lib/${m}.ts`)))
const ham = readFileSync('public/data/network.json', 'utf8'), yerler = readFileSync('public/data/places.json', 'utf8')
const olc = (n, f) => { const a = []; for (let i = 0; i < n; i++) { const t = performance.now(); f(i); a.push(performance.now() - t) } return ozet(a, 3) }

let net, bul, tohum = 7, bulunan = 0, bos = 0, aktarma = [0, 0, 0]
const sonuc = {}
sonuc.agKurma = olc(30, () => { net = N.buildNetwork(JSON.parse(ham)) })
sonuc.aramaDizini = olc(30, () => { bul = S.makeIndex(net, JSON.parse(yerler).map(([name, kind, hood, lat, lon]) => ({ name, kind, hood, ll: [lat, lon] }))) })
const rastgele = () => net.stops[(tohum = (tohum * 48271) % 2147483647) % net.stops.length] // sabit tohum: her koşuda aynı çiftler
const simdi = T.atDate('2026-12-18', 600)
for (let i = 0; i < 100; i++) R.plan(net, rastgele().ll, rastgele().ll, simdi) // ısınma
sonuc.yolTarifi = olc(2000, () => { const r = R.plan(net, rastgele().ll, rastgele().ll, simdi); if (r.length) { bulunan++; aktarma[Math.min(2, r[0].transfers)]++ } else bos++ })
const sorgu = ['dev', 'devlet hast', '10577', 'üniv', '7', 'otogar', 'kon', 'valilik', 'çay', 'konuralp müzesi']
sonuc.arama = olc(2000, (i) => bul(sorgu[i % sorgu.length], ['line', 'stop', 'place'], 30))
sonuc.durakVarislari = olc(5000, () => L.arrivalsAt(net, rastgele(), simdi))
sonuc.tumOtobuslerinYeri = olc(2000, () => net.trips.forEach((t) => L.vehiclesOn(net, t, simdi)))
await vite.close()

const saatler = {}
for (const h of [6, 8, 10, 12, 14, 16, 18, 20, 22]) saatler[`${h}:00`] = net.trips.reduce((a, t) => a + L.vehiclesOn(net, t, T.atDate('2026-12-18', h * 60)).length, 0)
const veri = { hat: net.lines.length, yon: net.trips.length, durak: net.stops.length, yer: JSON.parse(yerler).length, haftaIciSefer: net.trips.reduce((a, t) => a + t.dep[0].length, 0), cumartesiSefer: net.trips.reduce((a, t) => a + t.dep[1].length, 0), pazarSefer: net.trips.reduce((a, t) => a + t.dep[2].length, 0), tarifeSonu: net.validUntil, haftaIciYoldakiOtobus: saatler }
console.log(makine); console.table(sonuc); console.log(veri, { bulunan, bos, aktarma })
yaz('cekirdek', { birim: 'ms', sonuc, yolTarifiSonucu: { bulunan, bulunamayan: bos, aktarmasiz: aktarma[0], birAktarma: aktarma[1], ikiAktarma: aktarma[2] }, veri })
