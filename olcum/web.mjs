// Web sürümünü gerçek Chrome'da ölçer.
// Hazırlık: npm run build && npm i --no-save puppeteer-core lighthouse     Çalıştır: node olcum/web.mjs
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { brotliCompressSync, gzipSync } from 'node:zlib'
import lighthouse, { desktopConfig } from 'lighthouse'
import puppeteer from 'puppeteer-core'
import { bekle, ozet, yaz } from './ortak.mjs'
import { sun } from './sunucu.mjs'

const CHROME = process.env.CHROME ?? ['C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(existsSync)
const URL = 'http://127.0.0.1:5199/', TEKRAR = Number(process.env.TEKRAR ?? 10)
const sunucu = await sun()
const tarayici = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--enable-gpu', '--use-angle=default', '--no-first-run'], defaultViewport: null })

// Paket boyutları
const boyut = {}
const gez = (d) => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? gez(join(d, f)) : [join(d, f)]))
for (const f of gez('dist')) { const b = readFileSync(f); boyut[f.replace(/\\/g, '/').replace('dist/', '').replace(/-[\w-]{8}(?=\.)/, '')] = { ham: b.length, gzip: gzipSync(b).length, brotli: brotliCompressSync(b).length } }

const PROFIL = {
  bilgisayar: { vp: { width: 1366, height: 768 }, cpu: 1 },
  telefon_4G: { vp: { width: 412, height: 915, deviceScaleFactor: 2.625, isMobile: true, hasTouch: true }, cpu: 4, ag: { latency: 60, downloadThroughput: 9e6 / 8, uploadThroughput: 3e6 / 8 } },
  telefon_yavas4G: { vp: { width: 412, height: 915, deviceScaleFactor: 2.625, isMobile: true, hasTouch: true }, cpu: 4, ag: { latency: 150, downloadThroughput: 1.6e6 / 8, uploadThroughput: 0.75e6 / 8 } },
}
// Sayfa içine kurulan gözlemci: menü ve ilk otobüs ne zaman ekrana geldi, uzun görevler
const GOZLE = () => {
  const o = (window.__o = { uzun: 0 })
  new PerformanceObserver((l) => { for (const e of l.getEntries()) o.uzun += Math.max(0, e.duration - 50) }).observe({ type: 'longtask', buffered: true })
  new PerformanceObserver((l) => { o.lcp = l.getEntries().at(-1).startTime }).observe({ type: 'largest-contentful-paint', buffered: true })
  const b = () => { if (!o.arayuz && document.querySelector('.nav')) o.arayuz = performance.now(); if (!o.otobus && document.querySelector('.mk-bus')) o.otobus = performance.now(); if (!o.otobus) requestAnimationFrame(b) }
  requestAnimationFrame(b)
}
async function sayfa(ctx, p) {
  const s = await ctx.newPage()
  await s.setViewport(p.vp); await s.evaluateOnNewDocument(GOZLE)
  const c = await s.createCDPSession(); await c.send('Network.enable'); await c.send('Emulation.setCPUThrottlingRate', { rate: p.cpu })
  if (p.ag) await c.send('Network.emulateNetworkConditions', { offline: false, ...p.ag })
  return { s, c }
}
async function ac(s, c, p, ilk) {
  // İlk açılışta istekler servis çalışanını atlar ki sayfanın ve harita işçisinin ağ trafiği eksiksiz sayılsın ve yavaşlatılsın
  await c.send('Network.setBypassServiceWorker', { bypass: ilk })
  const k = { uygulama: 0, harita: 0 }
  const say = (o) => { const kim = new Map(); o.on('Network.requestWillBeSent', (e) => kim.set(e.requestId, e.request.url)); o.on('Network.loadingFinished', (e) => { const u = kim.get(e.requestId); if (u?.startsWith('http')) k[u.startsWith(URL) ? 'uygulama' : 'harita'] += e.encodedDataLength }) }
  const isci = (w) => { say(w.client); w.client.send('Network.enable').catch(() => {}); if (ilk && p.ag) w.client.send('Network.emulateNetworkConditions', { offline: false, ...p.ag }).catch(() => {}) }
  if (ilk) { say(c); s.on('workercreated', isci) }
  await s.goto(URL, { waitUntil: 'load' }); await s.waitForFunction(() => window.__o.otobus, { timeout: 60000 }); await bekle(p.ag ? 4000 : 2000); s.off('workercreated', isci)
  const o = await s.evaluate(() => ({ ...window.__o, fcp: performance.getEntriesByName('first-contentful-paint')[0]?.startTime, bellek: performance.memory.usedJSHeapSize / 2 ** 20 }))
  return { ...o, ...k }
}
const topla = (l) => Object.fromEntries(['fcp', 'lcp', 'arayuz', 'otobus', 'uzun'].map((k) => [k, ozet(l.map((x) => x[k] ?? 0), 0)]).concat([['bellekMB', ozet(l.map((x) => x.bellek), 1)]]))

// İlk açılışta inen veri. Servis çalışanı kapalı: yoksa dosyaları sayfadan önce indirip sayımı bozuyor
const veri = {}
for (const ad of ['bilgisayar', 'telefon_4G']) {
  const ctx = await tarayici.createBrowserContext(), { s, c } = await sayfa(ctx, PROFIL[ad])
  await s.evaluateOnNewDocument(() => { ServiceWorkerContainer.prototype.register = () => new Promise(() => {}) })
  const { uygulama, harita } = await ac(s, c, PROFIL[ad], true)
  veri[ad] = { uygulamaKB: Math.round(uygulama / 1024), haritaKB: Math.round(harita / 1024) }; await ctx.close()
}
console.log(veri)

