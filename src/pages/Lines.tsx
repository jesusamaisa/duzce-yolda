import { Star } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Empty, Header, Plate, SearchField } from '../components/ui'
import { useApp, useScene } from '../lib/app'
import { vehiclesOn } from '../lib/live'
import { toggleLine, useStore } from '../lib/store'

export default function Lines() {
  const { net, find, now } = useApp()
  const { favLines } = useStore()
  const [q, setQ] = useState('')
  const list = useMemo(() => {
    const l = q ? find(q, ['line'], 60).flatMap((h) => (h.type === 'line' ? [h.line] : [])) : net.lines
    return [...l].sort((a, b) => Number(favLines.includes(b.code)) - Number(favLines.includes(a.code)))
  }, [q, net, find, favLines])
  useScene(() => ({ key: 'lines', fit: net.stops.map((s) => s.ll), paths: list.map((l) => ({ pts: l.trips[0].path.pts, color: l.color, width: 2.5, opacity: 0.55 })) }), [list])
  return (
    <>
      <Header title="Hatlar ve saatler" sub={`${net.lines.length} hat, ${net.stops.length.toLocaleString('tr')} durak`} home />
      <div className="sticky"><SearchField label="Hat ara" value={q} onChange={setQ} placeholder="Hat no ya da semt" /></div>
      {!list.length && <Empty title="Eşleşen hat yok" />}
      <ul className="list">
        {list.map((l) => {
          const on = l.trips.reduce((n, t) => n + vehiclesOn(net, t, now).length, 0), fav = favLines.includes(l.code)
          return (
            <li key={l.code} className="row">
              <a className="row-main" href={`#/hat/${l.code}/0`}>
                <Plate line={l} />
                <span className="grow"><strong>{l.name}</strong><em className={on ? 'moving' : ''}>{on ? `Şu an ${on} sefer yolda` : 'Şu an seferde değil'}</em></span>
              </a>
              <button className={`icon ${fav ? 'on' : ''}`} aria-pressed={fav} aria-label={`${l.code} favori`} onClick={() => toggleLine(l.code)}><Star fill={fav ? 'currentColor' : 'none'} /></button>
            </li>
          )
        })}
      </ul>
    </>
  )
}
