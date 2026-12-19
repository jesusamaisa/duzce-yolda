export type LL = [lat: number, lon: number]

// Düzce için düzlem yaklaşımı yeterli (şehir ölçeğinde hata < %0,1)
const KX = Math.cos((40.84 * Math.PI) / 180) * 111320
const KY = 110950
export const metres = (a: LL, b: LL) => Math.hypot((a[0] - b[0]) * KY, (a[1] - b[1]) * KX)

export const WALK_PER_MIN = 75 // m/dk
export const DETOUR = 1.3 // kuş uçuşu → sokaktan yürüme payı
export const walkMin = (m: number) => Math.max(1, Math.ceil(m / WALK_PER_MIN))

export function decode(s: string): LL[] {
  const out: LL[] = []
  let i = 0, la = 0, lo = 0
  const read = () => {
    let shift = 0, v = 0, b
    do { b = s.charCodeAt(i++) - 63; v |= (b & 31) << shift; shift += 5 } while (b >= 32)
    return v & 1 ? ~(v >> 1) : v >> 1
  }
  while (i < s.length) { la += read(); lo += read(); out.push([la / 1e5, lo / 1e5]) }
  return out
}

export interface Path { pts: LL[]; cum: number[] }
export function measure(pts: LL[]): Path {
  const cum = [0]
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + metres(pts[i - 1], pts[i]))
  return { pts, cum }
}
export function pointAt({ pts, cum }: Path, m: number): LL {
  if (m <= 0) return pts[0]
  const i = cum.findIndex((c) => c >= m)
  if (i < 0) return pts[pts.length - 1]
  const t = i ? (m - cum[i - 1]) / (cum[i] - cum[i - 1] || 1) : 0
  const a = pts[Math.max(0, i - 1)], b = pts[i]
  return [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])]
}
/** Yol üzerindeki gidiş yönü: kuzey 0, saat yönünde derece */
export function headingAt(p: Path, m: number) {
  const end = p.cum[p.cum.length - 1], a = pointAt(p, Math.max(0, Math.min(m, end - 12) - 6)), b = pointAt(p, Math.min(end, Math.max(m, 0) + 12))
  return (Math.atan2((b[1] - a[1]) * KX, (b[0] - a[0]) * KY) * 180) / Math.PI
}
export const slicePath = (p: Path, from: number, to: number): LL[] => [
  pointAt(p, from), ...p.pts.filter((_, i) => p.cum[i] > from && p.cum[i] < to), pointAt(p, to),
]
export const fmtDist = (m: number) => (m < 1000 ? `${Math.round(m / 10) * 10} m` : `${(m / 1000).toLocaleString('tr', { maximumFractionDigits: 1 })} km`)
