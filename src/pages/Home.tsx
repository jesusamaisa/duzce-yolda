import { Briefcase, CreditCard, Crosshair, House, MapPinned, Search, Store } from 'lucide-react'
import { ArrivalRow } from '../components/ui'
import { CITY, go, planLink, useApp, useScene } from '../lib/app'
import { arrivalsAt, vehiclesOn } from '../lib/live'
import type { Stop } from '../lib/network'
import { useStore, type Spot } from '../lib/store'
import { DAY_NAMES, dayType, hhmm } from '../lib/time'

const POPULAR: [label: string, query: string][] = [
  ['Düzce Üniversitesi', 'Düzce Üniversitesi Konuralp Yerleşkesi'], ['Devlet Hastanesi', 'Düzce Atatürk Devlet Hastanesi'], ['Otogar', 'Düzce Belediyesi Şehirlerarası Otobüs Terminali'],
  ['D Mall AVM', 'Dmall AVM'], ['Adliye', 'Düzce Adalet Sarayı'], ['Konuralp Müzesi', 'Konuralp Müzesi'],
]
export function usePopular(): Spot[] {
  const { find } = useApp()
  return POPULAR.flatMap(([name, q]) => { const h = find(q, ['place'], 1)[0]; return h?.type === 'place' ? [{ name, ll: h.place.ll }] : [] })
}

/** Kayıtlı durak: adı ve sıradaki üç otobüs */
export function SavedStop({ stop, children }: { stop: Stop; children?: React.ReactNode }) {
  const { net, now } = useApp()
  const { next } = arrivalsAt(net, stop, now)
  return (
    <div className="mystop">
      <div className="mystop-head"><a href={`#/durak/${stop.id}`}><strong>{stop.name}</strong><small>{stop.id}</small></a>{children}</div>
      {next.length ? <ul>{next.slice(0, 3).map((a) => <ArrivalRow key={a.call.trip.i} a={a} stop={stop} compact />)}</ul> : <p className="hint">Bugün başka sefer yok.</p>}
    </div>
  )
}

export default function Home() {
  const { net, now } = useApp()
  const { favStops, home, work } = useStore()
  const popular = usePopular()
  useScene(() => ({
    key: 'home', fit: CITY,
    paths: net.trips.filter((t) => t.dir === 0).map((t) => ({ pts: t.path.pts, color: t.line.color, width: 2.5, opacity: 0.55 })),
    vehicles: net.trips.flatMap((t) => vehiclesOn(net, t, now)), mini: true,
  }), [net, now])
  const saved = favStops.flatMap((id) => net.byStopId.get(id) ?? [])
  const day = new Intl.DateTimeFormat('tr', { weekday: 'long', timeZone: 'UTC' }).format(new Date(`${now.date}T00:00:00Z`))
  const tariff = DAY_NAMES[dayType(now.dow)]
  return (
    <>
      <div className="hero">
        <p className="brand">Düzce Yolda</p>
        <p className="clock"><b>{hhmm(Math.floor(now.min))}</b> {day}{tariff === 'Hafta içi' && ', hafta içi tarifesi'}</p>
      </div>
      <button className="bigsearch" onClick={() => go('/ara')}><Search aria-hidden /><span>Durak, hat ya da yer ara</span></button>

      <section>
        <h2>Nereye gidiyorsun?</h2>
        <div className="chips wrap">
          {home && <a className="chip strong" href={`#${planLink(home)}`}><House aria-hidden />Ev</a>}
          {work && <a className="chip strong" href={`#${planLink(work)}`}><Briefcase aria-hidden />İş / okul</a>}
          {popular.map((p) => <a key={p.name} className="chip" href={`#${planLink(p)}`}>{p.name}</a>)}
        </div>
      </section>

      <div className="duo four">
        <a className="btn ghost" href="#/duraklar"><Crosshair aria-hidden />Yakın duraklar</a>
        <a className="btn ghost" href="#/nasil"><MapPinned aria-hidden />Yol tarifi al</a>
        <a className="btn ghost" href="#/kart"><CreditCard aria-hidden />Kentkart</a>
        <a className="btn ghost" href="#/dolum"><Store aria-hidden />Dolum yerleri</a>
      </div>

      <section>
        <h2>Duraklarım</h2>
        {saved.length === 0 && <p className="hint">Sık kullandığın durağın sayfasında yıldıza dokun; sıradaki otobüsler burada görünsün.</p>}
        {saved.map((s) => <SavedStop key={s.id} stop={s} />)}
      </section>
    </>
  )
}
