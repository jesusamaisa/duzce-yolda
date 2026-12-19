# Düzce Yolda: otobüsün nerede olduğunu durakta beklemeden gör

<img src="ekran/web-izleme.webp" width="820" alt="Hat 7 otobüsünü haritada izleme">

Düzce'de otobüse binmek için bilmen gereken üç şey var: hangi hat, hangi durak, kaç dakika. **Düzce Yolda** bunları tek ekranda gösterir.

## Neden yaptık

Büyük şehirlerde ulaşım uygulaması sıradan bir şey. Ankara'da EGO Cep'te var; durağını seçiyor, otobüsünü görüyorsun. Düzce'de de aynı kolaylık olsun istedik: saat çizelgesi aramadan, kimseye sormadan yola çıkabilmek.

## Ne yapıyor

**Otobüsleri haritada gösteriyor.** O saatte yolda olan her otobüs kendi hattında ilerliyor. Birine dokun, harita onu izlesin; sıradaki durağı ve kalan süreyi gör.

**Yolu bulup haber veriyor.** Nereye gideceğini yaz; hangi otobüse nereden bineceğini, nerede ineceğini söylesin. Beklediğin otobüsü takibe al, durağa 3 dakika kala telefonun haber versin. Uygulama kapalı olsa bile.

**Kentkart'ını hatırlıyor.** Kart numaran telefonunda dursun, bakiye yüklerken kopyalayıp yapıştır. Kartı elden dolduracaksan en yakın noktayı göstersin.

| | | | |
|---|---|---|---|
| <img src="ekran/android-ana.webp" width="200" alt="Ana sayfa"> | <img src="ekran/android-durak.webp" width="200" alt="Durak ekranı"> | <img src="ekran/android-yol.webp" width="200" alt="Yol tarifi"> | <img src="ekran/android-koyu-ana.webp" width="200" alt="Koyu tema"> |

## Sayılarla

| | |
|---|---|
| Hat ve durak | 49 hat, 1.228 durak |
| Hafta içi sefer | 2.511 |
| Android uygulamasının boyutu | 1,7 MB |
| Uygulamanın açılması | 0,86 saniye |
| Haritanın akıcılığı | 48 otobüsle saniyede 59 kare |
| Bir yol tarifinin hesaplanması | 10 milisaniye |

Açılış ve akıcılık Android 16 emülatöründe, yol tarifi bilgisayarda ölçüldü; değerler ortancadır. Hepsinin nasıl ölçüldüğü [uygulama raporunda](RAPOR.md).

## Nasıl yaptık

Web sitesi ve Android uygulaması aynı koddan çıkıyor: React ve TypeScript ile yazıldı, harita MapLibre ve OpenStreetMap verisiyle çiziliyor, Android sürümü Capacitor ile paketleniyor. Yol tarifi için toplu taşımaya özel RAPTOR algoritmasını kullandık.

Arada bir sunucu yok. Tarife telefonun içinde olduğu için saatler ve yol tarifi internet olmadan da çalışıyor. Hesap açman gerekmiyor; favorilerin ve kart numaran telefonundan çıkmıyor.

## Bilmen gerekenler

Otobüslerin yeri tarifeden hesaplanır, canlı GPS değildir; trafik varsa otobüs gecikebilir. Elimizdeki tarife 31 Aralık 2026'ya kadar geçerli. Düzce Yolda bağımsız bir projedir, Düzce Belediyesi ya da Kentkart ile resmî bağı yoktur.

## Dene

Android için [APK dosyasını indir](../apk/DuzceYolda-0.3.0.apk). Kurulum ve kaynak kod [README](../README.md) içinde.