const acilis = {}, gecis = {}, akicilik = {}
for (const [ad, p] of Object.entries(PROFIL)) {
  const ilk = [], sonra = []
  for (let i = 0; i < TEKRAR; i++) {
    const ctx = await tarayici.createBrowserContext() // boş önbellek
    const { s, c } = await sayfa(ctx, p)
    ilk.push(await ac(s, c, p, true)); await s.evaluate(() => navigator.serviceWorker.ready.then(() => 1)); await bekle(ad === 'telefon_yavas4G' ? 4000 : 1500)
    sonra.push(await ac(s, c, p, false)); await ctx.close()
  }
  acilis[ad] = { ilk: topla(ilk), tekrar: topla(sonra) }
  console.log(ad); console.table({ ...Object.fromEntries(Object.entries(acilis[ad].ilk).map(([k, v]) => ['ilk ' + k, v])), ...Object.fromEntries(Object.entries(acilis[ad].tekrar).map(([k, v]) => ['tekrar ' + k, v])) })
  if (ad === 'telefon_yavas4G') continue

  const ctx = await tarayici.createBrowserContext(), { s, c } = await sayfa(ctx, p)
  await ac(s, c, p, false)
  const SAYFA = { 'Ana sayfa': '/', Duraklar: '/duraklar', 'Durak 10591': '/durak/10591', Hatlar: '/hatlar', 'Hat 7': '/hat/7/0', 'Yol tarifi sonucu': '/nasil?from=40.83892,31.16290,Belediye&to=40.90509,31.17945,Universite', Favoriler: '/favoriler', Kentkart: '/kart', 'Dolum noktaları': '/dolum', Menü: '/menu' }
  gecis[ad] = {}
  for (const k of Object.keys(SAYFA)) gecis[ad][k] = []
  for (let i = 0; i < 20; i++) for (const [k, h] of Object.entries(SAYFA)) {
    gecis[ad][k].push(await s.evaluate(async (h) => { const t = performance.now(), w = new Promise((r) => addEventListener('hashchange', r, { once: true })); if (location.hash === '#' + h) return null; location.hash = h; await w; await new Promise((r) => requestAnimationFrame(() => { const c = new MessageChannel(); c.port1.onmessage = r; c.port2.postMessage(0) })); return performance.now() - t }, h))
    await bekle(150)
  }
  for (const k of Object.keys(SAYFA)) gecis[ad][k] = ozet(gecis[ad][k].filter((x) => x !== null))
  console.table(gecis[ad])
  akicilik[ad] = {}
  for (const [k, h] of [['Ana sayfa, bütün otobüsler', '/'], ['Hat 7', '/hat/7/0']]) {
    await s.evaluate((h) => { location.hash = h }, h); await bekle(3000)
    akicilik[ad][k] = await s.evaluate(async () => { const d = []; let a = performance.now(); const t = a; while (performance.now() - t < 5000) { await new Promise(requestAnimationFrame); const b = performance.now(); d.push(b - a); a = b } d.sort((x, y) => x - y); return { otobus: document.querySelectorAll('.mk-bus').length, kareSaniye: Math.round(d.length / 5), p95KareMs: +d[Math.floor(d.length * 0.95)].toFixed(1), enUzunKareMs: +d.at(-1).toFixed(1) } })
  }
  akicilik[ad].ekranKarti = await s.evaluate(() => { const g = document.createElement('canvas').getContext('webgl'), x = g?.getExtension('WEBGL_debug_renderer_info'); return x ? g.getParameter(x.UNMASKED_RENDERER_WEBGL) : 'yok' })
  console.log(akicilik[ad]); await ctx.close()
}
const surum = await tarayici.version()

// Lighthouse: 3 koşunun ortancası (performans puanına göre)
const lh = {}, port = Number(new globalThis.URL(tarayici.wsEndpoint()).port)
for (const [ad, cfg] of [['telefon', undefined], ['bilgisayar', desktopConfig]]) {
  const r = []
  for (let i = 0; i < 3; i++) { const { lhr } = await lighthouse(URL, { port, logLevel: 'error', output: 'json' }, cfg); r.push({ puan: Object.fromEntries(Object.entries(lhr.categories).map(([k, v]) => [k, Math.round(v.score * 100)])), ...Object.fromEntries(['first-contentful-paint', 'largest-contentful-paint', 'total-blocking-time', 'cumulative-layout-shift', 'speed-index'].map((k) => [k, +lhr.audits[k].numericValue.toFixed(3)])), kalanlar: Object.values(lhr.audits).filter((a) => a.score !== null && a.score < 0.9 && ['binary', 'numeric'].includes(a.scoreDisplayMode)).map((a) => a.id), lighthouse: lhr.lighthouseVersion }) }
  lh[ad] = r.sort((a, b) => a.puan.performance - b.puan.performance)[1]; console.log(ad, lh[ad])
}
await tarayici.close(); sunucu.close()
yaz('web', { tarayici: surum, tekrar: TEKRAR, birim: 'ms', profiller: PROFIL, boyut, ilkAcilistaInenVeri: veri, acilis, gecis, akicilik, lighthouse: lh })
