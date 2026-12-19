import { ArrowUpDown, Star } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { Board, Empty, Header, Note, Plate } from '../components/ui'
import { go, useApp, useNow, useScene, type Route } from '../lib/app'
import { fmtDist } from '../lib/geo'
import { busKey, vehiclesOn, type Vehicle } from '../lib/live'
import { lowerBound, serviceOn, type Trip } from '../lib/network'
import { toggleLine, useStore } from '../lib/store'
import { DAY_NAMES, dayType, duration, hhmm } from '../lib/time'

const TABS = [['duraklar', 'Duraklar'], ['saatler', 'Saatler'], ['araclar', 'Araçlar']] as const
const end = <T,>(a: T[]) => a[a.length - 1]

export default function LinePage({ route }: { route: Route }) {
  const { net, now } = useApp()
  const { favLines } = useStore()
  const line = net.byCode.get(route.path[1])
  const trip = line && (line.trips[Number(route.path[2] ?? 0)] ?? line.trips[0])
  const tab = route.path[3] ?? 'duraklar'
  const stopId = route.q.get('durak')
  const at = trip ? trip.stops.findIndex((s) => s.id === stopId) : -1
  const vehicles = useMemo(() => (trip ? vehiclesOn(net, trip, now) : []), [net, trip, now])
  const other = line && trip ? line.trips[1 - trip.dir] : undefined
  const coming = useMemo(() => (other ? vehiclesOn(net, other, now) : []), [net, other, now])
  useScene(() => trip ? {
    key: `line${trip.i}`, fit: trip.path.pts, paths: [...(other ? [{ pts: other.path.pts, color: trip.line.color, width: 3, opacity: 0.4 }] : []), { pts: trip.path.pts, color: trip.line.color }],
    stops: trip.stops.map((stop, i) => ({ stop, color: trip.line.color, label: `${i + 1}. ${stop.name}` })), vehicles: [...vehicles, ...coming],
    pins: at >= 0 ? [{ ll: trip.stops[at].ll, kind: 'stop' }] : [],
  } : { key: 'none' }, [trip, vehicles, coming, at])

  if (!line || !trip) return <><Header title="Hat bulunamadı" /><Empty title={`${route.path[1] ?? ''} kodlu bir hat yok`}><a className="btn" href="#/hatlar">Tüm hatlar</a></Empty></>
  const fav = favLines.includes(line.code)
  const today = trip.dep[dayType(now.dow)]
  const running = vehicles.length + coming.length
  const deps = serviceOn(net, now.date)[trip.i], next = deps[lowerBound(deps, now.min)]
  const nextText = next === undefined ? '' : `${next >= 1440 ? 'yarın ' : ''}${hhmm(next)}`
  return (
    <>
      <Header title={<><Plate line={line} size="lg" /> {trip.head}</>} sub={`${duration(end(trip.off))} · ${fmtDist(end(trip.at))} · ${trip.stops.length} durak · ${today.length ? `bugün ${hhmm(today[0])}–${hhmm(end(today))}` : 'bugün sefer yok'}`}>
        <button className={`icon ${fav ? 'on' : ''}`} aria-pressed={fav} aria-label="Favori hat" onClick={() => toggleLine(line.code)}><Star fill={fav ? 'currentColor' : 'none'} /></button>
      </Header>
      <p className={`livebar ${running ? 'on' : ''}`}><i aria-hidden />{running
        ? <span><b>{running} otobüs yolda.</b> Haritada otobüse dokun, izle.{!vehicles.length && nextText && ` Bu yönde sıradaki kalkış ${nextText}.`}</span>
        : <span><b>Şu an yolda otobüs yok.</b>{nextText && ` Sıradaki kalkış ${nextText}.`}</span>}</p>
      {other && <button className="btn ghost wide" onClick={() => go(`/hat/${line.code}/${other.dir}/${tab}`, true)}><ArrowUpDown aria-hidden />Dönüş yönünü göster</button>}
      <div className="tabs" role="tablist">
        {TABS.map(([k, l]) => (
          <button key={k} role="tab" aria-selected={tab === k} onClick={() => go(`/hat/${line.code}/${trip.dir}/${k}${stopId ? `?durak=${stopId}` : ''}`, true)}>
            {l}{k === 'araclar' && vehicles.length > 0 && <span className="count">{vehicles.length}</span>}
          </button>
        ))}
      </div>
      {tab === 'saatler' ? <Times trip={trip} start={Math.max(0, at)} /> : tab === 'araclar' ? <Vehicles vehicles={vehicles} /> : <Stops trip={trip} at={at} vehicles={vehicles} />}
    </>
  )
}

