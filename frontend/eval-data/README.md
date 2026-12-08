# Evaluation data

Videos are personal data, so they are **never committed** (see `.gitignore`). Only this README and the example labels are in Git.

1. Put videos in `eval-data/videos/` (MP4/H.264 or WebM).
2. Copy `labels.example.csv` to `labels.csv` and add one row per video:
   - `file`: file name inside `videos/`
   - `exercise`: `curl` or `squat`
   - `reps`: reps counted by hand (ground truth)
   - `split`: `train` (used to tune thresholds) or `test` (only used to report results)
   - `notes` (optional): camera angle, lighting, clothing…
3. Run `npm run eval`. The table is printed and saved to `eval-results/latest.md`; the angle traces go to `eval-results/<date>.json`.
4. Run `npm run tune -- eval-results/<date>.json` to tune thresholds on `train` and report them on `test`.

Only record people who have agreed to it, and keep their videos out of public places.
