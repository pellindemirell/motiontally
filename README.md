# MotionTally

[![CI](https://github.com/pellindemirell/motiontally/actions/workflows/ci.yml/badge.svg)](https://github.com/pellindemirell/motiontally/actions/workflows/ci.yml)

**Counts biceps curls and squats from your camera or a video file, entirely in the browser.**

[Türkçe](README.tr.md) · [Method and evaluation protocol](docs/method.md) · [Design decisions](docs/adr/)

> **Status:** MVP. There is no public demo yet, and counting accuracy has **not been measured yet**; the evaluation tooling is ready and waiting for labelled recordings (see [Evaluation](#evaluation)).

## Features

- **Two exercises:** biceps curl (shoulder–elbow–wrist) and squat (hip–knee–ankle), defined as configuration, not separate code.
- **Camera or video file:** the camera works live; a video file (or an optional bundled sample) works without a camera.
- **Explainable counting:** a joint angle and a two-threshold state machine. Every count can be traced to an angle curve.
- **Honest about uncertainty:** when the joint is not clearly visible or leaves the frame, counting pauses and says why.
- **Session summary:** reps, duration, range of motion, processed frame rate and p95 inference time.
- **Turkish and English UI**, optional spoken rep counts, keyboard-accessible controls, automated WCAG 2.1 AA checks.

## Privacy by design

- Video never leaves the device. The model and WASM are served from the app's own origin, and the page's Content-Security-Policy (`connect-src 'self'`) makes the browser **refuse any request to another origin**.
- An end-to-end test runs a full session and asserts that no request goes anywhere else, and that a cross-origin request is blocked by the policy.
- Nothing is stored. Evaluation keeps only joint-angle traces, never pixels.
- This is not a medical or coaching tool; it does not judge form or injury risk.

## How it works

```mermaid
flowchart LR
  A[Camera or video file] --> B[MediaPipe Pose Landmarker<br/>33 landmarks, in browser]
  B --> C[Limb selection<br/>visibility ≥ 0.5, inside frame]
  C -->|visible| D[Joint angle<br/>in pixel space]
  C -->|not visible| W[Pause: wait]
  D --> E[Hysteresis counter<br/>extended → flexed → extended]
  E --> F[Session summary]
```

A rep is **extended → flexed → extended**. The gap between the two thresholds (curl: 50°/150°, squat: 100°/160°) means jitter around one threshold never adds a rep. Angles are computed in pixel space, so 4:3 and 16:9 video do not distort them. Video files are sampled at a fixed 30 fps with video-time timestamps, so the same file gives the same result on any device.

| Part | Where | Origin |
|---|---|---|
| Pose estimation | `@mediapipe/tasks-vision`, `public/models/pose_landmarker_lite.task` | Pre-trained model by Google MediaPipe |
| Limb selection, angle, counter | [`rep-counter.ts`](frontend/src/app/rep-counter.ts) | Written for this project |
| Metrics and threshold tuning | [`metrics.ts`](frontend/src/app/metrics.ts), [`scripts/`](frontend/scripts/) | Written for this project |
| Camera, video, UI, i18n | [`app.ts`](frontend/src/app/app.ts), [`i18n.ts`](frontend/src/app/i18n.ts) | Written for this project |

Why it is built this way: [browser-only](docs/adr/0001-browser-only.md) · [rule-based counter](docs/adr/0002-rule-based-counter.md) · [lite model](docs/adr/0003-lite-model.md) · [fixed-rate sampling](docs/adr/0004-fixed-rate-video-sampling.md)

## Evaluation

```bash
cd frontend
npm run build
npm run eval                              # labelled clips → MAE, exact, within ±1
npm run tune -- eval-results/<run>.json   # tune thresholds on train, report on test
```

How to prepare the data is described in [`eval-data/README.md`](frontend/eval-data/README.md). The protocol (participant-level train/test split, metrics, subgroup analysis) is in [`docs/method.md`](docs/method.md).

| Exercise | Test clips | MAE (reps) | Exact | Within ±1 |
|---|---:|---:|---:|---:|
| Biceps curl | — | *not measured yet* | — | — |
| Squat | — | *not measured yet* | — | — |

**Runtime:** the only measurement so far comes from a GPU-less cloud container (headless Chromium, CPU): 4.5 FPS, p95 198 ms. It does not represent real devices; per-device numbers will be added.

## Getting started

Requires Node.js 22.22.3 or later.

```bash
cd frontend
npm ci
npm start            # http://localhost:4200
```

The camera only works on `localhost` or HTTPS. To show the "Try the sample video" button, place a video at `frontend/public/samples/demo.mp4` (only with the consent of the person in it).

## Quality checks

```bash
cd frontend
npm run lint                     # ESLint, including template accessibility rules
npm run format:check             # Prettier
npm test                         # unit tests (Vitest)
npm run test:coverage            # with coverage
npx playwright install chromium  # once
npm run e2e                      # end-to-end tests (Playwright + axe)
```

- **Unit tests:** angle maths, limb selection and frame checks, full, half and jittery reps, a flexed start, pausing, every exercise definition, metrics, threshold search, label parsing, error messages, language switching. Coverage of the counting core is 98–100%.
- **End-to-end tests:** a camera session with Chromium's fake camera, a video file processed to the end, an unplayable file, a denied permission, language switching, WCAG 2.1 AA checks with axe, and the Content-Security-Policy.
- **CI** (GitHub Actions) runs all of the above plus a Lighthouse audit on every push; Dependabot keeps dependencies current.

## Project structure

```text
frontend/
  src/app/rep-counter.ts   counting core (pure, no DOM)
  src/app/metrics.ts       evaluation metrics, threshold search, label parsing
  src/app/app.ts           camera/video sources, MediaPipe, drawing, UI state
  src/app/i18n.ts          Turkish and English strings
  scripts/eval.mjs         runs labelled clips through the real app
  scripts/tune.mjs         tunes thresholds on train, reports on test
  e2e/                     Playwright tests and a synthetic video fixture
  eval-data/               evaluation data instructions (videos are git-ignored)
  wrangler.jsonc           Cloudflare Workers static-assets deployment
docs/
  method.md                method, evaluation protocol, limitations, ethics
  adr/                     architecture decision records
```

## Limitations

- Thresholds are starting values that have not been tuned on real recordings yet.
- Side or oblique views are expected to work best; front views flatten elbow and knee angles in 2D.
- One person, one exercise per session. See [`docs/method.md`](docs/method.md#5-limitations) for more.

## Deployment

The build is a set of static files. With a Cloudflare account: `cd frontend && npm run build && npx wrangler deploy` (configuration in [`wrangler.jsonc`](frontend/wrangler.jsonc), SPA fallback included).

## Third-party components and license

- [MediaPipe Tasks Vision](https://www.npmjs.com/package/@mediapipe/tasks-vision) 1.3.0 and the Pose Landmarker lite model: Apache License 2.0 (license confirmed in the model card). Details in [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md).
- [Angular](https://angular.dev) 22: MIT.
- The project's own license has not been chosen yet.
