import { Footprints, LocateFixed, MapPinned, Navigation, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Header, Note } from '../components/ui'
import { CITY, locate, planLink, useScene, type Route } from '../lib/app'
import { DETOUR, fmtDist, metres, type LL } from '../lib/geo'
import { CALL_CENTER, KIND_NAMES, TOPUPS, type Kind } from '../lib/topup'
import { topupPoints } from './Kart'

const FILTERS: [Kind | '', string][] = [['', 'Tümü'], ['cihaz', '7/24 cihaz'], ['bayi', 'Bayi ve gişe'], ['islem', 'Öğrenci kartı']]

export default function TopUp({ route }: { route: Route }) {
  const sel = route.q.get('nokta')
  const [me, setMe] = useState<LL | null>(null)
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const [pick, setPick] = useState(false)
  const [kind, setKind] = useState<Kind | ''>('')
  const picked = useRef<HTMLLIElement>(null)
  const search = () => {
    setBusy(true); setErr('')
    locate().then(setMe, (e: Error) => setErr(e.message)).finally(() => setBusy(false))
  }
  useEffect(search, [])
  useEffect(() => { picked.current?.scrollIntoView({ block: 'center' }) }, [sel])
  const sorted = useMemo(() => TOPUPS.map((t) => ({ t, m: me && t.ll ? metres(me, t.ll) * DETOUR : undefined }))
    .sort((a, b) => Number(!a.t.ll) - Number(!b.t.ll) || (a.m ?? 0) - (b.m ?? 0)), [me])
  const far = (sorted[0].m ?? 0) > 15000
  const here = far ? null : me
  const list = sorted.filter((x) => !kind || x.t.kind === kind)
  const chosen = TOPUPS.find((t) => t.id === sel)
  useScene(() => ({
    key: `dolum${sel ?? ''}/${here ?? ''}/${kind}`,
    fit: chosen?.ll ? [chosen.ll] : here ? [here, ...list.slice(0, 4).flatMap((x) => (x.t.ll ? [x.t.ll] : []))] : kind ? list.flatMap((x) => (x.t.ll ? [x.t.ll] : [])) : CITY,
    points: topupPoints.filter((p) => list.some((x) => x.t.name === p.name)),
    pins: [...(here ? [{ ll: here, kind: 'me' as const }] : []), ...(chosen?.ll ? [{ ll: chosen.ll, kind: 'to' as const }] : [])],
    onPick: pick ? (ll) => { setMe(ll); setErr(''); setPick(false) } : undefined,
  }), [me, kind, sel, pick])
  if (pick) return <Header title="Neredesin?" sub="Haritada bulunduğun yere dokun" home><button className="icon" onClick={() => setPick(false)} aria-label="Vazgeç"><X /></button></Header>
  return (
    <>
      <Header title="Dolum noktaları" />
      <div className="duo tight">
        <button className="btn ghost" onClick={search} disabled={busy}><LocateFixed aria-hidden />{busy ? 'Aranıyor…' : 'Konumum'}</button>
        <button className="btn ghost" onClick={() => setPick(true)}><MapPinned aria-hidden />Haritadan seç</button>
      </div>
      {!me && err && <p className="hint boxed">{err}</p>}
      <p className="hint boxed warn">Bayi listesi belediyenin 2020 duyurusundan; kapanan ya da yeni açılan yerler olabilir. Gitmeden önce <a href={`tel:${CALL_CENTER.replace(/ /g, '')}`}>{CALL_CENTER}</a> numarasından sor.</p>
      <div className="chips scroll" role="group" aria-label="Türe göre süz">{FILTERS.map(([k, l]) => <button key={k} className="chip" aria-pressed={kind === k} onClick={() => setKind(k)}>{l}</button>)}</div>
      <ul className="list">{list.map(({ t, m }) => (
        <li key={t.id} ref={t.id === sel ? picked : undefined} className={`row ${t.id === sel ? 'picked' : ''}`}>
          <a className="row-main" href={t.ll ? `#/dolum?nokta=${t.id}` : undefined}>
            <span className={`lira ${t.kind}`} aria-hidden>₺</span>
            <span className="grow">
              <strong>{t.name}</strong><em>{t.addr}</em>
              <em>{KIND_NAMES[t.kind]}{t.near === 'sokak' ? ', haritadaki yeri yaklaşık' : t.ll ? '' : ', haritada yeri bulunamadı'}</em>
            </span>
            {m !== undefined && here && <span className="dist"><Footprints aria-hidden />{t.near === 'sokak' && '~'}{fmtDist(m)}</span>}
          </a>
          {t.ll && <a className="icon" href={`#${planLink({ name: t.name, ll: t.ll })}`} aria-label={`${t.name} için yol tarifi`} title="Yol tarifi"><Navigation /></a>}
        </li>
      ))}</ul>
      <Note>Kaynak: Düzce Belediyesi duyuruları (Ağustos ve Eylül 2020, Eylül 2024). Konumlar OpenStreetMap ile eşleştirildi.</Note>
    </>
  )
}
