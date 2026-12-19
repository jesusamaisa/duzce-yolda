# Düzce Yolda

Düzce şehir içi otobüsleri için durak, hat, saat ve yol tarifi uygulaması. Tek koddan hem **web sitesi** hem **Android uygulaması** çıkar. Sunucusu yoktur; tarife telefonun içindedir ve internet olmadan da çalışır.

<img src="docs/ekran/web-ana.webp" width="820" alt="Web: yoldaki bütün otobüsler">

> Otobüslerin yeri ve kalan dakikalar **tarifeden hesaplanır**, canlı GPS değildir. Bu bağımsız bir projedir; Düzce Belediyesi ya da Kentkart ile resmî bağı yoktur.

## Neler yapar

- **Hareket eden otobüsler:** o saatte yolda olması gereken her otobüs haritada ilerler. Birine dokununca harita onu izler, sıradaki durağı ve kalan süreyi sayar.
- **Duraklar:** en yakın 15 durak, yürüme mesafesi ve sıradaki otobüsler.
- **Nasıl giderim:** en çok iki aktarmalı yol tarifi; en erken, az yürüme ya da az aktarma seçenekleri.
- **Hatlar:** 49 hat, güzergâh, hafta içi, cumartesi ve pazar saatleri.
- **Takip:** Android'de otobüs durağa 3 dakika kala, uygulama kapalıyken de bildirim.
- **Kentkart:** kart numarasını telefonda saklar, bakiye yüklemek için Kentkart uygulamasını açar.
- **Dolum noktaları:** 30 nokta, yakınlığa göre sıralı.
- Favoriler, ev ve iş kısayolları, koyu tema, çevrimdışı kullanım.

## Ekranlar

| Ana sayfa | Duraklar | Durak | Otobüs izleme |
|---|---|---|---|
| <img src="docs/ekran/android-ana.webp" width="200" alt="Ana sayfa"> | <img src="docs/ekran/android-duraklar.webp" width="200" alt="En yakın duraklar"> | <img src="docs/ekran/android-durak.webp" width="200" alt="Durağa gelen otobüsler"> | <img src="docs/ekran/android-izleme.webp" width="200" alt="Otobüsü haritada izleme"> |

| Yol tarifi | Kentkart | Dolum noktaları | Koyu tema |
|---|---|---|---|
| <img src="docs/ekran/android-yol.webp" width="200" alt="Yol tarifi"> | <img src="docs/ekran/android-kart.webp" width="200" alt="Kentkart ekranı, örnek numara"> | <img src="docs/ekran/android-dolum.webp" width="200" alt="Dolum noktaları"> | <img src="docs/ekran/android-koyu-hat.webp" width="200" alt="Koyu temada Hat 7"> |

Görüntülerdeki kart numaraları uydurmadır.

## Android'e kurma

1. [`apk/DuzceYolda-0.3.0.apk`](apk/DuzceYolda-0.3.0.apk) dosyasını telefona indir (1,7 MB).
2. Dosyaya dokun. Telefon sorarsa bu kaynaktan yüklemeye izin ver.
3. En az Android 7.0 ve güncel bir Android System WebView (sürüm 111 ya da üstü) gerekir.

Konum izni yakındaki duraklar için, bildirim izni takip için istenir; ikisi de zorunlu değildir.

SHA-256: `2db22e31273970cb08917723e63ce8c86d06c523766887ae046da533999e00b1`

## Ölçümler

Ortanca değerler. Yöntem, bütün parametreler ve zayıf yanlar [uygulama raporunda](docs/RAPOR.md).

| Ne | Sonuç | Nerede |
|---|---|---|
| Uygulamanın soğuk açılışı | 858 ms | Android 16 emülatörü |
| Arka plandan dönüş | 188 ms | Android 16 emülatörü |
| Sayfa geçişi | 23–132 ms | Android 16 emülatörü |
| Harita akıcılığı, 48 otobüs | 59 kare/sn | Android 16 emülatörü |
| Web, ilk ziyarette kullanılabilir ekran | 173 ms | Bilgisayar |
| Web, ilk ziyarette kullanılabilir ekran | 886 ms | Telefon profili, 4G |
| Bir yol tarifi hesabı | 10,1 ms | Bilgisayar |
| Lighthouse performans | 99 / 60 | Bilgisayar / telefon |

Gerçek telefonda henüz ölçülmedi.

## Geliştirme

Node.js 22 gerekir.

```
npm install
npm run dev       # geliştirme sunucusu
npm test          # 15 test
npm run build     # web sürümü: dist/
npm run preview   # web sürümünü yerelde aç
npm run data      # data/raw içindeki ham veriden public/data'yı yeniden üret
```

