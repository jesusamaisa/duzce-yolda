// Android uygulamasını bağlı cihazda/emülatörde ölçer.
// node olcum/android.mjs <yayin.apk> <hata-ayiklamaya-acik.apk>
// İkinci APK aynı derlemedir; yalnızca capacitor.config.json içinde android.webContentsDebuggingEnabled=true (sayfa içi süreler için).
import { execFileSync } from 'node:child_process'
import { statSync } from 'node:fs'
import { bekle, ozet, yaz } from './ortak.mjs'

const [YAYIN, ACIK] = process.argv.slice(2), PKG = 'com.duzceyolda.app'
const ADB = process.env.ADB ?? 'adb', SERI = process.env.ANDROID_SERIAL ? ['-s', process.env.ANDROID_SERIAL] : []
const adb = (...a) => execFileSync(ADB, [...SERI, ...a], { encoding: 'utf8', maxBuffer: 5e7 }).trim(), sh = (c) => adb('shell', c)
const baslat = () => { const t = sh(`am start -W -n ${PKG}/.MainActivity`); return { ms: +(t.match(/TotalTime: (\d+)/)?.[1] ?? NaN), tur: t.match(/LaunchState: (\w+)/)?.[1] } }
const prop = (p) => sh(`getprop ${p}`)
const cihaz = { model: prop('ro.product.model'), android: prop('ro.build.version.release'), api: +prop('ro.build.version.sdk'), abi: prop('ro.product.cpu.abi'), emulator: prop('ro.kernel.qemu') === '1' || /sdk|emulator/.test(prop('ro.product.name')), ekran: sh('wm size').split(': ')[1], webview: sh('dumpsys webviewupdate').match(/Current WebView package.*?, ([\d.]+)\)/)?.[1] }
console.log(cihaz)

adb('install', '-r', YAYIN); sh(`pm clear ${PKG}`)
for (const i of ['ACCESS_FINE_LOCATION', 'ACCESS_COARSE_LOCATION']) sh(`pm grant ${PKG} android.permission.${i}`) // izin penceresi ölçümün üstüne açılmasın
const boyut = { apkKB: Math.round(statSync(YAYIN).size / 1024) }
baslat(); await bekle(12000) // ilk çalıştırma: harita önbelleği dolsun
const soguk = [], ilik = []
for (let i = 0; i < 15; i++) { sh(`am force-stop ${PKG}`); await bekle(1500); const r = baslat(); if (r.tur === 'COLD' && r.ms) soguk.push(r.ms); await bekle(3500) }
for (let i = 0; i < 15; i++) { sh('input keyevent 3'); await bekle(2500); { const { ms } = baslat(); if (ms) ilik.push(ms) } await bekle(1200) }
console.log('soğuk', ozet(soguk, 0), 'arka plandan dönüş', ozet(ilik, 0))
const du = sh(`dumpsys package ${PKG}`)
const surum = { versionName: du.match(/versionName=(\S+)/)[1], versionCode: +du.match(/versionCode=(\d+)/)[1], minSdk: +du.match(/minSdk=(\d+)/)[1], targetSdk: +du.match(/targetSdk=(\d+)/)[1] }

// Bellek ve işlemci: ana sayfada, bütün otobüsler hareket ederken (yayın paketi)
sh(`am force-stop ${PKG}`); baslat(); await bekle(10000)
const pid = sh(`pidof ${PKG}`), tik = () => { const f = sh(`cat /proc/${pid}/stat`).split(') ')[1].split(' '); return +f[11] + +f[12] }
const pss = (p) => +(sh(`dumpsys meminfo ${p}`).match(/TOTAL PSS:\s+(\d+)/)?.[1] ?? 0) / 1024
const cizici = sh('ps -A -o PID,NAME').split('\n').filter((l) => l.includes('sandboxed_process') && l.includes('webview')).map((l) => l.trim().split(/\s+/)[0])
const bellek = { uygulamaMB: Math.round(pss(pid)), sayfaSureciMB: Math.round(cizici.reduce((a, p) => a + pss(p), 0)) }
const t0 = tik(), z0 = Date.now(); await bekle(10000)
const islemci = { uygulamaSureciYuzde: +((tik() - t0) / ((Date.now() - z0) / 1000)).toFixed(1), not: 'tek çekirdeğin yüzdesi' }
console.log(surum, bellek, islemci)

