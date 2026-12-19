import { ChevronRight, CreditCard, ExternalLink, Megaphone, PackageSearch, Phone, Pill, Store } from 'lucide-react'
import { Header } from '../components/ui'
import { useApp } from '../lib/app'
import { update, useStore } from '../lib/store'
import { CALL_CENTER } from '../lib/topup'

const LINKS = [
  [Megaphone, 'Hat ve sefer duyuruları', 'Düzce Ulaşım', 'https://duzceulasim.com/blog'],
  [PackageSearch, 'Kayıp eşya', 'Düzce Ulaşım', 'https://duzceulasim.com/kayip-esyalar'],
  [Megaphone, 'Belediye duyuruları', 'Düzce Belediyesi', 'https://www.duzce.bel.tr/duyurular'],
  [Pill, 'Nöbetçi eczaneler', 'Düzce Belediyesi', 'https://www.duzce.bel.tr/nobetci-eczaneler'],
] as const
const PHONES = [['Acil çağrı', '112'], ['Düzce Ulaşım', CALL_CENTER], ['Belediye', '153'], ['Belediye santral', '0380 524 58 21']]
const THEMES = [[undefined, 'Cihaza göre'], ['light', 'Açık'], ['dark', 'Koyu']] as const

export default function MenuPage() {
  const { net } = useApp()
  const { theme } = useStore()
  const date = new Intl.DateTimeFormat('tr', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(net.snapshot))
  return (
    <>
      <Header title="Menü" home />
      <section>
        <h2>Görünüm</h2>
        <div className="seg" role="group" aria-label="Tema">{THEMES.map(([v, l]) => <button key={l} aria-pressed={theme === v} onClick={() => update({ theme: v })}>{l}</button>)}</div>
      </section>
      <section>
        <h2>Hizmetler</h2>
        <ul className="list">
          <li><a className="row row-main" href="#/kart"><CreditCard className="lead" aria-hidden /><span className="grow"><strong>Kentkart</strong><em>Kartlarım ve bakiye yükleme</em></span><ChevronRight className="tail" aria-hidden /></a></li>
          <li><a className="row row-main" href="#/dolum"><Store className="lead" aria-hidden /><span className="grow"><strong>Dolum noktaları</strong><em>Sana en yakın cihaz, gişe ve bayi</em></span><ChevronRight className="tail" aria-hidden /></a></li>
          {LINKS.map(([Icon, t, s, href]) => (
          <li key={t}><a className="row row-main" href={href} target="_blank" rel="noreferrer"><Icon className="lead" aria-hidden /><span className="grow"><strong>{t}</strong><em>{s}</em></span><ExternalLink className="tail" aria-hidden /></a></li>
        ))}</ul>
      </section>
      <section>
        <h2>Telefonlar</h2>
        <ul className="list">{PHONES.map(([t, n]) => (
          <li key={n}><a className="row row-main" href={`tel:${n.replace(/ /g, '')}`}><Phone className="lead" aria-hidden /><span className="grow"><strong>{t}</strong></span><b className="tel">{n}</b></a></li>
        ))}</ul>
      </section>
      <section>
        <h2>Veriler hakkında</h2>
        <div className="prose">
          <p>Hat, durak ve sefer saatleri Kentkart / Düzce Belediyesi kayıtlarından, {date} tarihli kk-gtfs açık veri paketiyle gelir. Harita ve yer adları: © OpenStreetMap katkıcıları, OpenFreeMap.</p>
          <p>Kalan dakikalar ve araçların yeri tarifeden hesaplanır. Canlı GPS verisi henüz bağlı değil.</p>
          <p>Sefer saati yayınlanmayan hatlar: {net.inactive.map((l) => l.code).join(', ')}.</p>
          <p>Düzce Yolda bağımsız bir uygulamadır; Düzce Belediyesi ya da Kentkart ile resmî bağı yoktur.</p>
        </div>
      </section>
    </>
  )
}
