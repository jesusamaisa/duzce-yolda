import { ArrowLeftRight, Navigation, Star } from 'lucide-react'
import { useMemo, useState } from 'react'
import { ArrivalRow, Empty, Header, Note, Plate, uniqueLines } from '../components/ui'
import { go, planLink, useApp, useScene, type Route } from '../lib/app'
import { metres } from '../lib/geo'
import { arrivalsAt, vehicleAt } from '../lib/live'
import { toggleStop, useStore } from '../lib/store'

export default function StopPage({ route }: { route: Route }) {
  const { net, now } = useApp()
  const { favStops } = useStore()
  const [only, setOnly] = useState('')
  const stop = net.byStopId.get(route.path[1])
  const data = useMemo(() => stop && arrivalsAt(net, stop, now), [net, stop, now])
  const twin = useMemo(() => stop && net.stops.filter((s) => s !== stop && s.name === stop.name && metres(s.ll, stop.ll) < 400)
    .sort((a, b) => metres(a.ll, stop.ll) - metres(b.ll, stop.ll))[0], [net, stop])
  const shown = data?.next.filter((a) => !only || a.call.trip.line.code === only) ?? []

  useScene(() => {
    if (!stop) return { key: 'none' }
    return {
      key: `stop${stop.id}`, fit: [stop.ll, ...net.stops.filter((s) => metres(s.ll, stop.ll) < 450).map((s) => s.ll)],
      paths: shown.slice(0, only ? 2 : 4).map(({ call: { trip } }) => ({ pts: trip.path.pts, color: trip.line.color, width: 4 })),
      vehicles: shown.filter((a) => a.started).slice(0, 8).flatMap((a) => vehicleAt(a.call.trip, a.dep, now.min) ?? []),
      pins: [{ ll: stop.ll, kind: 'stop' }],
    }
  }, [stop, only, now])

  if (!stop || !data) return <><Header title="Durak bulunamadı" /><Empty title="Bu numarada bir durak yok"><a className="btn" href="#/ara">Durak ara</a></Empty></>
  const fav = favStops.includes(stop.id)
  const lines = uniqueLines(stop)
  const done = data.done.filter((c) => !only || c.trip.line.code === only)
  return (
    <>
      <Header title={stop.name} sub={<>Durak no <b>{stop.id}</b></>}>
        <button className={`icon ${fav ? 'on' : ''}`} aria-pressed={fav} aria-label={fav ? 'Favorilerden çıkar' : 'Favorilere ekle'} onClick={() => toggleStop(stop.id)}><Star fill={fav ? 'currentColor' : 'none'} /></button>
      </Header>
      <div className="duo tight">
        <a className="btn ghost" href={`#${planLink(undefined, stop)}`}><Navigation aria-hidden />Buradan git</a>
        {twin && <button className="btn ghost" onClick={() => go(`/durak/${twin.id}`, true)}><ArrowLeftRight aria-hidden />Karşı durak</button>}
      </div>
      {lines.length > 1 && (
        <div className="chips scroll" role="group" aria-label="Hatta göre süz">
          <button className="chip" aria-pressed={!only} onClick={() => setOnly('')}>Tümü</button>
          {lines.map((l) => <button key={l.code} className="chip" aria-pressed={only === l.code} onClick={() => setOnly(only === l.code ? '' : l.code)}>{l.code}</button>)}
        </div>
      )}
      <ul className="list">{shown.map((a) => <ArrivalRow key={a.call.trip.i} a={a} stop={stop} />)}</ul>
      {!shown.length && <Empty title="Bugün başka sefer yok"><p>İlk sefer saatleri için hattın tarifesine bakabilirsin.</p></Empty>}
      {done.length > 0 && (
        <section>
          <h2>Bugün başka seferi olmayanlar</h2>
          <div className="plates big">{done.map((c) => <a key={c.trip.i} href={`#/hat/${c.trip.line.code}/${c.trip.dir}/saatler`} aria-label={`${c.trip.line.code} saatleri`}><Plate line={c.trip.line} /></a>)}</div>
        </section>
      )}
      <Note>Dakikalar sefer tarifesinden hesaplanır; trafik ve yol çalışması nedeniyle değişebilir.</Note>
    </>
  )
}
