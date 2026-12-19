// Android uygulamasına özgü işler. Web derlemesinde APP sabit false olduğundan bu dosyadaki eklentiler pakete girmez.
import { back, go } from './app'
import type { Trip } from './network'
import type { Track } from './store'

export const APP = import.meta.env.MODE === 'android'
const ALERT = 1 // aynı anda tek sefer takip edilir
// Modülü döndürür, eklentiyi değil: eklenti nesnesi async işlevden dönerse `then` çağrısı sanılıp sonsuza dek beklenir
const notifications = () => import('@capacitor/local-notifications')

export async function startDevice() {
  if (!APP) return
  const { App } = await import('@capacitor/app')
  void App.addListener('backButton', () => (/^#?\/?$/.test(location.hash) ? App.minimizeApp() : back()))
  const { LocalNotifications } = await notifications()
  void LocalNotifications.addListener('localNotificationActionPerformed', (e) => { if (e.notification.extra?.go) go(e.notification.extra.go) })
}

/** Durum çubuğu simgelerini temaya uydurur */
export async function setBars(theme: 'light' | 'dark') {
  if (!APP) return
  const { SystemBars, SystemBarsStyle } = await import('@capacitor/core')
  await SystemBars.setStyle({ style: theme === 'dark' ? SystemBarsStyle.Dark : SystemBarsStyle.Light })
}

/** Takip edilen otobüs durağa 3 dakika kala, uygulama kapalıyken de haber verir */
export async function setAlert(track: Track, trip: Trip, pos: number) {
  if (!APP) return
  const { LocalNotifications: n } = await notifications()
  if ((await n.requestPermissions()).display !== 'granted') return
  // Tam zamanlı alarm izni bir kez istenir; verilmezse Android bildirimi birkaç dakika geciktirebilir
  const exact = (await n.checkExactNotificationSetting()).exact_alarm === 'granted'
  const ask = !exact && !localStorage.getItem('dy-alarm')
  if (ask) localStorage.setItem('dy-alarm', '1')
  const due = Date.parse(`${track.date}T00:00:00+03:00`) + (track.dep + trip.off[pos] - 3) * 60_000
  await n.schedule({ notifications: [{
    id: ALERT, title: `${track.code} yaklaşıyor`, body: `${trip.stops[pos].name} durağına yaklaşık ${Math.max(0, Math.min(3, Math.round((due - Date.now()) / 60_000) + 3))} dakika`,
    schedule: { at: new Date(Math.max(due, Date.now() + 1000)), allowWhileIdle: true }, isExactNotification: exact || ask, extra: { go: `/durak/${track.stopId}` },
  }] })
}
export async function clearAlert() {
  if (!APP) return
  const { LocalNotifications } = await notifications()
  await LocalNotifications.cancel({ notifications: [{ id: ALERT }] })
}
