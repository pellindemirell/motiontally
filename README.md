# MotionTally

Kamerayla biceps curl tekrarlarını tarayıcıda sayan, sunucusuz bir web uygulaması.

> **Durum:** MVP geliştirme aşamasında. Henüz canlı demo yok ve sayım doğruluğu gerçek kayıtlarla ölçülmedi.

## Ne yapar?

- Kamera izni ister. İzin reddedilirse, kamera bulunamazsa veya kamera meşgulse ne olduğunu açıklar.
- Vücut iskeletini görüntü üzerine çizer ve takip edilen kolu yeşil gösterir.
- Dirsek açısını hesaplar ve tekrarları histerezisli bir durum makinesiyle sayar.
- Kol net görünmüyorsa (düşük güven ya da kadraj dışı) sayımı durdurup bekler.
- Seans sonunda tekrar sayısını, süreyi, hareket aralığını ve işlenen kare hızını (FPS, p95) gösterir.

Kapsam şimdilik tek egzersiz: **biceps curl**.

## Gizlilik

- Görüntü tarayıcıda işlenir; uygulamanın sunucusu yoktur ve görüntü kaydedilmez.
- Model ve WASM dosyaları uygulamayla birlikte, aynı adresten sunulur. Uçtan uca test, seans boyunca başka bir adrese istek gitmediğini kontrol eder.
- MediaPipe'ın [gizlilik bildirimi](https://goo.gle/mediapipe-privacy), kütüphanenin Google'a performans ve kullanım metrikleri gönderebileceğini söylüyor. Testlerimizde böyle bir istek gözlenmedi; yine de yayın öncesinde bu durum yeniden kontrol edilmeli.
- Bu uygulama tıbbi bir araç değildir; form değerlendirmesi veya sakatlanma teşhisi yapmaz.

## Nasıl çalışır?

```text
Kamera → MediaPipe Pose Landmarker (tarayıcıda) → kol seçimi ve görünürlük/kadraj kontrolü
       → dirsek açısı (piksel uzayında) → histerezisli tekrar sayacı → seans özeti
```

| Parça | Dosya | Kaynak |
|---|---|---|
| Poz tespiti (33 eklem noktası) | `@mediapipe/tasks-vision`, `public/models/pose_landmarker_lite.task` | Hazır model (Google MediaPipe) |
| Kol seçimi, kadraj kontrolü, açı, tekrar sayacı | `src/app/curl-counter.ts` | Bu projede yazıldı |
| Kamera, çizim, arayüz ve ölçüm | `src/app/app.ts`, `app.html` | Bu projede yazıldı |

**Sayım kuralı:** Dirsek açısı 150°'nin üstüne çıkınca kol "açık", 50°'nin altına inince "bükülü" kabul edilir. Açık → bükülü → açık döngüsü bir tekrar sayılır. İki eşik arasındaki boşluk, eşik çevresindeki titremenin sahte tekrar üretmesini engeller. Seans kol bükülü hâlde başlarsa, kol bir kez açılmadan sayım başlamaz.

Açı, normalize koordinatlar yerine piksel koordinatlarında hesaplanır. Böylece 4:3 veya 16:9 videoda açı bozulmaz.

## Kurulum

Gereken: Node.js 22.22.3 veya üstü.

```bash
cd frontend
npm ci
npm start          # http://localhost:4200
```

Kamera yalnızca `localhost` veya HTTPS üzerinde çalışır.

## Testler

```bash
cd frontend
npm test                                 # birim testleri (Vitest)
npm run build                            # production build
npx playwright install chromium          # ilk seferde
npm run e2e                              # uçtan uca testler (Playwright)
```

- **Birim testleri (25):** açı hesabı, kol seçimi, kadraj dışı nokta, tam ve yarım tekrar, histerezis, bükülü başlangıç, düşük güvende bekleme, sıfırlama, p95 hesabı, hata mesajları.
- **Uçtan uca testler (2):**
  1. Chromium'un sahte kamerasıyla (içinde insan olmayan bir test deseni) tam akış: model yerelden yüklenir, sayaç bekler ve 0'da kalır, "Bitir"den sonra kamera kapanır ve dışarıya hiç istek gitmez.
  2. Kamera izni reddedildiğinde doğru mesaj gösterilir. Headless tarayıcı gerçek izin penceresi gösteremediği için ret test içinde taklit edilir.

GitHub Actions her push'ta ve PR'da bu adımların hepsini çalıştırır (`.github/workflows/ci.yml`).

## Ölçümler

| Metrik | Koşul | Değer | Tarih |
|---|---|---|---|
| Tekrar sayım hatası (elle sayılan tekrarla fark) | Gerçek egzersiz kayıtları | **Henüz ölçülmedi** | — |
| İşlenen kare hızı | GPU'suz bulut konteyneri, headless Chromium, sahte kamera, CPU | 4,5 FPS · p95 198 ms | 8 Aralık 2026 |

İkinci satır, gerçek bir cihazı temsil etmez; yalnızca ölçüm altyapısının çalıştığını gösterir. Gerçek cihazlarda ölçmek için uygulamayı açıp bir seans tamamlamak yeterli; değerler özet ekranında görünür.

## Sınırlamalar

- Tek kişi, tek egzersiz (biceps curl). Kol yandan ya da çapraz açıdan görünmeli.
- Eşikler (50° ve 150°) varsayılan değerlerdir; gerçek kayıtlarla henüz ayarlanmadı.
- Sayım doğruluğu henüz ölçülmedi.

## Üçüncü taraf bileşenler

- [MediaPipe Tasks Vision](https://www.npmjs.com/package/@mediapipe/tasks-vision) 1.3.0: Apache License 2.0.
- [Pose Landmarker (lite) modeli](https://ai.google.dev/edge/mediapipe/solutions/vision/pose_landmarker): Google MediaPipe. `float16/1` sürümünden indirildi; SHA-256: `59929e1d1ee95287735ddd833b19cf4ac46d29bc7afddbbf6753c459690d574a`. Lisans koşulları model kartından yayın öncesinde doğrulanmalıdır.
- [Angular](https://angular.dev) 22: MIT.
