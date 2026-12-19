import { Check, ChevronRight, Copy, ExternalLink, MapPin, Phone, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Header, Note } from '../components/ui'
import { CITY, useScene } from '../lib/app'
import { CARD_LEN, checkCard, formatCard, type Card } from '../lib/card'
import { update, useStore } from '../lib/store'
import { CALL_CENTER, kentkartApp, TOPUPS } from '../lib/topup'

const COLORS = [['#0b5d4e', 'Yeşil'], ['#1f4fa3', 'Mavi'], ['#8a2b6b', 'Mor'], ['#9a4a08', 'Turuncu']]
export const topupPoints = TOPUPS.flatMap((t) => (t.ll ? [{ ll: t.ll, name: t.name, go: `/dolum?nokta=${t.id}` }] : []))

export default function Kart() {
  const { cards } = useStore()
  const [adding, setAdding] = useState(false)
  const [sel, setSel] = useState(0)
  const card: Card | undefined = cards[Math.min(sel, cards.length - 1)]
  useScene(() => ({ key: 'kart', fit: CITY, points: topupPoints }), [])
  return (
    <>
      <Header title="Kentkart" />
      {cards.length > 0 && (
        <ul className="cards">{cards.map((c, i) => (
          <li key={c.no}>
            <button className="kcard" style={{ background: COLORS[c.color][0] }} aria-pressed={c === card && !adding} onClick={() => { setSel(i); setAdding(false) }}>
              <strong>{c.name}</strong><span>{formatCard(c.no)}</span>
            </button>
          </li>
        ))}</ul>
      )}
      {adding || !card ? <AddCard cards={cards} onDone={(i) => { setAdding(false); if (i !== undefined) setSel(i) }} /> : <>
        <Load key={card.no} card={card} onDelete={() => { update({ cards: cards.filter((c) => c !== card) }); setSel(0) }} />
        <button className="btn ghost wide" onClick={() => setAdding(true)}><Plus aria-hidden />Yeni kart ekle</button>
      </>}
      <section>
        <h2>Elden yükleme</h2>
        <ul className="list">
          <li><a className="row row-main" href="#/dolum"><MapPin className="lead" aria-hidden /><span className="grow"><strong>En yakın dolum noktaları</strong><em>{TOPUPS.length} nokta: cihaz, gişe, bayi</em></span><ChevronRight className="tail" aria-hidden /></a></li>
          <li><a className="row row-main" href={`tel:${CALL_CENTER.replace(/ /g, '')}`}><Phone className="lead" aria-hidden /><span className="grow"><strong>Düzce Ulaşım çağrı merkezi</strong><em>{CALL_CENTER}</em></span></a></li>
        </ul>
      </section>
      <Note>Kart numaraların yalnızca bu cihazda saklanır. Bakiye ve ödeme Kentkart'ın kendi uygulamasındadır; Düzce Yolda ödeme almaz.</Note>
    </>
  )
}

function Load({ card, onDelete }: { card: Card; onDelete: () => void }) {
  const [copied, setCopied] = useState(false)
  const [sure, setSure] = useState(false)
  const copy = () => { navigator.clipboard?.writeText(card.no).then(() => setCopied(true), () => setCopied(false)) }
  return (
    <section className="load">
      <h2>{card.name}: bakiye yükle</h2>
      <ol>
        <li><span className="grow">Kart numarasını kopyala<b>{formatCard(card.no)}</b></span><button className="btn ghost" onClick={copy}>{copied ? <Check aria-hidden /> : <Copy aria-hidden />}{copied ? 'Kopyalandı' : 'Kopyala'}</button></li>
        <li><span className="grow">Kentkart uygulamasında Online İşlemler'i aç, numarayı yapıştır ve tutarı seç</span></li>
      </ol>
      <a className="btn wide" href={kentkartApp()} target="_blank" rel="noreferrer" onClick={copy}><ExternalLink aria-hidden />Kentkart'ta bakiye yükle</a>
      {sure
        ? <div className="duo tight gap"><button className="btn ghost danger" onClick={onDelete}>Kartı sil</button><button className="btn ghost" onClick={() => setSure(false)}>Vazgeç</button></div>
        : <button className="more danger" onClick={() => setSure(true)}><Trash2 aria-hidden />Bu kartı uygulamadan sil</button>}
    </section>
  )
}

function AddCard({ cards, onDone }: { cards: Card[]; onDone: (i?: number) => void }) {
  const [name, setName] = useState('')
  const [no, setNo] = useState('') // yalnızca rakamlar
  const [color, setColor] = useState(cards.length % COLORS.length)
  const [err, setErr] = useState('')
  const shown = no.length > CARD_LEN ? no : formatCard(no)
  return (
    <form className="addcard" onSubmit={(e) => {
      e.preventDefault()
      const bad = checkCard(no, cards)
      if (bad) return setErr(bad)
      update({ cards: [...cards, { name: name.trim() || 'Kartım', no, color }] })
      onDone(cards.length)
    }}>
      <div className="kcard" style={{ background: COLORS[color][0] }} aria-hidden><strong>{name.trim() || 'Yeni kart'}</strong><span>{shown || 'XXXXX-XXXXX-X'}</span></div>
      <label>Kart numarası
        <input value={shown} onChange={(e) => { setNo(e.target.value.replace(/\D/g, '').slice(0, 16)); setErr('') }} inputMode="numeric" autoComplete="off" placeholder="Kartın üzerindeki 11 hane" aria-invalid={!!err} aria-describedby="kart-hata" />
      </label>
      <p id="kart-hata" className="error" role="alert">{err}</p>
      <label>Karta ad ver
        <input value={name} onChange={(e) => setName(e.target.value)} maxLength={24} placeholder="Kartım, Annem, Öğrenci…" autoComplete="off" />
      </label>
      <div className="swatches" role="group" aria-label="Kart rengi">{COLORS.map(([c, l], i) => <button key={c} type="button" style={{ background: c }} aria-pressed={color === i} aria-label={l} onClick={() => setColor(i)}>{color === i && <Check aria-hidden />}</button>)}</div>
      <div className="duo tight">
        <button className="btn" type="submit">Kartı ekle</button>
        {cards.length > 0 && <button className="btn ghost" type="button" onClick={() => onDone()}>Vazgeç</button>}
      </div>
    </form>
  )
}
