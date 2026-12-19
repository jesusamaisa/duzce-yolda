import { X } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { go } from '../lib/app'
import { clearAlert, setAlert } from '../lib/device'
import { positionAt } from '../lib/live'
import type { Network } from '../lib/network'
import { update, useStore } from '../lib/store'
import { addDays, hhmm, type Now } from '../lib/time'
import { Plate } from './ui'

/** Takip edilen sefer: her ekranda görünür, 3 dakika kala bildirim yollar. */
export default function TrackCard({ net, now }: { net: Network; now: Now }) {
  const { track } = useStore()
  const told = useRef('')
  const trip = track && net.byCode.get(track.code)?.trips[track.dir]
  const pos = trip ? trip.stops.findIndex((s) => s.id === track.stopId) : -1
  const nextDay = !!track && addDays(track.date, 1) === now.date
  const min = now.min + (nextDay ? 1440 : 0)
  const wait = track && trip && pos >= 0 ? track.dep + trip.off[pos] - min : 0
  const stale = !!track && (pos < 0 || (track.date !== now.date && !nextDay) || wait < -5)
  const key = track ? `${track.code}${track.dir}${track.date}${track.dep}${track.stopId}` : ''

  useEffect(() => { if (stale) update({ track: undefined }) }, [stale])
  useEffect(() => { // Android: bildirimi sistem zamanlar
    if (!track || !trip || stale || track.told) return
    void setAlert(track, trip, pos).catch(() => {})
    return () => { void clearAlert().catch(() => {}) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])
  useEffect(() => {
    if (!track || !trip || stale || wait > 3 || track.told || told.current === key) return
    told.current = key
    update({ track: { ...track, told: true } })
    navigator.vibrate?.([200, 100, 200])
    if (!('Notification' in window) || Notification.permission !== 'granted') return
    const title = `${track.code} yaklaşıyor`
    const opts = { body: `${trip.stops[pos].name} durağına yaklaşık ${Math.max(0, Math.round(wait))} dakika`, icon: 'icon-192.png', tag: key }
    // Android'de bildirim yalnızca service worker üzerinden açılabilir
    Promise.resolve(navigator.serviceWorker?.getRegistration()).then((r) => (r ? r.showNotification(title, opts) : void new Notification(title, opts))).catch(() => {})
  })
  if (!track || !trip || stale) return null

  const left = min < track.dep ? pos : pos - positionAt(trip, min - track.dep)
  const step = wait <= 0.5 ? 4 : wait <= 3 ? 3 : min >= track.dep ? 2 : 1
  const label = ['', `${hhmm(track.dep)} kalkışını bekliyor`, 'Yolda', 'Yaklaşıyor', 'Durakta olmalı'][step]
  return (
    <section className={`track s${step}`} aria-live="polite">
      <button className="track-main" onClick={() => go(`/durak/${track.stopId}`)}>
        <Plate line={trip.line} />
        <span className="grow">
          <strong>{label}</strong>
          <em>{trip.stops[pos].name} · {wait > 0.5 ? `${Math.round(wait)} dk` : 'şimdi'}{left > 0 && step > 1 ? ` · ${left} durak` : ''}</em>
        </span>
      </button>
      <button className="icon" aria-label="Takibi bırak" onClick={() => update({ track: undefined })}><X /></button>
      <span className="steps" aria-hidden>{[1, 2, 3, 4].map((i) => <i key={i} className={i <= step ? 'on' : ''} />)}</span>
    </section>
  )
}
