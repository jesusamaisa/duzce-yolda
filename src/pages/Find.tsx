import { Crosshair } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Empty, Header, HitRow, SearchField } from '../components/ui'
import { go, planLink, useApp } from '../lib/app'
import type { Hit } from '../lib/search'

function open(h: Hit) {
  if (h.type === 'line') go(`/hat/${h.line.code}/0`)
  else if (h.type === 'stop') go(`/durak/${h.stop.id}`)
  else go(planLink(h.place))
}

export default function Find() {
  const { find } = useApp()
  const [q, setQ] = useState(() => sessionStorage.getItem('ara') ?? '')
  const hits = useMemo(() => find(q, ['line', 'stop', 'place'], 40), [q, find])
  return (
    <>
      <Header title="Ara" />
      <div className="sticky">
        <SearchField label="Durak, hat ya da yer" value={q} onChange={(v) => { setQ(v); sessionStorage.setItem('ara', v) }} placeholder="Durak no, hat no, mahalle, okul…" autoFocus />
      </div>
      {!q && <a className="btn ghost wide" href="#/duraklar"><Crosshair aria-hidden />Yakındaki durakları göster</a>}
      {q && !hits.length && <Empty title={`“${q}” için sonuç yok`}><p>Durak numarasını, hat kodunu ya da mahalle adını dene.</p></Empty>}
      <ul className="list">{hits.map((h, i) => <HitRow key={i} hit={h} onPick={open} />)}</ul>
    </>
  )
}
