import { mkdirSync, writeFileSync } from 'node:fs'
import { cpus, release, totalmem } from 'node:os'

const at = (s, q) => s[Math.min(s.length - 1, Math.floor(s.length * q))]
/** Milisaniye listesi → ortalama, ortanca, p95, en düşük, en yüksek */
export function ozet(list, hane = 1) {
  const s = [...list].sort((a, b) => a - b), y = (x) => +x.toFixed(hane)
  return { n: s.length, ort: y(s.reduce((a, b) => a + b, 0) / s.length), ortanca: y(at(s, 0.5)), p95: y(at(s, 0.95)), min: y(s[0]), max: y(s.at(-1)) }
}
export const bekle = (ms) => new Promise((r) => setTimeout(r, ms))
export const makine = { islemci: cpus()[0].model.trim(), cekirdek: cpus().length, bellekGB: Math.round(totalmem() / 2 ** 30), isletimSistemi: `${process.platform} ${release()}`, node: process.version }
export function yaz(ad, veri) {
  mkdirSync('olcum/sonuclar', { recursive: true })
  writeFileSync(`olcum/sonuclar/${ad}.json`, JSON.stringify({ tarih: new Date().toISOString(), makine, ...veri }, null, 2) + '\n')
  console.log(`olcum/sonuclar/${ad}.json yazıldı`)
}
