import { ArrowUpDown, Briefcase, Bus, ChevronRight, Clock, Footprints, House, LocateFixed, LogOut, MapPinned, X } from 'lucide-react'
import { useEffect, useMemo, useState, type CSSProperties } from 'react'
import { Empty, Header, HitRow, Note, Plate } from '../components/ui'
import { CITY, go, locate, spotParam, useApp, useScene, type Route } from '../lib/app'
import { fmtDist, metres, slicePath, type LL } from '../lib/geo'
import { vehicleAt } from '../lib/live'
import { plan, type Journey, type Leg } from '../lib/router'
import type { Hit } from '../lib/search'
import { remember, update, useStore, type Spot } from '../lib/store'
import { atDate, duration, hhmm } from '../lib/time'
import { usePopular } from './Home'

type End = 'from' | 'to'
const HERE = 'Konumum', POINT = 'Haritadaki nokta'
const readSpot = (s: string | null): Spot | undefined => {
  if (!s) return
  const [a, b, ...n] = s.split(','), ll: LL = [Number(a), Number(b)]
  return Number.isFinite(ll[0]) && Number.isFinite(ll[1]) ? { name: n.join(',') || POINT, ll } : undefined
}
const SORTS = [['hizli', 'En erken'], ['yuru', 'Az yürüme'], ['aktarma', 'Az aktarma']] as const

