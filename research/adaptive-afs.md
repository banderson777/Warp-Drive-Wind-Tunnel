# Can GRAIL tracking gaps inform gravitational clock corrections for AFS?

[Interactive laboratory](https://gravitational-research-platform.ben-anderson534104.chatgpt.site/?lab=flight&source=adaptive&v=80#afs-tx) · [Comparable three-draw results](adaptive-comparison.csv) · [Sixteen-draw repeat](adaptive-comparison-16.csv) · [Clock update scenarios](afs-clock-cadence.csv)

## Gravitational redshift

GRAIL gives a challenging separation problem. Across 838 matched windows, the median RMS differential gravity signature after quadratic detrending is about 5.67 ps. After also projecting out the kinetic signature, the median remaining gravity component is only 0.0043 ps. These are modeled signatures derived from orbital products. The second number is a diagnostic of similarity between waveforms. It is not an instrument sensitivity or a redshift measurement.

Each comparison uses the same 197 science dates and all 838 windows. The 16 windows crossing segment boundaries stay in the denominator and use a free velocity fit. The default optical instrument and velocity calibration assumptions match the [segmented study](segmented-orbits.md). The selected design assumes a 5% velocity scale uncertainty and a 1% bias allowance for qualifying windows. These assumptions have not been demonstrated in flight.

| Local validation | Qualified | Default detections | Repeat detections | Repeat lower bound |
|---|---:|---:|---:|---:|
| GLGM-3, fixed covariance | 357 | 65.35% | 65.83% | 64.33% |
| GLGM-3, adaptive covariance | 371 | 65.47% | 66.15% | 64.66% |
| GLGM-3, adaptive plus gap checks | 424 | 70.17% | 70.88% | 69.45% |
| GRGM1200A, adaptive plus gap checks | 674 | 90.57% | 91.00% | 90.07% |

The default draws three optical trials per window. The larger repeat draws 16 for a total of 13,408. The 95% criterion requires lower bounds for both detection and design margin to pass for the mission and each science phase. No case passes. The lower bounds address sampling variation under the optical model only. The two runs use the same mission records. GRGM1200A uses GRAIL tracking, so it serves as a sensitivity comparison. GLGM-3 predates the mission.

In the GLGM-3 default, 378 windows with insufficient held-out ground coverage have enough link and overlap information to test. Of these, 53 qualify. Even setting overlap velocity and kinetic phase disagreements to zero in this diagnostic gives 92.36% detections with other gates fixed. This is a sensitivity test, not a proposed relaxation of validation. Pooling full segments gives credit across local gaps and is a separate comparison.

## What enters each fit

- Begin with the previous 79 segment boundaries, the same [NASA flight products](joint-sources.json), training-only seeds, impulse parameters, radiation pressure, thermal recoil, tides and rotating gravity fields. Use the midpoint state and force estimates from the correlated solution. Exclude S-band training blunders over 10 m/s relative to that start, retaining at least two thirds of each stream. Never edit the withheld observations to improve a fit.
- Estimate a separate AR(1) covariance for GRAIL A S-band, GRAIL B S-band and Ka-band range rate. Each outer iteration estimates scatter as 1.4826 times median absolute deviation. Bound scatter to 0.005–0.5 m/s for ground tracking and 0.0005–0.1 m/s for Ka-band. Estimate lag from median-centered residuals clipped at three scatter units for consecutive pairs 60 ± 1 s apart within a station. Shrink the correlation by N/(N+20) and bound it to 0–0.98. Apply the [segmented whitening equations](segmented-orbits.md) to residuals and derivatives. Use Huber weights and evaluate a proposed orbit step at fixed covariance before estimating new weights. The fit attempts up to six steps. The resulting covariance is a working model. It cannot resolve common biases or prove convergence to a unique orbit.
- Independently refit the overlapping time spans using alternating even and odd training hours. Each solution uses both spacecraft, its own covariance estimates and a separate subset of training observations. The shared initial state, force model and gravity field limit independence. One of the two fits lacked support on segment 78, so no overlap credit is available there. Segment numbers in the interface start at one.
- Define an outage on the minute grid where neither spacecraft has any ground record within 60 s, with at least ten contiguous grid points inside the window. Test the withheld final quarter-hours of Ka-band rate and 60 s range change inside these outages. The default requires at least ten of each, RMS limits of 0.05 m/s and 3 m, and full-window Ka-band and available ground residuals within their limits. The two link products share data. They test relative motion along the line of sight.
- Compare RMS 3D velocity disagreement separately for each spacecraft during outages with a default 0.1 m/s limit. Integrate the differential kinetic term from each overlapping solution using the trapezoid rule. Compare their quadratically detrended difference to the mean waveform in RMS. Apply the design limit to both that ratio and the formal kinetic phase uncertainty. A gap test can supplement missing ground checks but cannot reverse an adequately sampled failed ground check. The upper table in the application distinguishes an original ground pass from a gap pass.

## AFS interpretation

GRAIL carried no AFS transmitters. The navigation example uses a **synthetic** Walker constellation and an ideal lunar surface receiver. For each circular transmitter the rate relative to the site is (Φsat − Φsite + (vsite² − vsat²)/2)/c². The site uses lunar harmonics through degree 64 and surface rotation. Satellite potential uses the monopole. The example isolates clock terms and omits message orbit errors, RF errors, Earth and Sun differential potentials, frame conventions and time-transfer noise. See [Ashby and Patla](https://doi.org/10.3847/1538-3881/ad643a) and the [NASA lunar timing study](https://ntrs.nasa.gov/citations/20250009447).

Default geometry uses 24 nodes at 4,800 km nominal altitude with ±9% variation, a 5° elevation mask and a site at 89.5° S, 35° E. Every five minutes for 24 hours, solve the line-of-sight range equations for 3D position and receiver clock. Reject fixes with fewer than four visible links or PDOP above 100. All 288 default epochs have a fix. Reset clock age at the requested cadence. With six-hour resets and gravity omitted, the largest transmitter 95th-percentile clock contribution to range is 144.06 m. The 95th-percentile receiver position error is 8.79 m. A common offset largely enters the receiver clock. Hourly resets in this idealized example reduce those figures to 23.30 m and 0.95 m.

The corrected scenario uses the selected window's RMS difference of scalar orbital speeds across both spacecraft as an illustrative independent 1σ speed uncertainty per transmitter. Map this uncertainty through v δv/c² and the linearized receiver solution. The displayed residual values are 95th percentiles of epoch RMS predictions. No GRAIL speed spread is a calibrated AFS error distribution. The provisional 40 m figure in [NASA LSIS Volume A, §2.2](https://www.nasa.gov/wp-content/uploads/2025/02/lunanet-signal-in-space-recommended-standard-augmented-forward-signal-vol-a.pdf#page=13) combines orbit and clock errors per transmitter. This experiment does not evaluate service compliance or guarantee actual user accuracy.

## Reproduce

Retain the completed [segmented scratch directory](segmented-orbits.md) including the correlated native binary and text solutions and survey.gz. With Node 24, Bash and OpenMP C++17, run from the repository root.

```sh
bash research/run-adaptive.sh DATA_DIR
node server/build.mjs
node server/check.mjs
node verify.cjs
AFS_EXAMPLE=grail-adaptive node adaptive-test.cjs DATA_DIR
AFS_EXAMPLE=grail-adaptive-16 node adaptive-test.cjs DATA_DIR 16
```

The native check perturbs only withheld Ka-band rates on the first segment and verifies identical fitted trajectory and covariance parameters. The archive uses one compressed summary and four lossless XOR state differences against the immutable correlated reference objects. Verify the generated manifest before changing its digest. To initialize the five new objects on a deployment use `node research/publish-multiday.cjs HTTPS_SITE_URL adaptive` after the reference objects are available. Use EDGE and RFURL for `node adaptive-browser.cjs`. Saved studies keep the parameter set, selected window and pinned data revision.
