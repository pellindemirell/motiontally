# Third-party notices

The production build (`frontend/dist/`) ships the components below. Every production build also writes `frontend/dist/motiontally/3rdpartylicenses.txt` with the full license texts of the bundled npm packages.

| Component | Version | License | Where |
|---|---|---|---|
| [MediaPipe Tasks Vision](https://www.npmjs.com/package/@mediapipe/tasks-vision) | 1.3.0 | Apache License 2.0 | JS bundle, `wasm/vision_wasm_internal.*` |
| Pose Landmarker lite model (BlazePose GHUM 3D) | float16, version 1 | Apache License 2.0, per its [model card](https://storage.googleapis.com/mediapipe-assets/Model%20Card%20BlazePose%20GHUM%203D.pdf) | `models/pose_landmarker_lite.task` (SHA-256 `59929e1d1ee95287735ddd833b19cf4ac46d29bc7afddbbf6753c459690d574a`) |
| [Angular](https://angular.dev) | 22 | MIT | JS bundle |
| [RxJS](https://rxjs.dev) | 7.8 | Apache License 2.0 | JS bundle |

## MediaPipe notice

MediaPipe Tasks is Copyright Google LLC and licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Its [privacy notice](https://goo.gle/mediapipe-privacy) states that input data is processed on device and that usage metrics may be sent to Google. In this app, the Content-Security-Policy (`connect-src 'self'`) blocks requests to other origins.

The model card lists the model's intended uses (including fitness and repetition counting) and its out-of-scope uses (multiple people, people further than about 4 m from the camera, head not visible, surveillance or identity recognition).

Development-only tools (Playwright, axe-core, ESLint, Vitest, Prettier and others) are not part of the build.
