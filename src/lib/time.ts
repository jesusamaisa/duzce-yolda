// Bütün saatler Türkiye saatidir; kullanıcının cihazı başka dilimde olsa bile.
export interface Now { date: string; dow: number; min: number } // date: YYYY-MM-DD, dow: 0=Pazar, min: gece yarısından beri dakika

const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Istanbul', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' })
export function nowTR(d = new Date()): Now {
  const p = Object.fromEntries(parts.formatToParts(d).map((x) => [x.type, x.value]))
  const date = `${p.year}-${p.month}-${p.day}`
  return { date, dow: new Date(`${date}T00:00:00Z`).getUTCDay(), min: +p.hour * 60 + +p.minute + (+p.second + d.getMilliseconds() / 1000) / 60 }
}
export const atDate = (date: string, min: number): Now => ({ date, dow: new Date(`${date}T00:00:00Z`).getUTCDay(), min })
export const addDays = (date: string, n: number) => new Date(Date.parse(`${date}T00:00:00Z`) + n * 864e5).toISOString().slice(0, 10)

export type DayType = 0 | 1 | 2
export const DAY_NAMES = ['Hafta içi', 'Cumartesi', 'Pazar']
export const dayType = (dow: number): DayType => (dow === 0 ? 2 : dow === 6 ? 1 : 0)

export const hhmm = (min: number) => {
  const m = ((Math.round(min) % 1440) + 1440) % 1440
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
}
export const duration = (min: number) => {
  const m = Math.max(0, Math.round(min))
  return m < 60 ? `${m} dk` : `${Math.floor(m / 60)} sa${m % 60 ? ` ${m % 60} dk` : ''}`
}
