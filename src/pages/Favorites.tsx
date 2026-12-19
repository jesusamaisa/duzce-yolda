import { Briefcase, House, Star, X } from 'lucide-react'
import { Header, Plate } from '../components/ui'
import { planLink, useApp } from '../lib/app'
import { toggleLine, toggleStop, update, useStore } from '../lib/store'
import { SavedStop } from './Home'

export default function Favorites() {
  const { net } = useApp()
  const { favStops, favLines, home, work } = useStore()
  const stops = favStops.flatMap((id) => net.byStopId.get(id) ?? []), lines = favLines.flatMap((c) => net.byCode.get(c) ?? [])
  return (
    <>
      <Header title="Favoriler" home />
      <section>
        <h2>Adreslerim</h2>
        <ul className="list">{([['home', 'Ev', home, House], ['work', 'İş / okul', work, Briefcase]] as const).map(([k, label, spot, Icon]) => (
          <li key={k} className="row">
            <a className="row-main" href={spot ? `#${planLink(spot)}` : `#/nasil?kaydet=${k}`}><Icon className="lead" aria-hidden /><span className="grow"><strong>{label}</strong><em>{spot ? spot.name : 'Adres ekle'}</em></span></a>
            {spot && <button className="icon" aria-label={`${label} adresini sil`} onClick={() => update({ [k]: undefined })}><X /></button>}
          </li>
        ))}</ul>
      </section>
      <section>
        <h2>Duraklar</h2>
        {!stops.length && <p className="hint">Bir durağın sayfasında yıldıza dokunarak ekleyebilirsin. <a href="#/ara">Durak ara</a></p>}
        {stops.map((s) => <SavedStop key={s.id} stop={s}><button className="icon on" aria-label={`${s.name} favorilerden çıkar`} onClick={() => toggleStop(s.id)}><Star fill="currentColor" /></button></SavedStop>)}
      </section>
      <section>
        <h2>Hatlar</h2>
        {!lines.length && <p className="hint">Hat listesinde yıldıza dokunarak ekleyebilirsin. <a href="#/hatlar">Hatları gör</a></p>}
        <ul className="list">{lines.map((l) => (
          <li key={l.code} className="row">
            <a className="row-main" href={`#/hat/${l.code}/0`}><Plate line={l} /><span className="grow"><strong>{l.name}</strong></span></a>
            <button className="icon on" aria-label={`${l.code} favorilerden çıkar`} onClick={() => toggleLine(l.code)}><Star fill="currentColor" /></button>
          </li>
        ))}</ul>
      </section>
    </>
  )
}
