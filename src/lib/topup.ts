// Kentkart dolum ve kart işlem noktaları. Kaynak: duzce.bel.tr duyuruları (24.08.2020 bayi listesi,
// 08.09.2020 dolum cihazları, 16.09.2024 kampüs noktası). Konumlar OpenStreetMap'ten eşleştirildi.
// near: 'bina' = bina/durak haritada bulundu, 'sokak' = yalnızca sokağı bulundu; ll yoksa yalnızca mahallesi biliniyor.
import type { LL } from './geo'

export type Kind = 'cihaz' | 'islem' | 'bayi'
export interface TopUp { id: string; name: string; addr: string; kind: Kind; ll?: LL; near?: 'bina' | 'sokak' }
export const KIND_NAMES: Record<Kind, string> = { cihaz: 'Dolum cihazı, 7/24', islem: 'Öğrenci kartı ve vize, 08.30–17.30', bayi: 'Dolum bayisi' }

const rows: [Kind, string, string, LL?, ('bina' | 'sokak')?][] = [
  ['cihaz', 'Belediye önü dolum cihazı', 'Düzce Belediyesi merkez binası önü', [40.83867, 31.16179], 'bina'],
  ['cihaz', 'Çamlıevler dolum cihazı', 'Bahçeşehir 3. Bölge, Hicret Cami önündeki durak', [40.86863, 31.22713], 'bina'],
  ['islem', 'Kazım Demir İş Merkezi', 'Cedidiye Mah.', [40.83807, 31.16404], 'bina'],
  ['islem', 'Üniversite Kent Kart noktası', 'Düzce Üniversitesi, Atatürk Kültür Merkezi', [40.90509, 31.17945], 'bina'],
  ['bayi', 'Belediye gişesi, Bahçeşehir', '3. Bölge, Düzpaş önü', [40.86899, 31.2273], 'bina'],
  ['bayi', 'Belediye gişesi, Devlet Hastanesi', 'Hastane önü, Aziziye Mah.', [40.84387, 31.13772], 'sokak'],
  ['bayi', 'Özdemirler Fırın', 'Beyciler Mah. Akçakoca Yolu üzeri No:8', [40.85514, 31.16669], 'bina'],
  ['bayi', 'Halkmar Çay', 'Çay Mah.', [40.83701, 31.14977], 'sokak'],
  ['bayi', 'Halkmar Koçyazı', 'Koçyazı Mah.', [40.8422, 31.18249], 'bina'],
  ['bayi', 'Halkmar Aydınpınar', 'Aydınpınar Cad.', [40.83698, 31.15876], 'sokak'],
  ['bayi', 'Terminal Deniz Büfe', 'Azmimilli Mah. 490. Sok. No:301', [40.82822, 31.16781], 'sokak'],
  ['bayi', 'Serkan Kuruyemiş', 'Cedidiye Mah. Mimar Sinan Cad. Ruhibey Pasajı No:19', [40.83667, 31.16116], 'sokak'],
  ['bayi', 'Düzce Marketim 1', 'Şerefiye Mah. Atatürk Bulvarı No:7', [40.83925, 31.16267], 'sokak'],
  ['bayi', 'Düzce Marketim 2', 'Cedidiye Mah. Bolu Cad. No:42/B', [40.83857, 31.16357], 'sokak'],
  ['bayi', 'Cadde Kuruyemiş', 'Burhaniye Mah. Bolu Cad. A 15 B', [40.83835, 31.16415], 'sokak'],
  ['bayi', 'Çerezcim', 'Nusrettin Mah. Bolu Cad. No:51/D', [40.83665, 31.1689], 'sokak'],
  ['bayi', 'Bizim Büfe', 'Nusrettin Mah. Bolu Cad. No:83/A', [40.83635, 31.16971], 'sokak'],
  ['bayi', 'Erba Ticaret', 'Camikebir Mah. Mareşal Fevzi Çakmak Sok.', [40.83847, 31.15823], 'sokak'],
  ['bayi', 'Fatih Market', 'Çay Mah. Çay Sok. A1', [40.83692, 31.15688], 'sokak'],
  ['bayi', 'Biriktir Market', 'Azmimilli Mah. Aydınpınar Cad. No:113/B', [40.83241, 31.15516], 'sokak'],
  ['bayi', 'Şirin Büfe', 'Kültür Mah. Kuyumcuzade Bulvarı No:96/A', [40.83946, 31.15072], 'sokak'],
  ['bayi', 'Bulvar Büfe', 'Burhaniye Mah. Atatürk Bulvarı No:46', [40.84206, 31.1637], 'sokak'],
  ['bayi', 'Gavruk Kuruyemiş', 'Burhaniye Mah. Atatürk Bulvarı No:74/B', [40.84383, 31.16423], 'sokak'],
  ['bayi', 'Kaya Büfe', 'Camikebir Mah. Hastane Cad.', [40.83924, 31.14268], 'sokak'],
  ['bayi', 'Ailem Market', 'Arapçiftliği Mah. 2968. Sok. No:36/2', [40.86961, 31.14991], 'sokak'],
  ['bayi', 'Gül Market', 'Uzunmustafa Mah.'],
  ['bayi', 'Şen Market', 'Karaca Mah. Yeni Akçakoca Cad.'],
  ['bayi', 'Fıstık Market', 'Aziziye Mah.'],
  ['bayi', 'Bersay Gıda', 'Güzelbahçe Mah. 11 Nolu Büfe No:2'],
  ['bayi', 'Kalender Market', 'Orhangazi Mah. Konuralp'],
]
export const TOPUPS: TopUp[] = rows.map(([kind, name, addr, ll, near], i) => ({ id: String(i + 1), kind, name, addr, ll, near }))

export const CALL_CENTER = '0532 170 76 81' // Düzce Ulaşım A.Ş. (duzceulasim.com)
const PLAY = 'https://play.google.com/store/apps/details?id=kentkart.mobile.cordova', APPLE = 'https://apps.apple.com/tr/app/kentkart/id620440948'
export const kentkartApp = () => (/iPhone|iPad|Macintosh/.test(navigator.userAgent) ? APPLE : PLAY)