export default function Plan({ route }: { route: Route }) {
  const { net, find, now } = useApp()
  const { home, work, recent } = useStore()
  const popular = usePopular()
  const save = route.q.get('kaydet') as 'home' | 'work' | null
  const from = useMemo(() => readSpot(route.q.get('from')), [route]), to = useMemo(() => readSpot(route.q.get('to')), [route])
  const [edit, setEdit] = useState<End | null>(save ? 'to' : null)
  const [text, setText] = useState('')
  const [pick, setPick] = useState<End | null>(null)
  const [err, setErr] = useState('')
  const [when, setWhen] = useState<{ date: string; min: number } | null>(null)
  const [sort, setSort] = useState<(typeof SORTS)[number][0]>('hizli')
  const [sel, setSel] = useState('')
  const [minute, setMinute] = useState(now) // sonuçlar 10 saniyede bir oynamasın, dakikada bir tazelensin
  useEffect(() => { if (now.date !== minute.date || Math.abs(now.min - minute.min) >= 1) setMinute(now) }, [now, minute])

  const open = (q: URLSearchParams) => { setEdit(null); setText(''); setPick(null); setErr(''); setSel(''); go(`/nasil?${q}`, true) }
  const set = (end: End, spot?: Spot) => {
    if (save && spot) { update({ [save]: spot }); return go('/favoriler', true) }
    const q = new URLSearchParams(route.q)
    if (spot) { q.set(end, spotParam(spot)); if (spot.name !== HERE && spot.name !== POINT) remember(spot) } else q.delete(end)
    open(q)
  }
  const swap = () => { const q = new URLSearchParams(); if (to) q.set('from', spotParam(to)); if (from) q.set('to', spotParam(from)); open(q) }
  const target: End = edit ?? (to || save ? (save ? 'to' : 'from') : 'to')
  const useMe = () => { setErr(''); locate().then((ll) => set(target, { name: HERE, ll }), (e: Error) => setErr(e.message)) }

  const t0 = when ? atDate(when.date, when.min) : minute
  const found = useMemo(() => (from && to && metres(from.ll, to.ll) > 30 ? plan(net, from.ll, to.ll, t0) : []), [net, from, to, t0.date, t0.min])
  const list = useMemo(() => sort === 'hizli' ? found : [...found].sort((a, b) => (sort === 'yuru' ? a.walk - b.walk : a.transfers - b.transfers) || a.arrive - b.arrive), [found, sort])
  const cur = list.find((j) => idOf(j) === sel) ?? list.find((j) => j.ride > 0) ?? list[0]

  useScene(() => {
    const pins = [...(from ? [{ ll: from.ll, kind: 'from' as const }] : []), ...(to ? [{ ll: to.ll, kind: 'to' as const }] : [])]
    const onPick = pick ? (ll: LL) => set(pick, { name: POINT, ll }) : undefined
    if (!cur) {
      const near = pins.length === 1 ? net.stops.filter((s) => metres(s.ll, pins[0].ll) < 600).map((s) => s.ll) : []
      return { key: `plan${pins.map((p) => p.ll).join()}`, pins, onPick, fit: pins.length ? [...pins.map((p) => p.ll), ...near] : CITY }
    }
    const paths = cur.legs.map((l) => l.kind === 'walk'
      ? { pts: [l.from, l.to], color: '#3B82F6', width: 4, dashed: true }
      : { pts: slicePath(l.trip.path, l.trip.at[l.from], l.trip.at[l.to]), color: l.trip.line.color, width: 6 })
    return {
      key: `plan${from!.ll}${to!.ll}${idOf(cur)}`, pins, onPick, paths, fit: paths.flatMap((p) => p.pts),
      stops: cur.legs.flatMap((l) => l.kind === 'ride' ? l.trip.stops.slice(l.from, l.to + 1).map((stop, i, a) => ({ stop, color: l.trip.line.color, label: i === 0 || i === a.length - 1 ? stop.name : '' })) : []),
      vehicles: when ? [] : cur.legs.flatMap((l) => l.kind === 'ride' ? vehicleAt(l.trip, l.dep, now.min) ?? [] : []),
    }
  }, [cur, from, to, pick, now, when])

  if (pick) return <Header title={pick === 'from' ? 'Nereden?' : 'Nereye?'} sub="Haritada bir noktaya dokun" home><button className="icon" onClick={() => setPick(null)} aria-label="Vazgeç"><X /></button></Header>

  const hits = edit && text ? find(text, ['place', 'stop'], 25) : []
  const choose = (h: Hit) => {
    if (h.type === 'stop') set(target, { name: h.stop.name, ll: h.stop.ll })
    if (h.type === 'place') set(target, { name: h.place.name, ll: h.place.ll })
  }
  const quick: (Spot & { tag?: string })[] = [
    ...(home && save !== 'home' ? [{ ...home, tag: 'Ev' }] : []), ...(work && save !== 'work' ? [{ ...work, tag: 'İş / okul' }] : []),
    ...recent, ...popular.filter((p) => !recent.some((r) => r.name === p.name)),
  ]
  const value = { from, to }
  return (
    <>
      <Header title={save ? (save === 'home' ? 'Ev adresini seç' : 'İş / okul adresini seç') : 'Nasıl giderim?'} home={!save} />
      <div className="ends">
        <div className="ends-fields">
          {(save ? ['to' as const] : ['from' as const, 'to' as const]).map((end) => (
            <div key={end} className={`end ${end}`}>
              <i aria-hidden />
              <input aria-label={end === 'from' ? 'Nereden' : 'Nereye'} placeholder={save ? 'Adres, durak ya da yer' : end === 'from' ? 'Nereden' : 'Nereye'} value={edit === end ? text : value[end]?.name ?? ''} autoFocus={!!save}
                onFocus={() => { setEdit(end); setText('') }} onChange={(e) => setText(e.target.value)} autoComplete="off" spellCheck={false}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && hits[0]) { choose(hits[0]); e.currentTarget.blur() }
                  if (e.key === 'Escape') { setEdit(null); e.currentTarget.blur() }
                }} />
              {value[end] && edit !== end && <button className="icon" aria-label="Temizle" onClick={() => set(end)}><X /></button>}
            </div>
          ))}
        </div>
        {!save && <button className="icon swap" aria-label="Yönü değiştir" onClick={swap} disabled={!from && !to}><ArrowUpDown /></button>}
      </div>
      {err && <p className="error" role="alert">{err}</p>}

      {edit || !from || !to ? (
        <>
          <div className="duo tight">
            <button className="btn ghost" onClick={useMe}><LocateFixed aria-hidden />Konumum</button>
            <button className="btn ghost" onClick={() => setPick(target)}><MapPinned aria-hidden />Haritadan seç</button>
          </div>
          {text ? (
            <ul className="list">{hits.map((h, i) => <HitRow key={i} hit={h} onPick={choose} />)}{!hits.length && <li><Empty title={`“${text}” bulunamadı`}><p>Mahalle, okul, cadde ya da durak adı dene.</p></Empty></li>}</ul>
          ) : (
            <section>
              <h2>{target === 'from' ? 'Nereden çıkıyorsun?' : 'Hızlı seçim'}</h2>
              <div className="chips wrap">{quick.map((s, i) => <button key={i} className="chip" onClick={() => set(target, s)}>{s.tag === 'Ev' ? <House aria-hidden /> : s.tag ? <Briefcase aria-hidden /> : null}{s.tag ?? s.name}</button>)}</div>
            </section>
          )}
        </>
      ) : (
        <>
          <div className="when">
            <Clock aria-hidden />
            <button className="chip" aria-pressed={!when} onClick={() => setWhen(null)}>Şimdi</button>
            <button className="chip" aria-pressed={!!when} onClick={() => setWhen(when ?? { date: now.date, min: Math.min(1435, Math.ceil(now.min / 5) * 5) })}>Saat seç</button>
            {when && <>
              <input type="date" aria-label="Tarih" value={when.date} min={now.date} onChange={(e) => e.target.value && setWhen({ ...when, date: e.target.value })} />
              <input type="time" aria-label="Çıkış saati" value={hhmm(when.min)} onChange={(e) => { const [h, m] = e.target.value.split(':').map(Number); if (e.target.value) setWhen({ ...when, min: h * 60 + m }) }} />
            </>}
          </div>
          {!cur ? <Empty title="Bu iki nokta arasında uygun sefer bulunamadı"><p>Başka bir saat ya da yakındaki bir durağı dene.</p></Empty> : <>
            <div className="seg" role="group" aria-label="Sırala">{SORTS.map(([k, l]) => <button key={k} aria-pressed={sort === k} onClick={() => { setSort(k); setSel('') }}>{l}</button>)}</div>
            <ul className="list journeys">{list.map((j) => <JourneyCard key={idOf(j)} j={j} open={j === cur} now={when ? null : now.min} onOpen={() => setSel(idOf(j))} to={to.name} />)}</ul>
            <Note>Saatler tarifeden hesaplanır, yürüme süresi yaklaşıktır. Durağa birkaç dakika erken git.</Note>
          </>}
        </>
      )}
    </>
  )
}

