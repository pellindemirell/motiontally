# ADR 0002: Count reps with a hysteresis state machine, not a learned model

**Status:** accepted · 2026-12-08

## Context
Learned repetition counters (e.g. RepNet) are general but heavy, harder to explain and need training data. For a known exercise, the rep is defined by one joint angle going through a range.

## Decision
Per exercise, pick a landmark triple (shoulder–elbow–wrist, hip–knee–ankle) and count `extended → flexed → extended` cycles with two thresholds. The gap between them (hysteresis) ignores jitter around a single threshold. Frames where the limb is not visible or leaves the frame pause counting instead of guessing.

## Consequences
- Fully explainable: every count can be traced to an angle trace.
- Thresholds must be tuned on labelled recordings (`npm run eval`, `npm run tune`); the current values are starting points.
- New exercises are a configuration entry, as long as one joint angle defines the rep.
- Exercises without a single dominant angle are out of scope.
