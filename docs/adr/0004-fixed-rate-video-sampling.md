# ADR 0004: Sample video files at a fixed 30 fps with video-time timestamps

**Status:** accepted · 2026-12-08

## Context
With live playback, a slow device skips frames, so the same video can give different counts on different machines. That makes evaluation irreproducible.

## Decision
Video files are stepped frame by frame (seek to `i / 30 s`, then detect) and MediaPipe receives timestamps derived from video time. In the UI, processing is throttled to real time; `?fast` (used by `npm run eval`) removes the throttle.

## Consequences
- The same file gives the same angle trace on any device, so results can be compared and re-run.
- Live camera sessions are still subject to device speed; that is measured separately (FPS, p95).
