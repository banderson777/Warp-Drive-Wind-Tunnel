# GRAIL orbit recovery and correlated tracking errors

[Open the laboratory](https://gravitational-research-platform.ben-anderson534104.chatgpt.site/?lab=flight&source=segments&v=79#afs-tx) · [Mission and phase comparison](segment-comparison.csv) · [Default segment diagnostics](segment-diagnostics.csv)

## What the experiment establishes

The 95% goal remains unmet under all tested tracking scenarios. In the independent GLGM-3 gravity field, the previous [joint solution](joint-orbits.md) supplied 676 complete windows. The new method recovers 146, of which 61 pass the default local checks. All 79 fitted intervals have both spacecraft. Sixteen survey windows span a boundary or a maneuver buffer, so 822 of 838 windows have continuous paired coverage.

The 99.16% figure in the perfect column grants a detection to every covered trial and keeps the free velocity fit elsewhere. It describes the limit imposed by coverage alone. The estimated conditional rates are lower.

| Gravity field | Tracking error assumption | Local detections | Local lower bound | Pooled detections | Pooled lower bound |
|---|---|---:|---:|---:|---:|
| GLGM-3 | Original joint fit | 63.60% | 60.08% | 81.50% | 78.59% |
| GLGM-3 | Segmented, independent | 66.11% | 62.63% | 84.69% | 81.96% |
| GLGM-3 | Segmented, correlated | 65.35% | 61.86% | 83.29% | 80.48% |
| GRGM1200A | Original joint fit | 63.80% | 60.28% | 81.03% | 78.08% |
| GRGM1200A | Segmented, independent | 66.07% | 62.59% | 84.21% | 81.45% |
| GRGM1200A | Segmented, correlated | 65.35% | 61.86% | 83.41% | 80.61% |

The default GLGM-3 run reserves each window's own validation samples. Of 822 covered windows, 410 lack sufficient withheld ground tracking. Of the remaining 412, 372 meet the residual thresholds and 357 also meet the formal uncertainty limit. This produces 1,643 detections in 2,514 optical simulation draws. Pooling validation within a segment qualifies 594 windows but can give credit during a local gap. The largest remaining barrier is adequate independent ground validation.

Each row keeps all 197 science dates, 838 windows and three fixed validation draws per window. Bounds cover simulated noise only. The reliability test checks lower bounds for both the detection and target-margin statistics in the full mission and each phase. Flight reliability and independent redshift detection remain unverified. GRGM1200A and the optical templates incorporate mission products. Neither the new orbit coverage nor the mathematical covariance validates the assumed optical clock or velocity calibration.

## Maneuvers, buffers and initial conditions

The [JPL gravity study](https://doi.org/10.1002/jgre.20097) describes arc boundaries near momentum dumps. The [navigation team's orbit determination paper](https://www.researchgate.net/publication/265727793_GRAIL_Orbit_Determination_for_the_Science_Phase_and_Extended_Mission) discusses maneuver modeling and tracking weights. The algorithms below are research assumptions for this experiment. See the [NASA mission products](https://pds-geosciences.wustl.edu/grail/grail-l-lgrs-3-cdr-v1/grail_0101/level_1b/) and [input hashes](joint-sources.json).

1. Keep the same schedule for both fields. Retain 53 original arcs and split each of the 13 with a missing pair in either original model. Use the mean time of large mass-step candidates with a 10-minute buffer on either side. Otherwise choose a thruster cluster at least 18 hours from either endpoint, prioritizing a larger prior then proximity to the midpoint, with a 5-minute buffer. With no suitable cluster, split at the midpoint. Round cuts to five minutes. The mass and on-time records approximate burn times.
2. Fit independent states and force coefficients on each side. Impulses inside the retained intervals remain in the model. The export contains 185 in-segment candidates. The [original joint experiment](joint-orbits.md) includes all 198. Assign each original survey window to one segment by its midpoint. A window that straddles a break receives no calibration or stitched state vector.
3. On shorter segments initialize from available training-only states, orbital-plane guesses and short Kepler fits. Select by robust ground training cost. Screen gross errors above 10 m/s, requiring 90% retention and 60 training samples per craft. Two December intervals require a second pass. Start at the preceding independent-error fit endpoint, propagating through up to 600 s with approximate frame and gravity. There is no continuity constraint in the subsequent solve. Require initial training Ka-band RMS at most 0.05 m/s and at least two thirds of each ground training stream, with a minimum of 40 samples per craft and 60 training link rates.
4. The restart conditions were developed after inspecting training failures. In the December 8–9 segment they remove 184 of 771 A samples and 89 of 704 B samples. Its held-out checks still prevent pooled calibration under GLGM-3. On December 13–14 only 45 B training samples support the first segment. These exploratory fits require replication. The original S-band time split, complete X-band holdout and parent-relative Ka-band holdout are unchanged. The last quarter-hour never becomes training data when the segment origin shifts.

## Tracking covariance

The control uses independent samples. The correlated scenario applies a first-order autoregressive model to consecutive S-band observations per spacecraft and to Ka-band range rates. For a spacing of d seconds, use f = ρ^(d/60). Replace the residual and each sensitivity by the current value minus f times its predecessor and divide by √(1 − f²). Use the corresponding first observation without differencing. Restart on a station change, gaps over 90 s, intervals below one second and segment boundaries. Huber weighting follows this transformation. The full joint covariance includes cross-spacecraft terms and the fitted force and impulse parameters. Validation RMS stays in physical units.

The assumed one-minute values are 0.80 for S-band and 0.95 for Ka-band. For the correlated GLGM-3 fit, median one-minute Pearson correlations between adjacent withheld residuals are 0.992 for A, 0.991 for B and 0.296 for the link. The diagnostics use at least ten pairs separated by 60 ± 1 seconds. Residuals contain orbit modeling errors and occasional large outliers. These observed values were kept out of the fit. The assumed correlation model is a sensitivity experiment. Shared station biases, correlations between channels and longer memory remain open research questions.

## Reproduction

Retain the scratch files from [joint preparation](joint-orbits.md), including multi.in, joint.in, segment inputs from the training streams, original native seed binaries, and survey.gz. Run the following from the project root with Node 24, Bash and an OpenMP C++17 compiler.

```sh
bash research/run-segments.sh DATA_DIR
node server/build.mjs
node server/check.mjs
node verify.cjs
SEGMENT_EXAMPLE=grail-segmented node segmented-test.cjs DATA_DIR
```

The native test compares transformed normal equations with an explicit two-observation covariance inverse. The application verifies the segment manifest and compressed data before use. The first object contains fit summaries. Four state files hold the correlated solutions and four store lossless XOR differences for the independent controls. Numerical implementations can affect hashes. Inspect differences before updating the manifest pin.

To initialize these nine verified objects, run `node research/publish-multiday.cjs HTTPS_SITE_URL segments`. The browser regression uses `node segmented-browser.cjs` with EDGE and RFURL set. The laboratory reevaluates eligibility and simulated detections using precomputed solutions. CSV identifiers start at zero. Browser buttons count from one.
