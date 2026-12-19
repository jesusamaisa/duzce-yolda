import { AttributionControl, LngLatBounds, Map as GLMap, Marker, NavigationControl, setWorkerUrl, type GeoJSONSource } from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
import { useEffect, useRef, useState } from 'react'
import { go, type Scene } from '../lib/app'
import { busKey, vehicleAt, type Vehicle } from '../lib/live'
import { nowTR } from '../lib/time'
import BusCard from './BusCard'
import type * as GeoJSON from 'geojson'
import { headingAt, type LL } from '../lib/geo'
import type { Network } from '../lib/network'

setWorkerUrl(workerUrl)

const STYLE = { light: 'https://tiles.openfreemap.org/styles/positron', dark: 'https://tiles.openfreemap.org/styles/dark' }
const lngLat = ([lat, lon]: LL): [number, number] => [lon, lat]
type FC = GeoJSON.FeatureCollection
const fc = (features: GeoJSON.Feature[]): FC => ({ type: 'FeatureCollection', features })

/** Hazır koyu stil neredeyse simsiyah: yollar ve yer adları okunacak kadar açılır. */
function nightPaint(m: GLMap) {
  for (const { id, type } of m.getStyle().layers) {
    if (type === 'background') m.setPaintProperty(id, 'background-color', '#14211e')
    else if (type === 'fill') {
      if (id === 'landcover_wood') m.setPaintProperty(id, 'fill-pattern', undefined)
      m.setPaintProperty(id, 'fill-color', /water/.test(id) ? '#1d3a45' : /wood|park/.test(id) ? '#1a2f28' : /building/.test(id) ? '#1d2d29' : '#172622')
    } else if (type === 'line') {
      m.setPaintProperty(id, 'line-color', /waterway/.test(id) ? '#1d3a45' : /casing/.test(id) ? '#14211e' : /motorway|major/.test(id) ? '#4a635c' : /boundary/.test(id) ? '#3b524b' : '#2f443e')
    } else if (type === 'symbol' && !/oneway/.test(id)) {
      m.setPaintProperty(id, 'text-color', /highway/.test(id) ? '#8ea39c' : '#b4c6c0')
      m.setPaintProperty(id, 'text-halo-color', '#14211e')
    }
  }
}

const BUS = '<svg viewBox="0 0 24 24" fill="currentColor" fill-rule="evenodd" aria-hidden="true"><path d="M12 2C7.6 2 4.5 2.8 4.5 5v12.2c0 .7.4 1.3 1 1.6v1.7c0 .6.5 1 1 1H8c.6 0 1-.4 1-1V19h6v1.5c0 .6.4 1 1 1h1.5c.5 0 1-.4 1-1v-1.7c.6-.3 1-.9 1-1.6V5c0-2.2-3.1-3-7.5-3ZM6.7 7h10.6v5.6H6.7V7Zm1.1 8a1.3 1.3 0 1 1 0 2.6 1.3 1.3 0 0 1 0-2.6Zm8.4 0a1.3 1.3 0 1 1 0 2.6 1.3 1.3 0 0 1 0-2.6Z"/></svg>'

interface Bus { v: Vehicle; marker: Marker; el: HTMLElement; arrow: HTMLElement }
function makeBus(v: Vehicle, mini: boolean, onClick: () => void) {
  const el = document.createElement('button')
  el.className = `mk-bus ${mini ? 'mini' : ''}`
  el.style.setProperty('--line', v.trip.line.color)
  el.setAttribute('aria-label', `${v.trip.line.code} numaralı otobüs, ${v.trip.head}`)
  el.innerHTML = `<i class="dir"></i><span class="disc">${mini ? '' : BUS}</span><b></b>`
  el.querySelector('b')!.textContent = v.trip.line.code
  el.addEventListener('click', (e) => { e.stopPropagation(); onClick() })
  return { el, arrow: el.querySelector<HTMLElement>('.dir')!, marker: new Marker({ element: el, subpixelPositioning: true }) }
}