### Android derleme

JDK 21 ve Android SDK 36 gerekir. `JAVA_HOME` ile `ANDROID_HOME` ayarlı olmalı.

```
npm run android
cd android
./gradlew assembleRelease
```

Windows PowerShell'de son komut `.\gradlew.bat assembleRelease` olur. APK `android/app/build/outputs/apk/release/` içine çıkar. `android/keystore.properties` yoksa deneme anahtarıyla imzalanır. Kendi anahtarın için dosyaya şunları yaz; dosya `.gitignore` içindedir, depoya girmez:

```
storeFile=C:/yol/anahtar.jks
storePassword=...
keyAlias=...
keyPassword=...
```

### Web sürümünü yayınlama

GitHub'da **Settings > Pages > Source** için **GitHub Actions** seç, sonra **Actions > Web yayını > Run workflow**. Çıktı düz dosyadır; `dist/` klasörü başka bir statik sunucuya da konabilir.

## Yapı

| Yer | İş |
|---|---|
| `src/pages/`, `src/components/` | Ekranlar, harita, takip kartı |
| `src/lib/live.ts` | Durağa kalan süre ve otobüsün tahmini yeri |
| `src/lib/router.ts` | Yol tarifi (RAPTOR) |
| `src/lib/search.ts` | Durak, hat ve yer araması |
| `src/lib/topup.ts` | Dolum noktaları (elle düzenlenir) |
| `src/lib/device.ts` | Yalnızca Android: bildirim, geri tuşu, durum çubuğu |
| `android/` | Android projesi (Capacitor) |
| `scripts/build-data.mjs` | GTFS ve OpenStreetMap verisini uygulama verisine çevirir |
| `test/` | Veri, saat, yol tarifi ve arama testleri |
| `olcum/` | Ölçüm betikleri ve ham sonuçlar |
| `docs/` | [Uygulama raporu](docs/RAPOR.md), [tanıtım yazısı](docs/TANITIM.md), ekran görüntüleri |

Sürüm geçmişi: [CHANGELOG.md](CHANGELOG.md)

## Veri

- **Hat, durak, saat:** [kk-gtfs](https://github.com/Egezenn/kk-gtfs) `duzce.zip`, 1 Kasım 2026 kopyası. Pakette yazan geçerlilik sonu **31 Aralık 2026**.
- **Dolum noktaları:** Düzce Belediyesi duyuruları: [bayi listesi, 24.08.2020](https://duzce.bel.tr/haber/duzce-ulasim-a-s-kart-dolum-noktalarina-iliskin-duyuru), [cihazlar, 08.09.2020](https://duzce.bel.tr/haber/kent-kart-dolum-cihazlari-hizmete-girdi), [kampüs noktası, 16.09.2024](https://duzce.bel.tr/haber/kampuste-kent-kart-noktasi-olusturuldu).
- **Yer adları:** © OpenStreetMap katkıcıları (ODbL). **Harita:** OpenFreeMap, OpenMapTiles. **Eksik güzergâh parçaları:** OSRM.

Yeni tarife gelince zip içeriğini `data/raw/gtfs/` içine koy, `npm run data` ve `npm test` çalıştır.

## Bilinen sınırlar

- Canlı GPS yok. Kentkart'ın canlı servisi yetki istiyor. Yetki alınırsa bağlanacağı yer `src/lib/live.ts`.
- Kaynakta çoğu hattın ara durak süreleri düz birer dakika; toplam süre korunarak mesafeye göre dağıtıldı.
- Saati yayınlanmamış hatlar: 33-A, 54, 110, 114, 116, 120. Hat 53 ile 43/1 ve 45/1 yönlerinin durakları var, saatleri yok.
- Konumu hatalı olduğu için çıkarılan duraklar: 10001 Lalezar Konakları, 10002–10004 (İsmet Paşa Okul, Şehir Mezarlığı, Yenikent Polis Merkezi).
- Resmî tatil tarifesi ve ücret bilgisi yok. Dolum noktası listesi eski; 5 bayinin yalnızca mahallesi biliniyor.
- Bakiye sorgulama ve ödeme uygulamanın içinde yapılmaz, Kentkart uygulaması açılır.
- Web sürümünde takip bildirimi yalnızca sayfa açıkken gelir.
- Harita görüntüsü internet ister; saatler, duraklar ve yol tarifi istemez.

## Lisans

Kod [MIT](LICENSE). Veriler kendi lisanslarına bağlıdır: kk-gtfs MIT, OpenStreetMap ODbL. Overpass yazı tipi SIL OFL.
