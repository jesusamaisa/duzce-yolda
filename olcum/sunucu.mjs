// dist/ klasörünü gerçek bir barındırıcı gibi (gzip, önbellek başlıkları) sunar; vite preview sıkıştırma yapmaz
import { createReadStream, existsSync, readFileSync, statSync } from 'node:fs'
import { createServer } from 'node:http'
import { extname, join, normalize } from 'node:path'
import { gzipSync } from 'node:zlib'

const TUR = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' }
export function sun(kok = 'dist', port = 5199) {
  const gz = new Map()
  const s = createServer((q, r) => {
    const yol = normalize(decodeURIComponent(new URL(q.url, 'http://x').pathname)).replace(/^([/\\])+/, '')
    const f = join(kok, yol || 'index.html')
    if (f.includes('..') || !existsSync(f) || !statSync(f).isFile()) { r.writeHead(404); return r.end() }
    const ext = extname(f), h = { 'content-type': TUR[ext] ?? 'application/octet-stream', 'cache-control': f.includes('assets') ? 'public, max-age=31536000, immutable' : 'no-cache' }
    if (['.png', '.woff2'].includes(ext)) { r.writeHead(200, h); return createReadStream(f).pipe(r) }
    if (!gz.has(f)) gz.set(f, gzipSync(readFileSync(f)))
    r.writeHead(200, { ...h, 'content-encoding': 'gzip', 'content-length': gz.get(f).length }); r.end(gz.get(f))
  })
  return new Promise((ok) => s.listen(port, '127.0.0.1', () => ok(s)))
}