function Stops({ trip, at, vehicles }: { trip: Trip; at: number; vehicles: Vehicle[] }) {
  const { net, now } = useApp()
  const here = useRef<HTMLLIElement>(null)
  useEffect(() => { here.current?.scrollIntoView({ block: 'center' }) }, [at, trip])
  const deps = serviceOn(net, now.date)[trip.i]
  return (
    <ol className="diagram" style={{ '--line': trip.line.color } as CSSProperties}>
      {trip.stops.map((s, i) => {
        const d = deps[lowerBound(deps, now.min - 0.5 - trip.off[i])]
        return (
          <li key={i} ref={i === at ? here : undefined} className={i === at ? 'here' : ''}>
            <a href={`#/durak/${s.id}`}>
              <span className="grow"><strong>{s.name}</strong><em>{i + 1}. durak · {s.id}</em></span>
              {d !== undefined && d < 1620 ? <Board wait={Math.max(0, d + trip.off[i] - now.min)} at={d + trip.off[i]} /> : <span className="none">{deps.length ? 'bugün bitti' : 'sefer yok'}</span>}
            </a>
            {vehicles.filter((v) => v.pos === i).map((v) => <BusMark key={busKey(v)} v={v} />)}
          </li>
        )
      })}
    </ol>
  )
}

/** Hat şemasında duraklar arasında ilerleyen otobüs */
function BusMark({ v }: { v: Vehicle }) {
  const now = useNow(1000), { setBus } = useApp()
  const a = v.trip.off[v.pos], b = v.trip.off[v.pos + 1], f = Math.min(1, Math.max(0, (now.min - v.dep - a) / (b - a || 1)))
  return <button className="busmark" style={{ top: `calc(${50 + f * 100}% - 11px)` }} title="Haritada izle" aria-label={`${hhmm(v.dep)} seferini haritada izle`} onClick={() => setBus(busKey(v))}>{v.trip.line.code}</button>
}

function Times({ trip, start }: { trip: Trip; start: number }) {
  const { now } = useApp()
  const today = dayType(now.dow)
  const [day, setDay] = useState<number>(today)
  const [pos, setPos] = useState(start)
  const times = trip.dep[day].map((m) => Math.round(m + trip.off[pos]))
  const next = day === today ? times.find((m) => m >= now.min) : undefined
  const [all, setAll] = useState(false)
  const hours = [...new Set(times.map((m) => Math.floor(m / 60)))]
  const old = next === undefined ? 0 : hours.filter((h) => h < Math.floor(next / 60)).length
  return (
    <>
      <div className="seg" role="group" aria-label="Gün">{DAY_NAMES.map((n, i) => <button key={n} aria-pressed={day === i} onClick={() => setDay(i)}>{n}</button>)}</div>
      <label className="pick">Hangi duraktan?
        <select value={pos} onChange={(e) => setPos(Number(e.target.value))}>{trip.stops.slice(0, -1).map((s, i) => <option key={i} value={i}>{i + 1}. {s.name}{i ? '' : ' (kalkış)'}</option>)}</select>
      </label>
      {!times.length ? <Empty title={`${DAY_NAMES[day]} için bu yönde sefer yayınlanmamış`} /> : (
        <>{old > 0 && <button className="more" aria-expanded={all} onClick={() => setAll(!all)}>{all ? 'Geçmiş saatleri gizle' : 'Bugünün geçmiş saatlerini göster'}</button>}
        <table className="times"><tbody>
          {hours.slice(all ? 0 : old).map((h) => (
            <tr key={h}><th scope="row">{String(h % 24).padStart(2, '0')}</th>
              <td>{times.filter((m) => Math.floor(m / 60) === h).map((m, i) => <span key={i} className={m === next ? 'next' : day === today && m < now.min ? 'past' : ''}>{hhmm(m)}</span>)}</td></tr>
          ))}
        </tbody></table></>
      )}
      <Note>{pos ? 'Ara durak saatleri tahminidir. ' : 'İlk duraktan kalkış saatleri. '}Resmî tatillerde tarife değişebilir.</Note>
    </>
  )
}

function Vehicles({ vehicles }: { vehicles: Vehicle[] }) {
  const { now, bus, setBus } = useApp()
  if (!vehicles.length) return <Empty title="Bu yönde şu an sefer yok"><p>Kalkış saatleri Saatler sekmesinde.</p></Empty>
  return (
    <>
      <ul className="list">{vehicles.map((v) => {
        const arrive = v.dep + end(v.trip.off)
        return (
          <li key={v.dep} className={`row ${bus === busKey(v) ? 'picked' : ''}`}><button className="row-main" onClick={() => setBus(busKey(v))}>
            <Plate line={v.trip.line} />
            <span className="grow">
              <strong>{hhmm(v.dep)} seferi</strong>
              <em>Sıradaki durak {v.trip.stops[v.pos + 1].name}</em>
              <span className="bar" aria-hidden><i style={{ width: `${((now.min - v.dep) / (arrive - v.dep)) * 100}%`, background: v.trip.line.color }} /></span>
              <em>{v.pos + 1}/{v.trip.stops.length} durak · son durağa {duration(arrive - now.min)}</em>
            </span>
          </button></li>
        )
      })}</ul>
      <Note>Haritada izlemek için sefere dokun. Araçların yeri tarifeye göre tahmindir, GPS konumu değildir.</Note>
    </>
  )
}
