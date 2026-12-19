import { X } from 'lucide-react'
import { useNow } from '../lib/app'
import { vehicleAt } from '../lib/live'
import type { Network } from '../lib/network'
import { hhmm } from '../lib/time'
import { Plate } from './ui'

/** Haritada dokunulan otobüsün kartı; her saniye tazelenir. */
export default function BusCard({ net, bus, onClose }: { net: Network; bus: string; onClose: () => void }) {
  const now = useNow(1000)
  const [i, dep] = bus.split(':').map(Number)
  const trip = net.trips[i], v = trip && vehicleAt(trip, dep, now.min)
  const last = trip.off.length - 1, end = dep + trip.off[last]
  const sec = v ? Math.max(0, Math.round(v.nextIn * 60)) : 0
  return (
    <section className="buscard" aria-label={`${trip.line.code} numaralı otobüs`}>
      <a className="buscard-head" href={`#/hat/${trip.line.code}/${trip.dir}`}><Plate line={trip.line} /><strong>{trip.head}</strong></a>
      <button className="icon" onClick={onClose} aria-label="Kapat"><X /></button>
      {v ? <>
        <p className="buscard-next">Sıradaki durak <b>{trip.stops[v.pos + 1].name}</b><span>{sec < 60 ? `${sec} sn` : `${Math.floor(sec / 60)} dk ${sec % 60} sn`}</span></p>
        <span className="bar" aria-hidden><i style={{ width: `${((now.min - dep) / (end - dep)) * 100}%`, background: trip.line.color }} /></span>
        <p className="buscard-sub">{v.pos + 1}/{last + 1} durak, {hhmm(end)} son durak. Tahmini konum.</p>
      </> : <p className="buscard-sub">Bu sefer tamamlandı.</p>}
    </section>
  )
}
