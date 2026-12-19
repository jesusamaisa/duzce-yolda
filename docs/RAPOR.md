# Düzce Yolda 0.3.0: uygulama raporu

18 Aralık 2026

## Özet

Düzce Yolda artık hem web sitesi hem Android uygulaması. İkisi aynı koddan çıkıyor ve aynı ekranları gösteriyor. Android'de uygulama soğuk açılışta ortanca **858 ms** içinde geliyor ve harita 48 otobüsle **59 kare/saniye** çiziliyor. En zayıf yan, webin yavaş bir telefondaki ilk açılışı: Lighthouse telefon performansı **60/100**.

Android ölçümleri emülatörde alındı. Gerçek bir telefonda ne deneme ne ölçüm yapıldı.

## Neler yenilendi

| Sürüm | Eklenenler |
|---|---|
| **0.3.0** | Android uygulaması ve imzalı APK; uygulama kapalıyken takip bildirimi; geri tuşu, açılış ekranı ve durum çubuğu uyumu; klavye açıkken arama düzeltmesi; ölçüm betikleri |
| **0.2.0** | Haritada hareket eden otobüsler, otobüs izleme, Duraklar sekmesi, Kentkart ekranı, dolum noktaları |
| **0.1.0** | Hatlar, duraklar, saatler, yol tarifi, arama, favoriler, koyu tema, çevrimdışı web |

Ayrıntılar [CHANGELOG.md](../CHANGELOG.md) içinde.

## Kullanılan teknolojiler

| İş | Araç |
|---|---|
| Arayüz | React 19, TypeScript 7, Vite 8 |
| Harita | MapLibre GL 6, OpenFreeMap |
| Yol tarifi | RAPTOR algoritması, projeye özel yazıldı |
| Android | Capacitor 8, Gradle 8.14, R8 ile küçültme |
| Test | Vitest 5 |
| Ölçüm | Node.js, Chrome, Lighthouse 12.8.2, adb |

## Veri

| Parametre | Değer |
|---|---|
| Hat / yön | 49 / 98 |
| Durak | 1.228 |
| Aranabilir yer | 2.612 |
| Sefer: hafta içi / cumartesi / pazar | 2.511 / 2.011 / 1.699 |
| Hafta içi yoldaki otobüs: 08.00 / 12.00 / 18.00 / 22.00 | 149 / 141 / 157 / 65 |
| Tarifenin geçerlilik sonu | 31 Aralık 2026 |

Yoldaki otobüs sayısı tarifeden hesaplanır.

## Ölçüm koşulları

| Parametre | Değer |
|---|---|
| Bilgisayar | 13th Gen Intel(R) Core(TM) i5-13500H, 32 GB bellek, Windows 11, Node v22.15.0 |
| Tarayıcı | Chrome/159.0.8154.59, görünmez pencere, yerel sunucu, gzip |
| Bilgisayar profili | 1366×768, ağ ve işlemci kısıtı yok |
| Telefon, 4G | 412×915, işlemci 4 kat yavaş, 9 Mb/sn, 60 ms gecikme |
| Telefon, yavaş 4G | 412×915, işlemci 4 kat yavaş, 1,6 Mb/sn, 150 ms gecikme |
| Android | Android 16 emülatörü (x86_64), 1080×2400, WebView 133, 4 GB bellek |

**Ortanca**, ölçümlerin ortasındaki değerdir. **p95**, ölçümlerin %95'inin altında kaldığı değerdir. Süreler milisaniyedir. Telefon profilleri gerçek telefon değil, bilgisayarda yavaşlatılmış Chrome'dur.

## Hesaplama hızı

| İş | Ortalama | Ortanca | p95 | En uzun | Deneme |
|---|---|---|---|---|---|
| Tarife verisinden ulaşım ağını kurma | 4,8 | 4,1 | 11,1 | 17,1 | 30 |
| Arama dizinini kurma | 8,7 | 8,1 | 14,4 | 20,5 | 30 |
| Bir yol tarifi (en çok 2 aktarma) | 9,7 | 10,1 | 14,8 | 43,8 | 2000 |
| Bir arama | 1,8 | 1,6 | 2,4 | 10,3 | 2000 |
| Bir durağın sıradaki otobüsleri | 0,005 | 0,003 | 0,015 | 0,533 | 5000 |
| Yoldaki bütün otobüslerin yeri | 0,199 | 0,173 | 0,331 | 4,054 | 2000 |

