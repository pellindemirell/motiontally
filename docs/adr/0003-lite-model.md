# ADR 0003: Use the Pose Landmarker "lite" model

**Status:** accepted · 2026-12-08

## Context
MediaPipe offers lite (~3–6 MB), full and heavy pose models. Visitors arrive from LinkedIn on unknown, often mobile, devices.

## Decision
Ship `pose_landmarker_lite` (float16, version 1), GPU delegate with CPU fallback.

## Consequences
- Fastest download and inference; its model card lists "fitness and repetition counting" as an intended use.
- Lower landmark accuracy than full/heavy. If evaluation shows counting errors caused by landmark noise, compare `full` on the same eval set before changing.
