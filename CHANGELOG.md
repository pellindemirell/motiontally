# Changelog

All notable changes to this project are documented here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow [Semantic Versioning](https://semver.org/).

## [Unreleased]

### Added
- Biceps curl and squat counting from the camera, defined as exercise configuration.
- Video file mode, processed at a fixed 30 fps so results do not depend on device speed; optional sample video slot.
- Hysteresis rep counter that pauses when the joint is not visible or leaves the frame.
- Session summary with reps, duration, range of motion, frame rate and p95 inference time.
- Turkish and English UI, optional spoken rep counts.
- Evaluation tooling: `npm run eval` (MAE, exact, within ±1 on labelled clips) and `npm run tune` (threshold search on train, report on test).
- Content-Security-Policy that blocks requests to other origins.
- Unit tests, Playwright end-to-end tests with axe accessibility checks, CI with lint, format, coverage and Lighthouse; Dependabot.
- Method note, architecture decision records, English and Turkish READMEs, Cloudflare Workers configuration.

### Not yet done
- Counting accuracy has not been measured on real recordings.
- No public release or live demo.