Rastgele 2.000 yol tarifinin 1.991 tanesinde yol bulundu: 961 aktarmasız, 929 bir aktarmalı, 101 iki aktarmalı.

## Web

### Boyut

| Parametre | Değer |
|---|---|
| İlk açılışta inen uygulama ve tarife | 641 KB |
| İlk açılışta inen harita, bilgisayar / telefon | 299 / 268 KB |
| Harita kütüphanesi, gzip | 443 KB |
| Uygulamanın kendi kodu, gzip | 91 KB |
| Tarife verisi, gzip | 117 KB |

### Açılış

| Profil | Ekran hazır, ortanca | Otobüsler haritada, ortanca | Otobüsler, p95 | LCP, ortanca | Ziyaret |
|---|---|---|---|---|---|
| Bilgisayar | 173 | 914 | 1.009 | 216 | ilk |
| Bilgisayar | 102 | 480 | 502 | 124 | tekrar |
| Telefon, 4G | 886 | 2.044 | 2.517 | 1.028 | ilk |
| Telefon, 4G | 417 | 1.279 | 1.337 | 532 | tekrar |
| Telefon, yavaş 4G | 2.595 | 4.979 | 5.806 | 2.828 | ilk |
| Telefon, yavaş 4G | 680 | 1.987 | 2.722 | 888 | tekrar |

Her satır 10 deneme. İlk ziyarette önbellek boştur.

### Lighthouse

| Ölçüt | Telefon | Bilgisayar |
|---|---|---|
| Performans | 60 | 99 |
| Erişilebilirlik | 100 | 95 |
| İyi uygulamalar | 100 | 100 |
| Arama motoru uyumu | 100 | 100 |
| İlk içerik (FCP) | 1.570 ms | 382 ms |
| En büyük içerik (LCP) | 4.360 ms | 925 ms |
| Ana iş parçacığı meşgul (TBT) | 1.228 ms | 41 ms |
| Düzen kayması (CLS) | 0 | 0 |

Üç koşunun ortancası. Telefon performansı aynı gün alınan kısa bir denemede 74 çıkmıştı; puan makinenin yüküne göre oynuyor.

## Android

| Ölçüt | Ortalama | Ortanca | p95 | En uzun | Deneme |
|---|---|---|---|---|---|
| Soğuk açılış | 851 | 858 | 931 | 931 | 15 |
| Arka plandan dönüş | 186 | 188 | 232 | 232 | 14 |
| Sayfa içinde: ekran hazır | 184 | 185 | 262 | 262 | 15 |
| Sayfa içinde: otobüsler haritada | 746 | 752 | 847 | 847 | 15 |

| Parametre | Değer |
|---|---|
| APK boyutu | 1.737 KB |
| En düşük / hedef Android | 7.0 (API 24) / 16 (API 36) |
| Bellek: uygulama süreci + sayfa süreci | 84 + 166 MB |
| Ana sayfa açıkken uygulama sürecinin işlemci kullanımı | Tek çekirdeğin %27 kadarı |
| 300 sayfa geçişinden önce ve sonra JavaScript belleği | 17,4 → 17,4 MB, sızıntı yok |

## Sayfa geçişleri

Dokunuştan yeni ekranın çizilmesine kadar, ortanca / p95, ms. Her hücre 20 deneme.

| Ekran | Bilgisayar | Telefon profili | Android |
|---|---|---|---|
| Ana sayfa | 25 / 37 | 160 / 181 | 132 / 146 |
| Duraklar | 22 / 51 | 200 / 387 | 76 / 375 |
| Durak 10591 | 15 / 9.324 | 127 / 291 | 122 / 263 |
| Hatlar | 24 / 51 | 195 / 289 | 77 / 305 |
| Hat 7 | 21 / 38 | 161 / 264 | 112 / 157 |
| Yol tarifi sonucu | 42 / 158 | 323 / 750 | 91 / 198 |
| Favoriler | 9 / 20 | 108 / 156 | 40 / 216 |
| Kentkart | 13 / 42 | 49 / 86 | 23 / 42 |
| Dolum noktaları | 19 / 29 | 138 / 231 | 125 / 154 |
| Menü | 10 / 33 | 114 / 138 | 47 / 102 |

