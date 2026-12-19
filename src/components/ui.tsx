import { ArrowLeft, Bell, BellRing, Footprints, MapPin, Search as SearchIcon, X } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { back, go, useApp } from '../lib/app'
import { fmtDist } from '../lib/geo'
import type { Arrival } from '../lib/live'
import type { Line, Stop } from '../lib/network'
import type { Hit, Place } from '../lib/search'
import { update, useStore } from '../lib/store'
import { hhmm } from '../lib/time'

export const Plate = ({ line, size = '' }: { line: Line; size?: '' | 'sm' | 'lg' }) => (
  <span className={`plate ${size}`} style={{ background: line.color }}>{line.code}</span>
)

export function Header({ title, sub, children, home }: { title: ReactNode; sub?: ReactNode; children?: ReactNode; home?: boolean }) {
  return (
    <header className="head">
      {!home && <button className="icon" onClick={back} aria-label="Geri"><ArrowLeft /></button>}
      <div className="head-text"><h1>{title}</h1>{sub && <p>{sub}</p>}</div>
      {children}
    </header>
  )
}

/** Otobüs tabelası: kalan dakika ya da saat */
export function Board({ wait, at }: { wait: number; at: number }) {
  const m = Math.round(wait)
  return (
    <span className={`board ${m <= 3 ? 'soon' : ''}`}>
      {m < 1 ? <b>Şimdi</b> : m < 60 ? <><b>{m}</b><small>dk</small></> : <b>{hhmm(at)}</b>}
    </span>
  )
}

export function ArrivalRow({ a, stop, compact }: { a: Arrival; stop: Stop; compact?: boolean }) {
  const { now } = useApp()
  const { track } = useStore()
  const { trip } = a.call
  const on = track?.stopId === stop.id && track.code === trip.line.code && track.dir === trip.dir && track.date === now.date && track.dep === a.dep
  const status = a.started ? (a.stopsAway ? `${a.stopsAway} durak uzakta` : 'Durağa geliyor') : `${hhmm(a.dep)} kalkışlı, yola çıkmadı`
  return (
    <li className="row arrival">
      <button className="row-main" onClick={() => go(`/hat/${trip.line.code}/${trip.dir}?durak=${stop.id}`)}>
        <Plate line={trip.line} />
        <span className="grow">
          <strong>{trip.head}</strong>
          <em className={a.started ? 'moving' : ''}>{status}</em>
          {!compact && a.later.length > 0 && <em>Sonra {a.later.map(hhmm).join(', ')}</em>}
        </span>
        <Board wait={a.wait} at={a.at} />
      </button>
      {!compact && (
        <button className={`icon ${on ? 'on' : ''}`} aria-pressed={on} aria-label={on ? 'Takibi bırak' : `${trip.line.code} numarayı takip et`} title={on ? 'Takibi bırak' : 'Takip et, yaklaşınca haber ver'}
          onClick={() => {
            if (on) return update({ track: undefined })
            update({ track: { stopId: stop.id, code: trip.line.code, dir: trip.dir, date: now.date, dep: a.dep } })
            if ('Notification' in window && Notification.permission === 'default') void Notification.requestPermission()
          }}>{on ? <BellRing /> : <Bell />}</button>
      )}
    </li>
  )
}

const KINDS: Record<string, string> = {
  mahalle: 'Mahalle / köy', saglik: 'Sağlık', universite: 'Üniversite / yurt', otogar: 'Otogar', avm: 'AVM', kultur: 'Kültür', kurum: 'Kurum', okul: 'Okul',
  park: 'Park / spor', cami: 'Cami', eczane: 'Eczane', market: 'Market', sokak: 'Cadde / sokak', yer: 'Yer',
}
const placeSub = (p: Place) => [KINDS[p.kind], p.hood].filter(Boolean).join(' · ')
export const stopSub = (s: Stop) => {
  const c = s.calls.find((x) => x.pos < x.trip.stops.length - 1)
  return `${s.id} · ${c ? `sonraki durak ${c.trip.stops[c.pos + 1].name}` : 'son durak'}`
}
export const uniqueLines = (s: Stop) => [...new Set(s.calls.map((c) => c.trip.line))]

export function HitRow({ hit, onPick, dist }: { hit: Hit; onPick: (h: Hit) => void; dist?: number }) {
  const lines = hit.type === 'stop' ? uniqueLines(hit.stop) : []
  return (
    <li>
      <button className="row row-main" onClick={() => onPick(hit)}>
        {hit.type === 'line' ? <Plate line={hit.line} /> : hit.type === 'stop' ? <span className="dot-stop" aria-hidden /> : <MapPin className="lead" aria-hidden />}
        <span className="grow">
          <strong>{hit.type === 'line' ? hit.line.name : hit.type === 'stop' ? hit.stop.name : hit.place.name}</strong>
          <em>{hit.type === 'line' ? 'Hat' : hit.type === 'stop' ? stopSub(hit.stop) : placeSub(hit.place)}</em>
          {lines.length > 0 && <span className="plates">{lines.slice(0, 8).map((l) => <Plate key={l.code} line={l} size="sm" />)}{lines.length > 8 && <small>+{lines.length - 8}</small>}</span>}
        </span>
        {dist !== undefined && <span className="dist"><Footprints aria-hidden />{fmtDist(dist)}</span>}
      </button>
    </li>
  )
}

export function SearchField({ value, onChange, placeholder, autoFocus, label }: { value: string; onChange: (v: string) => void; placeholder: string; autoFocus?: boolean; label: string }) {
  const [num, setNum] = useState(false)
  return (
    <div className="field">
      <SearchIcon aria-hidden />
      <input key={String(num)} aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} autoFocus={autoFocus || num}
        inputMode={num ? 'numeric' : 'search'} autoComplete="off" spellCheck={false} enterKeyHint="search" />
      {value && <button className="icon" onClick={() => onChange('')} aria-label="Temizle"><X /></button>}
      <button className={`num ${num ? 'on' : ''}`} aria-pressed={num} onClick={() => setNum(!num)} title="Sayı klavyesi">123</button>
    </div>
  )
}

export const Empty = ({ title, children }: { title: string; children?: ReactNode }) => <div className="empty"><strong>{title}</strong>{children}</div>
export const Note = ({ children }: { children: ReactNode }) => <p className="note">{children}</p>
