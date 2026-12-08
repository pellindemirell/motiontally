# MotionTally: method and evaluation protocol

*Technical note, draft of 2026-12-08. The results section is empty on purpose: no accuracy has been measured yet.*

## 1. Problem and scope

Counting repetitions while exercising at home is tedious and error-prone. MotionTally counts repetitions of **biceps curls** and **squats** from a webcam or a video file, entirely in the browser.

In scope: one person, one exercise per session, a side or oblique camera view.
Out of scope: judging exercise form, injury risk or any medical claim; multiple people; exercises without a single dominant joint angle.

## 2. Pipeline

```mermaid
flowchart LR
  A[Camera or video file] --> B[MediaPipe Pose Landmarker<br/>33 landmarks, in browser]
  B --> C[Limb selection<br/>visibility ≥ 0.5, inside frame]
  C -->|visible| D[Joint angle<br/>in pixel space]
  C -->|not visible| W[Pause: wait]
  D --> E[Hysteresis counter<br/>extended → flexed → extended]
  E --> F[Session summary<br/>reps, range, FPS, p95]
```

1. **Pose estimation.** MediaPipe Pose Landmarker (BlazePose GHUM, *lite* variant) returns 33 normalized landmarks per frame with a visibility score [1, 2, 4, 5].
2. **Limb selection.** Each exercise defines a landmark triple per side: shoulder–elbow–wrist for curls, hip–knee–ankle for squats. The side whose weakest point is more visible is used. If that score is below 0.5, or any of the three points lies outside the frame, the frame is treated as *not visible*.
3. **Joint angle.** The angle at the middle landmark is computed after scaling normalized x and y back to pixels. Otherwise, on 4:3 or 16:9 video, the angles would be distorted.
4. **Counting.** Instead of a learned, class-agnostic counter such as RepNet [3], a two-threshold state machine (hysteresis) that can be explained frame by frame:
   - angle > `extendedAbove` puts the counter in the *extended* phase and completes a rep if it was *flexed*;
   - angle < `flexedBelow` moves the counter from *extended* to *flexed*;
   - angles in between change nothing, so jitter around one threshold cannot add reps;
   - a session that starts flexed does not count until the limb has been extended once;
   - frames that are not visible leave the phase untouched.

   Starting thresholds: curl 50°/150°, squat 100°/160°. They have **not yet been tuned**.
5. **Video files** are sampled at a fixed 30 fps and given timestamps from video time, so a file produces the same angle trace on any device (ADR 0004).

Design decisions are recorded in [`docs/adr`](adr/).

## 3. Evaluation protocol

### 3.1 Data
- Short clips (about 20–60 s), each containing one exercise set; target 20–30 clips per exercise.
- Variation to record per clip: camera angle (side, 45°, front), distance, lighting, clothing (short vs. long sleeves), background, participant.
- **Ground truth:** reps counted by hand from the video; a second person re-counts a subset to measure labelling agreement.
- **Consent:** only people who agreed in writing to be recorded for this purpose. Videos stay out of the repository (`eval-data/` is ignored by Git); only angle traces (no pixels) are kept in results.

### 3.2 Splits
- `train` is used to tune thresholds; `test` is only used to report results.
- **Split by participant, not by clip,** so the same person never appears in both sets. Otherwise test results overstate how well the counter generalizes.

### 3.3 Metrics
Per exercise and split:
- **MAE**: mean absolute error in reps per clip;
- **Exact**: share of clips counted exactly right;
- **Within ±1**: share of clips off by at most one rep.

Report MAE alongside the average reps per clip, so the error can be read relative to set size. Break results down by the recorded conditions (e.g. side vs. front view) to show where the counter fails.

### 3.4 Procedure
```bash
cd frontend
npm run build
npm run eval                         # counts every labelled clip with the real app
npm run tune -- eval-results/<run>.json   # tunes on train, reports default vs tuned on test
```
`npm run eval` runs each clip in a fresh headless Chromium page, so tracker state never carries over between clips. It writes the table to `eval-results/latest.md` and the per-frame angle traces to `eval-results/<date>.json`. Threshold tuning replays the saved traces (grid search, 5° steps, minimum train MAE, widest hysteresis gap on ties), so it needs no video.

### 3.5 Runtime performance
For live use, the app reports the processed frame rate and the p95 inference time per frame at the end of each session. Report them per device, browser and delegate (GPU/CPU).

## 4. Results

| Exercise | Split | Clips | MAE | Exact | Within ±1 |
|---|---|---:|---:|---:|---:|
| curl | test | — | — | — | — |
| squat | test | — | — | — | — |

*Pending data collection.* The only measurement so far is runtime speed in a GPU-less cloud container (headless Chromium, CPU): 4.5 FPS, p95 198 ms. It does not represent real devices.

## 5. Limitations
- Thresholds are untuned starting values.
- Single joint angle: partial reps that still cross both thresholds count, and reps that do not cross them are missed.
- The model card lists degradation with poor lighting, motion, people far from the camera (more than about 4 m), a head that is not visible, and multiple people [4].
- Front-facing views flatten the elbow and knee angle in 2D; side or oblique views are expected to work best, which the evaluation should confirm.

## 6. Ethics and privacy
- Video is processed on the device; nothing is uploaded or stored. A Content-Security-Policy (`connect-src 'self'`) makes the browser block cross-origin requests, and an end-to-end test checks both this and that a full session sends nothing elsewhere.
- MediaPipe's privacy notice says the library may send usage metrics; with this policy such requests cannot leave the page, and none were observed in tests.
- Not a medical device; no form or injury feedback is given.
- The pose model's training data and fairness evaluation are described in its model card [4]. Results of this project should be broken down by the conditions and participants recorded, to avoid claiming accuracy for groups that were not tested.

## References
1. V. Bazarevsky, I. Grishchenko, K. Raveendran, T. Zhu, F. Zhang, M. Grundmann. *BlazePose: On-device Real-time Body Pose tracking.* arXiv:2006.10204, 2020.
2. C. Lugaresi et al. *MediaPipe: A Framework for Building Perception Pipelines.* arXiv:1906.08172, 2019.
3. D. Dwibedi, Y. Aytar, J. Tompson, P. Sermanet, A. Zisserman. *Counting Out Time: Class Agnostic Video Repetition Counting in the Wild.* CVPR 2020.
4. Google. *Model Card: BlazePose GHUM 3D* (lite, full, heavy). Apache License 2.0. Based on M. Mitchell et al., *Model Cards for Model Reporting*, FAT* 2019.
5. H. Xu, E. G. Bazavan, A. Zanfir, W. T. Freeman, R. Sukthankar, C. Sminchisescu. *GHUM & GHUML: Generative 3D Human Shape and Articulated Pose Models.* CVPR 2020.