Bilgisayarda "Durak 10591" için tek bir 9.324 ms'lik değer var. Ardından yapılan 1200 geçişte en uzunu 109 ms oldu ve sıçrama tekrarlanmadı; bu yüzden uygulamaya değil, makinenin o anki duraksamasına bağlıyoruz. Değer ham sonuçlarda duruyor.

## Harita akıcılığı

| Yer | Otobüs | Kare/saniye | p95 kare, ms | En uzun kare, ms |
|---|---|---|---|---|
| Bilgisayar, ana sayfa | 43 | 140 | 8,0 | 32,5 |
| Bilgisayar, Hat 7 | 5 | 142 | 7,4 | 14,0 |
| Telefon profili, ana sayfa | 38 | 130 | 13,7 | 45,3 |
| Telefon profili, Hat 7 | 5 | 139 | 11,0 | 16,6 |
| Android, ana sayfa | 48 | 59 | 26,5 | 50,7 |
| Android, Hat 7 | 5 | 58 | 29,3 | 60,8 |

Android satırları 5 koşunun ortancasıdır.

## Denenenler

**Testler:** 15/15 geçti. Biri, 60 rastgele yolculukta en erken varışı bağımsız yazılmış ikinci bir hesapla karşılaştırıyor.

**Emülatörde elle denenenler, hepsi çalıştı:**

- konum izni ve en yakın duraklar
- takip ve otobüs durağa 3 dakika kala bildirim; uygulama kapalıyken de geldi
- bildirime dokununca durağın açılması
- geri tuşu, klavye açıkken arama, koyu tema
- uçak modunda açılış, saatler ve duraklar
- Kentkart numarası ekleme ve kopyalama; Kentkart, telefon ve web bağlantıları

<img src="ekran/android-bildirim.webp" width="420" alt="Takip bildirimi: 28 yaklaşıyor">

**Denenmeyenler:** gerçek telefon, gerçek GPS, eski Android sürümleri, iPhone, Play Store yayını.

## Zayıf yanlar

1. **Yavaş telefonda webin ilk açılışı ağır.** Asıl yük harita kütüphanesi. Yavaş 4G'de otobüsler ilk ziyarette 5,0 saniyede, sonraki ziyarette 2,0 saniyede geliyor. Android uygulamasında kod telefonun içinde olduğu için bu indirme yok.
2. **Canlı GPS yok.** Otobüs gecikirse uygulama bunu bilemez.
3. **Tarife 31 Aralık 2026'da bitiyor.** Sonrası için veri yenilenip yeni sürüm çıkarılmalı.
4. **Bilgisayar görünümünde renk karşıtlığı** Lighthouse'un sınırını bir yerde geçemiyor (erişilebilirlik 95).
5. **npm audit 4 orta düzey uyarı veriyor.** Dördü de yalnızca derleme sırasında kullanılan çevrimdışı web eklentisinden (`vite-plugin-pwa`) geliyor.

## Ölçümlerin güvenilirliği

- Ölçüm sırasında bilgisayarda başka programlar da çalışıyordu. Sayılar bu makinedeki günlük kullanımı gösterir, en iyi durumu değil.
- Android ölçümü dört kez tamamlandı; soğuk açılış ortancası 729, 1156, 1423 ve 858 ms çıktı. İlkinde izin penceresi ekranın üstündeydi. Üçüncüsünde, bir saattir açık duran 2 GB bellekli emülatör tıkanmıştı (harita 8–14 kare/saniyeye düştü). Rapordaki değerler, 4 GB bellekle yeniden başlatılan emülatördeki son koşudur.
- Ham sonuçlar [`olcum/sonuclar/`](../olcum/sonuclar) içinde.

## Ölçümü tekrarlama

```
npm run olcum                                            # hesaplama hızı
npm run build
npm i --no-save puppeteer-core lighthouse
node olcum/web.mjs                                       # web, yaklaşık 15 dakika
node olcum/android.mjs yayin.apk olcum.apk               # Android, bağlı cihaz ister
```

Android betiği iki APK ister: yayın sürümü ve `capacitor.config.json` içindeki `android` bölümüne `"webContentsDebuggingEnabled": true` eklenerek derlenmiş ölçüm sürümü. Gerçek telefonda da aynı betik çalışır.