interface Props { net: Network; scene: Scene; theme: 'light' | 'dark'; bus: string | null; setBus: (k: string | null) => void }
export default function MapView({ net, scene, theme, bus, setBus }: Props) {
  const box = useRef<HTMLDivElement>(null)
  const map = useRef<GLMap>(null)
  const latest = useRef(scene)
  const markers = useRef<Marker[]>([])
  const buses = useRef(new Map<string, Bus>())
  const clock = useRef({ min: 0, at: 0 })
  const chosen = useRef({ key: bus, follow: true })
  const fitted = useRef('')
  const [ready, setReady] = useState(0)
  const [failed, setFailed] = useState(false)
  latest.current = scene

  useEffect(() => {
    let m: GLMap
    try {
      m = new GLMap({ container: box.current!, style: STYLE[theme], center: [31.163, 40.852], zoom: 11.6, attributionControl: false, dragRotate: false, pitchWithRotate: false })
    } catch { setFailed(true); return }
    map.current = m
    m.touchZoomRotate.disableRotation()
    m.addControl(new AttributionControl({ compact: true }), 'bottom-left')
    m.addControl(new NavigationControl({ showCompass: false }), 'bottom-right')
    if (matchMedia('(max-width: 899px)').matches) m.once('idle', () => box.current?.querySelector('.maplibregl-ctrl-attrib')?.classList.remove('maplibregl-compact-show'))
    m.on('style.load', () => {
      if (theme === 'dark') nightPaint(m)
      const empty = { type: 'geojson' as const, data: fc([]) }
      for (const id of ['paths', 'all', 'stops']) m.addSource(id, empty)
      const ink = theme === 'dark' ? '#0C1513' : '#ffffff'
      m.addLayer({ id: 'casing', type: 'line', source: 'paths', filter: ['!', ['get', 'dashed']], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': ink, 'line-width': ['+', ['get', 'width'], 3], 'line-opacity': ['case', ['<', ['get', 'opacity'], 1], 0, 0.9] } })
      m.addLayer({ id: 'paths', type: 'line', source: 'paths', filter: ['!', ['get', 'dashed']], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': ['get', 'color'], 'line-width': ['get', 'width'], 'line-opacity': ['get', 'opacity'] } })
      m.addLayer({ id: 'walks', type: 'line', source: 'paths', filter: ['get', 'dashed'], paint: { 'line-color': ['get', 'color'], 'line-width': ['get', 'width'], 'line-dasharray': [1, 1.2] } })
      m.addLayer({ id: 'all', type: 'circle', source: 'all', minzoom: 13.2, paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 13, 2.5, 16, 6], 'circle-color': theme === 'dark' ? '#8FB5AA' : '#0B5D4E', 'circle-stroke-color': ink, 'circle-stroke-width': 1.5 } })
      m.addLayer({ id: 'stops', type: 'circle', source: 'stops', paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 11, 2.5, 14, 6, 16, 9], 'circle-color': '#ffffff', 'circle-stroke-color': ['get', 'color'], 'circle-stroke-width': ['interpolate', ['linear'], ['zoom'], 11, 1.5, 14, 3] } })
      m.addLayer({ id: 'labels', type: 'symbol', source: 'stops', minzoom: 13.8, layout: { 'text-field': ['get', 'label'], 'text-font': ['Noto Sans Regular'], 'text-size': 12, 'text-offset': [0.9, 0], 'text-anchor': 'left', 'text-optional': true }, paint: { 'text-color': theme === 'dark' ? '#E8F0ED' : '#10241F', 'text-halo-color': ink, 'text-halo-width': 1.6 } })
      ;(m.getSource('all') as GeoJSONSource).setData(fc(net.stops.map((s) => ({ type: 'Feature', properties: { id: s.id }, geometry: { type: 'Point', coordinates: lngLat(s.ll) } }))))
      setReady((r) => r + 1)
    })
    m.on('click', (e) => {
      const pick = latest.current.onPick
      if (pick) return pick([e.lngLat.lat, e.lngLat.lng])
      const r = 10, f = m.queryRenderedFeatures([[e.point.x - r, e.point.y - r], [e.point.x + r, e.point.y + r]], { layers: ['stops', 'all'] })[0]
      if (f) go(`/durak/${f.properties.id}`)
    })
    for (const l of ['stops', 'all']) {
      m.on('mouseenter', l, () => (m.getCanvas().style.cursor = 'pointer'))
      m.on('mouseleave', l, () => (m.getCanvas().style.cursor = ''))
    }
    m.on('dragstart', () => { chosen.current.follow = false })
    const ro = new ResizeObserver(() => m.resize())
    ro.observe(box.current!)
    return () => { ro.disconnect(); markers.current = []; buses.current.clear(); m.remove(); map.current = null; fitted.current = '' }
  }, [net, theme])

  useEffect(() => {
    const m = map.current
    if (!m || !ready || !m.getSource('paths')) return
    ;(m.getSource('paths') as GeoJSONSource).setData(fc((scene.paths ?? []).map((p) => ({ type: 'Feature', properties: { color: p.color, width: p.width ?? 5, opacity: p.opacity ?? 1, dashed: !!p.dashed }, geometry: { type: 'LineString', coordinates: p.pts.map(lngLat) } }))))
    ;(m.getSource('stops') as GeoJSONSource).setData(fc((scene.stops ?? []).map((s) => ({ type: 'Feature', properties: { id: s.stop.id, color: s.color, label: s.label ?? '' }, geometry: { type: 'Point', coordinates: lngLat(s.stop.ll) } }))))
    m.getCanvas().classList.toggle('picking', !!scene.onPick)
    markers.current.forEach((x) => x.remove())
    markers.current = [
      ...(scene.points ?? []).map((p) => {
        const el = document.createElement('button')
        el.className = 'mk-top'
        el.setAttribute('aria-label', `${p.name} dolum noktası`)
        el.title = p.name
        el.textContent = '₺'
        el.addEventListener('click', (e) => { e.stopPropagation(); go(p.go) })
        return new Marker({ element: el }).setLngLat(lngLat(p.ll)).addTo(m)
      }),
      ...(scene.pins ?? []).map((p) => {
        const el = document.createElement('div')
        el.className = `mk-pin mk-${p.kind}`
        return new Marker({ element: el, anchor: p.kind === 'me' ? 'center' : 'bottom' }).setLngLat(lngLat(p.ll)).addTo(m)
      }),
    ]
    // Otobüsler kalıcıdır: sahne tazelenince silinip yeniden çizilmez, yalnızca gelen/giden araç değişir
    clock.current = { min: nowTR().min, at: performance.now() }
    const live = new Map((scene.vehicles ?? []).map((v) => [`${busKey(v)}${scene.mini ? 'm' : ''}`, v]))
    for (const [k, b] of buses.current) if (!live.has(k)) { b.marker.remove(); buses.current.delete(k) }
    for (const [k, v] of live) {
      if (buses.current.has(k)) continue
      const b = { v, ...makeBus(v, !!scene.mini, () => setBus(busKey(v))) }
      b.marker.setLngLat(lngLat(v.ll)).addTo(m)
      b.arrow.style.transform = `rotate(${headingAt(v.trip.path, v.m)}deg)`
      buses.current.set(k, b)
    }
    if (fitted.current !== scene.key && scene.fit?.length) {
      const first = !fitted.current
      fitted.current = scene.key
      const b = new LngLatBounds()
      scene.fit.forEach((p) => b.extend(lngLat(p)))
      const { clientWidth: w, clientHeight: h } = box.current!
      const pad = Math.min(w, h) * 0.12
      const calm = first || matchMedia('(prefers-reduced-motion: reduce)').matches
      m.fitBounds(b, { padding: { top: pad, left: pad, right: pad, bottom: pad + (w < 900 ? 22 : 0) }, maxZoom: 15.5, duration: calm ? 0 : 600 })
    }
  }, [scene, ready])

  // Araçlar tarifedeki iki durak saati arasında kesintisiz ilerler
  useEffect(() => {
    let id = 0, last = 0
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
    const tick = (t: number) => {
      id = requestAnimationFrame(tick)
      const m = map.current, n = buses.current.size
      if (!m || !n || t - last < (calm ? 1000 : n > 25 ? 250 : 33)) return
      last = t
      const min = clock.current.min + (performance.now() - clock.current.at) / 60000
      for (const b of buses.current.values()) {
        const v = vehicleAt(b.v.trip, b.v.dep, min)
        if (!v) continue // son durağa vardı; sonraki tazelemede kalkar
        b.v = v
        b.marker.setLngLat(lngLat(v.ll))
        b.arrow.style.transform = `rotate(${headingAt(v.trip.path, v.m)}deg)`
        if (chosen.current.follow && busKey(v) === chosen.current.key && !m.isMoving()) m.setCenter(lngLat(v.ll))
      }
    }
    id = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(id)
  }, [])

  // Seçilen aracı öne çıkar ve kamerayla izle
  useEffect(() => {
    chosen.current = { key: bus, follow: true }
    for (const b of buses.current.values()) b.el.classList.toggle('on', busKey(b.v) === bus)
    const m = map.current, b = [...buses.current.values()].find((x) => busKey(x.v) === bus)
    if (!m || !b) return
    m.easeTo({ center: lngLat(b.v.ll), zoom: Math.max(m.getZoom(), 14.6), padding: { top: 96, bottom: 0, left: 0, right: 0 }, duration: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 700 })
    return () => { m.setPadding({ top: 0, bottom: 0, left: 0, right: 0 }) }
  }, [bus, ready])

  return (
    <div className="map" aria-label="Harita" role="region">
      <div className="map-box" ref={box} />
      {failed && <p className="map-fail">Harita bu tarayıcıda açılamadı. Saatler ve yol tarifi haritasız da çalışır.</p>}
      {bus && <BusCard net={net} bus={bus} onClose={() => setBus(null)} />}
    </div>
  )
}