// Sayfa içi süreler
adb('install', '-r', ACIK); sh(`am force-stop ${PKG}`); baslat(); await bekle(6000)
adb('forward', 'tcp:9333', `localabstract:webview_devtools_remote_${sh(`pidof ${PKG}`)}`)
const hedef = (await (await fetch('http://localhost:9333/json')).json()).find((x) => x.type === 'page' && x.url.startsWith('https://localhost'))
const ws = new WebSocket(hedef.webSocketDebuggerUrl); await new Promise((r) => { ws.onopen = r })
let id = 0; const bekleyen = new Map(); ws.onmessage = (m) => { const d = JSON.parse(m.data); bekleyen.get(d.id)?.(d); bekleyen.delete(d.id) }
const gonder = (method, params = {}) => new Promise((r) => { bekleyen.set(++id, r); ws.send(JSON.stringify({ id, method, params })) })
const ev = async (f, ...a) => { const r = await gonder('Runtime.evaluate', { expression: `(${f})(...${JSON.stringify(a)})`, awaitPromise: true, returnByValue: true }); if (r.result?.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails).slice(0, 400)); return r.result?.result?.value }
await gonder('Page.enable')
await gonder('Page.addScriptToEvaluateOnNewDocument', { source: `(() => { const o = (window.__o = {}); const b = () => { if (!o.arayuz && document.querySelector('.nav')) o.arayuz = performance.now(); if (!o.otobus && document.querySelector('.mk-bus')) o.otobus = performance.now(); if (!o.otobus) requestAnimationFrame(b) }; requestAnimationFrame(b) })()` })
await ev(() => { location.hash = '#/' })
const yukleme = []
for (let i = 0; i < 15; i++) { await gonder('Page.reload'); await bekle(5000); yukleme.push(await ev(() => ({ ...window.__o, fcp: performance.getEntriesByName('first-contentful-paint')[0]?.startTime }))) }
const sayfa = Object.fromEntries(['fcp', 'arayuz', 'otobus'].map((k) => [k, ozet(yukleme.map((x) => x[k]).filter(Boolean), 0)]))
console.table(sayfa)
const SAYFA = { 'Ana sayfa': '/', Duraklar: '/duraklar', 'Durak 10591': '/durak/10591', Hatlar: '/hatlar', 'Hat 7': '/hat/7/0', 'Yol tarifi sonucu': '/nasil?from=40.83892,31.16290,Belediye&to=40.90509,31.17945,Universite', Favoriler: '/favoriler', Kentkart: '/kart', 'Dolum noktaları': '/dolum', Menü: '/menu' }
const gecis = Object.fromEntries(Object.keys(SAYFA).map((k) => [k, []]))
await ev(() => { location.hash = '#/menu' }); await bekle(500)
for (let i = 0; i < 20; i++) for (const [k, h] of Object.entries(SAYFA)) { gecis[k].push(await ev(async (h) => { const t = performance.now(), w = new Promise((r) => addEventListener('hashchange', r, { once: true })); location.hash = h; await w; await new Promise((r) => requestAnimationFrame(() => { const c = new MessageChannel(); c.port1.onmessage = r; c.port2.postMessage(0) })); return performance.now() - t }, h)); await bekle(200) }
for (const k in gecis) gecis[k] = ozet(gecis[k])
console.table(gecis)
const akicilik = {}
for (let i = 0; i < 5; i++) for (const [k, h] of [['Ana sayfa, bütün otobüsler', '/'], ['Hat 7', '/hat/7/0']]) {
  await ev((h) => { location.hash = h }, h); await bekle(4000)
  ;(akicilik[k] ??= []).push(await ev(async () => { const d = []; let a = performance.now(); const t = a; while (performance.now() - t < 5000) { await new Promise(requestAnimationFrame); const b = performance.now(); d.push(b - a); a = b } d.sort((x, y) => x - y); return { otobus: document.querySelectorAll('.mk-bus').length, kareSaniye: Math.round(d.length / 5), p95KareMs: +d[Math.floor(d.length * 0.95)].toFixed(1), enUzunKareMs: +d.at(-1).toFixed(1) } }))
}
for (const k in akicilik) akicilik[k] = { kosu: 5, ...akicilik[k].sort((a, b) => a.kareSaniye - b.kareSaniye)[2] } // ortanca koşu
console.log(akicilik)
// Bellek sızıntısı: 300 sayfa geçişi öncesi ve sonrası, çöp toplandıktan sonra
const sizinti = {}
const bak = async (n) => { await ev(() => { location.hash = '#/' }); await bekle(2500); for (let i = 0; i < 3; i++) await gonder('HeapProfiler.collectGarbage'); sizinti[`${n} geçiş`] = { jsMB: +(await ev(() => performance.memory.usedJSHeapSize / 2 ** 20)).toFixed(1), domDugumu: (await gonder('Memory.getDOMCounters')).result.nodes } }
await bak(0)
for (let i = 0; i < 30; i++) for (const h of Object.values(SAYFA)) { await ev((h) => { location.hash = h }, h); await bekle(250) }
await bak(300); console.log(sizinti)
ws.close(); adb('install', '-r', YAYIN)
yaz('android', { cihaz, surum, boyut, birim: 'ms', acilis: { soguk: ozet(soguk, 0), arkaPlandanDonus: ozet(ilik, 0) }, sayfa, gecis, akicilik, sizinti, bellek, islemci })