const idOf = (j: Journey) => j.legs.map((l) => (l.kind === 'ride' ? `${l.trip.i}.${l.dep}.${l.from}.${l.to}` : '')).join('-')

function JourneyCard({ j, open, now, onOpen, to }: { j: Journey; open: boolean; now: number | null; onOpen: () => void; to: string }) {
  const bus = j.ride > 0
  const day = j.leave >= 1440 ? 'yarın ' : ''
  const left = now === null || !bus ? null : Math.floor(j.leave - now)
  const shown = j.legs.filter((l) => l.kind === 'ride' || l.m > 20)
  return (
    <li className={`journey ${open ? 'open' : ''}`}>
      <button className="j-head" aria-expanded={open} onClick={onOpen}>
        <span className="j-top"><b>{duration(j.arrive - j.leave)}</b><span>{day}{hhmm(j.leave)} → {hhmm(j.arrive)}</span></span>
        <span className="strip">{shown.map((l, i) => (
          <span key={i}>{i > 0 && <ChevronRight aria-hidden />}{l.kind === 'walk' ? <span className="w"><Footprints aria-label="yürü" />{l.min} dk</span> : <Plate line={l.trip.line} />}</span>
        ))}</span>
        <span className="j-sub">
          {bus ? `${j.transfers ? `${j.transfers} aktarma` : 'Aktarmasız'}${j.walk > 20 ? ` · ${fmtDist(j.walk)} yürüme` : ''}` : `Yürüyerek ${fmtDist(j.walk)}`}
          {left !== null && <strong className={left <= 5 ? 'hurry' : ''}>{left <= 0 ? 'Hemen çık' : left < 60 ? `${left} dk içinde çık` : `${day}${hhmm(j.leave)} çık`}</strong>}
        </span>
      </button>
      {open && <ol className="steps-list">{j.legs.map((l, i) => <Step key={i} l={l} last={i === j.legs.length - 1} to={to} wait={waitBefore(j.legs, i)} />)}</ol>}
    </li>
  )
}

/** Aktarmada ikinci aracı bekleme süresi; ilk araç için null */
function waitBefore(legs: Leg[], i: number) {
  const l = legs[i], p = legs[i - 1], walk = p?.kind === 'walk' ? p.min : 0, r = legs[walk ? i - 2 : i - 1]
  return l.kind === 'ride' && r?.kind === 'ride' ? Math.round(l.start - r.end - walk) : null
}

function Step({ l, last, to, wait }: { l: Leg; last: boolean; to: string; wait: number | null }) {
  if (l.kind === 'walk') {
    if (l.m <= 20 && !last) return null
    return (
      <li className="s-walk"><Footprints aria-hidden />
        <div><strong>{l.m > 20 ? `${fmtDist(l.m)} yürü` : 'Vardın'}</strong><em>{l.toStop ? `${l.toStop.name} durağına` : to}{l.m > 20 && ` · ${l.min} dk`}</em></div>
      </li>
    )
  }
  const on = l.trip.stops[l.from], off = l.trip.stops[l.to]
  return (
    <li className="s-ride" style={{ '--line': l.trip.line.color } as CSSProperties}><Bus aria-hidden />
      <div>
        <a href={`#/durak/${on.id}`}><strong>{hhmm(l.start)} · {on.name}</strong><em>{on.id} numaralı duraktan bin{wait !== null && `, ${wait} dk bekle`}</em></a>
        <a className="s-line" href={`#/hat/${l.trip.line.code}/${l.trip.dir}?durak=${on.id}`}><Plate line={l.trip.line} /><em>{l.trip.head}<br />{l.to - l.from} durak, {duration(l.end - l.start)}</em></a>
        <a href={`#/durak/${off.id}`}><strong>{hhmm(l.end)} · {off.name}</strong><em><LogOut aria-hidden /> Burada in</em></a>
      </div>
    </li>
  )
}
