# GNO Takip

İYTE Makine Mühendisliği öğrencileri için not ortalaması (GNO / AGNO) takip uygulaması. Android'de yerel çalışır: internet izni yok, arka plan servisi yok, veriler yalnızca telefonda tutulur.

## Özellikler

- Kredi (T+A) ağırlıklı AGNO, yarıyıl GNO'ları, başarılan ECTS ve müfredat ilerlemesi
- Bu dönem aldığın dersleri seçip notlar açıklandıkça hızlıca girme; ana ekranda yerinde büyüyen panel
- Dönem geçmişi (yaz okulu bir önceki okul yılının altında), W (çekilme) ve tekrar alınan dersler
- Kaldığın dersler listesi (FD, FF, NA, W), nota göre sıralama
- Seçmeli dersler (teknik / teknik olmayan) için ders adı girme
- Hedef AGNO için kalan kredide gereken ortalama
- JSON ile içe / dışa aktarma ve transkripti uygulamanın JSON biçimine çeviren hazır prompt (Veri > Aktarım)

## Kurulum

Derlenmiş `GNO-Takip.apk` dosyasını telefona kopyalayıp açmak yeterli (bilinmeyen kaynaklara izin gerekir).

## Web sürümü (iPhone dahil)

https://batu-yaei.github.io/gno-takip/ adresinde çalışır; sunucusuzdur, notlar yalnızca kullanıcının tarayıcısında saklanır ve ilk açılıştan sonra çevrimdışı çalışır.

iPhone'da Safari'de açıp **Paylaş > Ana Ekrana Ekle** ile uygulama gibi eklenir. Safari sekmesindeki veri ile ana ekran uygulamasının verisi ayrıdır; taşımak için **Veri > Yedek al** ile JSON'u kaydedip diğer tarafta içe aktarın. iPhone'da yedek, paylaş menüsüyle ("Dosyalar'a Kaydet") alınır.

Yayın, `gh-pages` dalındaki `android/assets` kopyasıdır. Yeni sürüm yayınlarken `android/assets/sw.js` içindeki `V` sürüm adı da değiştirilmelidir; yoksa cihazlar eski dosyaları kullanmaya devam eder.

## Derleme

Gradle kullanılmaz; `build.py` Android build-tools, platform `android.jar` ve bir JDK ile APK üretir:

```
python build.py <build-tools dizini> <android.jar> <JDK dizini>
```

Gerekenler: build-tools r35, platform 35 ve JDK 17+. Çıktı `GNO-Takip.apk`.

İmza anahtarı (`gno-takip.keystore`) depoda yoktur; yoksa `build.py` yenisini üretir. Bir güncellemenin telefondaki uygulamanın üstüne verisiz kurulabilmesi için aynı anahtarla imzalanması gerekir. Farklı anahtarla derlenen APK'yı kurmadan önce uygulamayı **Veri > Yedek al** ile yedekleyip eskisini kaldırın.

## Yapı

- `android/assets/` — arayüz (HTML, CSS, JavaScript)
- `android/src/` — WebView kabuğu (tek Activity)
- `android/res/`, `android/AndroidManifest.xml` — kaynaklar ve manifest

Simge İYTE logosundan türetilmiştir; logo ilgili kurumundur.
