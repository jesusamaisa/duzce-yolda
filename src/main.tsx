import '@fontsource-variable/overpass'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { startDevice } from './lib/device'
import { buildNetwork } from './lib/network'
import { makeIndex, type Place } from './lib/search'
import './styles.css'

const root = createRoot(document.getElementById('root')!)
const get = async (f: string) => {
  const r = await fetch(`data/${f}.json`)
  if (!r.ok) throw new Error(String(r.status))
  return r.json()
}

async function start() {
  root.render(<div className="splash">Hatlar yükleniyor…</div>)
  try {
    const [raw, places] = await Promise.all([get('network'), get('places')])
    const net = buildNetwork(raw)
    const find = makeIndex(net, places.map(([name, kind, hood, lat, lon]: [string, string, string, number, number]): Place => ({ name, kind, hood, ll: [lat, lon] })))
    root.render(<StrictMode><App net={net} find={find} /></StrictMode>)
  } catch {
    root.render(<div className="splash"><p>Hat bilgileri yüklenemedi. Bağlantını kontrol edip tekrar dene.</p><button className="btn" onClick={start}>Tekrar dene</button></div>)
  }
}
void start()
void startDevice()
