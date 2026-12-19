import { Footprints, LocateFixed, MapPinned, X } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Empty, Header, Plate, SearchField, stopSub, uniqueLines } from '../components/ui'
import { CITY, locate, useApp, useScene } from '../lib/app'
import { DETOUR, fmtDist, metres, type LL } from '../lib/geo'
import { arrivalsAt } from '../lib/live'
import type { Stop } from '../lib/network'
import { useStore } from '../lib/store'
import { hhmm } from '../lib/time'

function StopRow({ stop, dist }: { stop: Stop; dist?: number }) {
  const { net, now } = useApp()
  const next = arrivalsAt(net, stop, now).next.slice(0, 3)
  return (
    <li>
      <a className="row row-main" href={`#/durak/${stop.id}`}>
        <span className="dot-stop" aria-hidden />
        <span className="grow">
          <strong>{stop.name}</strong>
          <em>{stopSub(stop)}</em>
          <span className="soonest">{next.length ? next.map((a) => (
            <span key={a.call.trip.i}><Plate line={a.call.trip.line} size="sm" />{a.wait < 0.5 ? 'şimdi' : a.wait < 60 ? `${Math.round(a.wait)} dk` : hhmm(a.at)}</span>
          )) : 'Bugün başka sefer yok'}</span>
        </span>
        {dist !== undefined && <span className="dist"><Footprints aria-hidden />{fmtDist(dist)}</span>}
      </a>
    </li>
  )
}

export default function Stops() {
  const { net, find } = useApp()
  const { favStops } = useStore()
  const [q, setQ] = useState('')
  const [me, setMe] = useState<LL | null>(null)
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const [pick, setPick] = useState(false)
  const search = () => {
    setBusy(true); setErr('')
    locate().then(setMe, (e: Error) => setErr(e.message)).finally(() => setBusy(false))
  }
  useEffect(search, [])
  const near = useMemo(() => me ? net.stops.map((stop) => ({ stop, m: metres(me, stop.ll) * DETOUR })).sort((a, b) => a.m - b.m).slice(0, 15) : [], [me, net])
  const far = near.length > 0 && near[0].m > 5000
  const here = far ? null : me
  const hits = useMemo(() => q ? find(q, ['stop'], 30).flatMap((h) => (h.type === 'stop' ? [h.stop] : [])) : [], [q, find])
  // Konum yokken de ekran işe yarasın: favoriler ve en çok hattın geçtiği duraklar
  const favs = favStops.flatMap((id) => net.byStopId.get(id) ?? [])
  const hubs = useMemo(() => {
    const names = new Set<string>()
    return [...net.stops].sort((a, b) => uniqueLines(b).length - uniqueLines(a).length).filter((s) => !names.has(s.name) && names.add(s.name)).slice(0, 8)
  }, [net])
  useScene(() => {
    const shown = q ? hits : here ? near.map((x) => x.stop) : [...favs, ...hubs]
    return {
      key: `stops${q ? `?${hits[0]?.id ?? ''}` : here ?? ''}`,
      fit: q && hits.length ? hits.slice(0, 8).map((s) => s.ll) : here ? [here, ...near.slice(0, 8).map((x) => x.stop.ll)] : CITY,
      stops: shown.map((stop) => ({ stop, color: '#0B7357', label: stop.name })), pins: here ? [{ ll: here, kind: 'me' }] : [],
      onPick: pick ? (ll) => { setMe(ll); setErr(''); setPick(false); setQ('') } : undefined,
    }
  }, [me, near, hits, pick, q, favStops])
  if (pick) return <Header title="Neredesin?" sub="Haritada bulunduğun yere dokun" home><button className="icon" onClick={() => setPick(false)} aria-label="Vazgeç"><X /></button></Header>
  return (
    <>
      <Header title="Duraklar" home />
      <SearchField label="Durak ara" value={q} onChange={setQ} placeholder="Durak adı ya da numarası" />
      <div className="duo tight gap">
        <button className="btn ghost" onClick={() => { setQ(''); search() }} disabled={busy}><LocateFixed aria-hidden />{busy ? 'Aranıyor…' : 'Konumum'}</button>
        <button className="btn ghost" onClick={() => setPick(true)}><MapPinned aria-hidden />Haritadan seç</button>
      </div>
      {q ? <>
        {!hits.length && <Empty title={`“${q}” adlı durak bulunamadı`}><p>Durak tabelasındaki numarayı da yazabilirsin.</p></Empty>}
        <ul className="list">{hits.map((s) => <StopRow key={s.id} stop={s} dist={here ? metres(here, s.ll) * DETOUR : undefined} />)}</ul>
      </> : here ? <section>
        <h2>En yakın duraklar</h2>
        <ul className="list">{near.map(({ stop, m }) => <StopRow key={stop.id} stop={stop} dist={m} />)}</ul>
      </section> : <>
        {(err || far) && <p className="hint boxed">{far ? 'Düzce merkezden uzaktasın. En yakın durakları görmek için haritadan bir nokta seç.' : err}</p>}
        {favs.length > 0 && <section><h2>Favori duraklarım</h2><ul className="list">{favs.map((s) => <StopRow key={s.id} stop={s} />)}</ul></section>}
        <section><h2>En çok hattın geçtiği duraklar</h2><ul className="list">{hubs.map((s) => <StopRow key={s.id} stop={s} />)}</ul></section>
      </>}
    </>
  )
}
