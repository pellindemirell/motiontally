# ADR 0001: Run everything in the browser

**Status:** accepted · 2026-12-08

## Context
Camera footage of people exercising at home is sensitive. A server would need storage, consent handling, security reviews and running costs.

## Decision
Pose estimation, counting and the summary all run client-side. The app is static files; MediaPipe's model and WASM are served from the same origin, and a Content-Security-Policy (`connect-src 'self'`) makes the browser refuse any request to another origin.

## Consequences
- No backend, no accounts, no data retention, near-zero hosting cost.
- Performance depends on the visitor's device, so frame rate and p95 latency are measured in the app and reported per device.
- First use downloads ~21 MB (WASM + model), which is the main first-load cost.
- An end-to-end test asserts that a full session makes no cross-origin request and that the policy blocks one.
