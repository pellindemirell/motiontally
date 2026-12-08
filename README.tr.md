# MotionTally

[![CI](https://github.com/pellindemirell/motiontally/actions/workflows/ci.yml/badge.svg)](https://github.com/pellindemirell/motiontally/actions/workflows/ci.yml)

**Kameradan ya da bir video dosyasından biceps curl ve squat tekrarlarını tamamen tarayıcıda sayar.**

[English](README.md) · [Yöntem ve değerlendirme protokolü (EN)](docs/method.md) · [Tasarım kararları (EN)](docs/adr/)

> **Durum:** MVP. Henüz herkese açık bir demo yok ve sayım doğruluğu **henüz ölçülmedi**. Ölçüm araçları hazır, etiketli kayıtları bekliyor ([Değerlendirme](#değerlendirme) bölümüne bakın).

## Özellikler

- **İki egzersiz:** biceps curl (omuz–dirsek–bilek) ve squat (kalça–diz–ayak bileği). İkisi de ayrı kod değil, yapılandırma olarak tanımlı.
- **Kamera veya video dosyası:** Kamerayla canlı çalışır. Kamera yoksa bir video dosyası ya da isteğe bağlı örnek video kullanılabilir.
- **Açıklanabilir sayım:** Sayım, bir eklem açısı ve iki eşikli bir durum makinesiyle yapılır. Her sayımın kaynağı açı eğrisinde görülebilir.
- **Belirsizlikte dürüst davranır:** Eklem net görünmüyorsa veya kadrajdan çıkarsa sayım durur ve nedeni ekranda yazar.
- **Seans özeti:** tekrar sayısı, süre, hareket aralığı, işlenen kare hızı ve p95 işlem süresi.
- **Arayüz:** Türkçe ve İngilizce dil seçeneği, isteğe bağlı sesli sayım, klavyeyle kullanım ve otomatik WCAG 2.1 AA denetimi.

## Gizlilik

- Görüntü cihazdan çıkmaz. Model ve WASM dosyaları uygulamanın kendi adresinden yüklenir. Sayfanın içerik güvenlik politikası (CSP, `connect-src 'self'`) başka bir adrese yapılan **her isteği tarayıcı düzeyinde engeller**.
- Uçtan uca bir test tam bir seans çalıştırır. Başka hiçbir adrese istek gitmediğini ve dış bir isteğin politika tarafından engellendiğini doğrular.
- Hiçbir şey kaydedilmez. Değerlendirme sırasında yalnızca eklem açısı serileri saklanır, görüntü pikselleri asla saklanmaz.
- Bu uygulama tıbbi bir araç ya da antrenör değildir. Form veya sakatlanma riski değerlendirmesi yapmaz.

## Nasıl çalışır?

```mermaid
flowchart LR
  A[Kamera veya video] --> B[MediaPipe Pose Landmarker<br/>33 nokta, tarayıcıda]
  B --> C[Uzuv seçimi<br/>görünürlük ≥ 0,5, kadraj içi]
  C -->|görünür| D[Eklem açısı<br/>piksel uzayında]
  C -->|görünmez| W[Bekle]
  D --> E[Histerezisli sayaç<br/>açık → bükülü → açık]
  E --> F[Seans özeti]
```

Bir tekrar **açık → bükülü → açık** döngüsüdür. İki eşik arasındaki boşluk (curl için 50°/150°, squat için 100°/160°) sayesinde eşik çevresindeki titreme fazladan tekrar saydırmaz. Açılar piksel uzayında hesaplanır; bu yüzden 4:3 ve 16:9 videolarda bozulmaz. Video dosyaları sabit 30 fps ile ve video zamanına göre işlenir, yani aynı dosya her cihazda aynı sonucu verir.

Neden bu şekilde tasarlandığı: [yalnızca tarayıcı](docs/adr/0001-browser-only.md) · [kural tabanlı sayaç](docs/adr/0002-rule-based-counter.md) · [lite model](docs/adr/0003-lite-model.md) · [sabit hızda örnekleme](docs/adr/0004-fixed-rate-video-sampling.md)

## Değerlendirme

```bash
cd frontend
npm run build
npm run eval                              # etiketli videolar → MAE, tam isabet, ±1 isabet
npm run tune -- eval-results/<run>.json   # eşikleri train'de ayarla, test'te raporla
```

Verinin nasıl hazırlanacağı [`eval-data/README.md`](frontend/eval-data/README.md) dosyasında anlatılıyor. Protokol (katılımcı bazında train/test ayrımı, metrikler, alt grup analizi) [`docs/method.md`](docs/method.md) dosyasında.

| Egzersiz | Test videosu | MAE (tekrar) | Tam isabet | ±1 isabet |
|---|---:|---:|---:|---:|
| Biceps curl | — | *henüz ölçülmedi* | — | — |
| Squat | — | *henüz ölçülmedi* | — | — |

**Hız:** Şimdiye kadarki tek ölçüm GPU'suz bir bulut konteynerinden (headless Chromium, CPU): 4,5 FPS, p95 198 ms. Gerçek cihazları temsil etmiyor; cihaz bazında ölçümler eklenecek.

## Kurulum

Node.js 22.22.3 veya üstü gerekir.

```bash
cd frontend
npm ci
npm start            # http://localhost:4200
```

Kamera yalnızca `localhost` veya HTTPS üzerinde çalışır. "Örnek videoyla dene" düğmesinin görünmesi için `frontend/public/samples/demo.mp4` yoluna bir video koyun. Videoda görünen kişinin izni olmalı.

## Kalite kontrolleri

```bash
cd frontend
npm run lint            # ESLint (şablon erişilebilirlik kuralları dahil)
npm run format:check    # Prettier
npm test                # birim testleri (Vitest)
npm run test:coverage   # test kapsamıyla birlikte
npm run e2e             # uçtan uca testler (Playwright + axe)
```

CI (GitHub Actions) her push'ta bunların hepsini ve bir Lighthouse denetimini çalıştırır. Bağımlılıkları Dependabot güncel tutar.

## Sınırlamalar

- Eşikler başlangıç değerleridir; henüz gerçek kayıtlarla ayarlanmadı.
- En iyi sonucun yandan veya çapraz açıdan çekimde alınması bekleniyor. Önden çekimde dirsek ve diz açıları 2B görüntüde basıklaşır.
- Her seansta tek kişi ve tek egzersiz desteklenir.

## Yayına alma

Build çıktısı statik dosyalardan oluşur. Bir Cloudflare hesabıyla şu komutla yayınlanır: `cd frontend && npm run build && npx wrangler deploy`. Yapılandırma [`wrangler.jsonc`](frontend/wrangler.jsonc) dosyasında.

## Üçüncü taraf bileşenler ve lisans

- MediaPipe Tasks Vision 1.3.0 ve Pose Landmarker lite modeli: Apache License 2.0 (model kartından doğrulandı). Ayrıntılar [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md) dosyasında.
- Angular 22: MIT.
- Projenin kendi lisansı henüz seçilmedi.
