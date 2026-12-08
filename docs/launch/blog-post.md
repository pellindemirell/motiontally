# Blog post draft: "Counting reps in the browser: why a two-threshold rule beats a single threshold"

> Draft. Replace the bracketed parts with measured values from `npm run eval` / `npm run tune` before publishing.

## 1. The problem
Counting repetitions while exercising is tedious. Most apps either need a phone app with an account or send video to a server. I wanted something that runs in a browser tab and never uploads a frame.

## 2. From pixels to angles
MediaPipe Pose Landmarker gives 33 landmarks per frame. For a biceps curl, the shoulder, elbow and wrist define the elbow angle; for a squat, the hip, knee and ankle define the knee angle. One detail matters: landmarks are normalized to 0–1 on both axes, so on a 16:9 video the angle is wrong unless x and y are scaled back to pixels first.

## 3. Why one threshold is not enough
*(Figure: an angle trace with jitter around 50°; a single threshold counts extra reps, two thresholds do not.)*

A rep is "extended → flexed → extended". With one threshold, landmark jitter around it adds reps. With two thresholds, the gap between them (hysteresis, like a Schmitt trigger) absorbs the jitter. On my training clips, a single threshold gave [X] MAE and hysteresis gave [Y].

## 4. Knowing when not to count
If the elbow is hidden or the wrist leaves the frame, the app pauses and says so instead of guessing.

## 5. Measuring it properly
- [N] clips from [P] people, counted by hand; train/test split by person.
- Thresholds tuned by grid search on train only; results reported on test: [table].
- Video files are processed at a fixed 30 fps with video-time timestamps, so results are reproducible on any machine.

## 6. Privacy you can verify
Model and WASM are served from the same origin, and `connect-src 'self'` makes the browser refuse anything else. An end-to-end test checks it.

## 7. Limitations and next steps
[Where it fails, e.g. front view, loose sleeves; what I'd try next.]

Code: [GitHub link] · Demo: [link]
