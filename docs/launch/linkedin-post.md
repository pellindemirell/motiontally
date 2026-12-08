# LinkedIn post drafts

> Fill the bracketed parts only with real, measured values after the evaluation and the live demo exist. Do not post before then.

## Türkçe

MotionTally'yi yayınladım: kameranızdaki biceps curl ve squat tekrarlarını **tamamen tarayıcıda** sayan bir web uygulaması.

Çıkış noktam: [kendi deneyiminle bir cümle, ör. evde antrenman yaparken tekrar saymayı sürekli kaçırmam].

Nasıl çalışıyor?
• MediaPipe ile tarayıcıda 33 vücut noktası çıkarılıyor.
• Eklem açısı, iki eşikli bir durum makinesiyle (histerezis) tekrara çevriliyor; her sayım açıklanabilir.
• Görüntü cihazdan çıkmıyor: içerik güvenlik politikası başka adrese her isteği engelliyor ve bunu test ediyorum.

Ölçtüklerim: [N] etiketli test videosunda ortalama mutlak hata [X] tekrar, videoların %[Y]'sinde tam isabet. Eşikleri yalnızca ayrı tutulan eğitim videolarında ayarladım. Sınırlamaları ve yöntemi README'de açıkça yazdım.

Canlı demo: [link] · Kod ve yöntem: [GitHub linki]

Geri bildiriminizi çok isterim. #ComputerVision #WebDevelopment #Angular #Privacy

## English

I built MotionTally: a web app that counts biceps curls and squats from your camera, **entirely in the browser**.

Why: [one honest sentence from your own experience].

How it works:
• MediaPipe extracts 33 body landmarks in the browser.
• A joint angle and a two-threshold state machine (hysteresis) turn motion into reps, so every count is explainable.
• Video never leaves the device: a Content-Security-Policy blocks every cross-origin request, and a test proves it.

Results: on [N] labelled test clips, mean absolute error of [X] reps, exact count on [Y]% of clips. Thresholds were tuned only on a separate training set. Method and limitations are documented in the repo.

Live demo: [link] · Code and method: [GitHub link]

Feedback welcome. #ComputerVision #WebDevelopment #Angular #Privacy

## Checklist before posting
- [ ] Numbers above come from `eval-results/latest.md` of a dated run.
- [ ] Demo link opened on a second device; sample video works without a camera.
- [ ] Repository is public and has a license, if you link to the code.
- [ ] Video and screenshots come from the real app.
- [ ] No claim about form, injury or medical use.
