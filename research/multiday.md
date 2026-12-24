# Continuous Doppler estimation with rotating lunar gravity

## What changed

The [laboratory](https://gravitational-research-platform.ben-anderson534104.chatgpt.site/?lab=flight&source=multiday&v=77#afs-tx) keeps the 838 survey windows and the same optical validation draws used in the [short-arc experiment](orbits.md). The default is GLGM-3 with a separate withheld check in each window. The higher-resolution experiment fits one six-component state for each spacecraft over an entire arc and propagates through occultations and tracking gaps. The 197 dates form 65 three-day arcs and a final two-day arc. States are independent at arc boundaries. There is no propagation through the hiatus between science phases.

Both fields yielded 53 paired arcs covering 676 survey windows. A remaining 162 windows have at least one missing solution and retain the free velocity fit. The [phase table](multiday-comparison.csv) includes the original denominator, the paired windows, the number with enough withheld data, those passing the RMS limits and those also passing the uncertainty test.

| Model | Withheld observations | Qualified | 5σ detections | Rate | Lower bound |
|---|---|---:|---:|---:|---:|
| Kepler | Window | 30 | 1,096 | 43.60% | 40.04% |
| GLGM-3 | Window | 172 | 1,471 | 58.51% | 54.92% |
| GLGM-3 | Full arc | 313 | 1,853 | 73.71% | 70.44% |
| GRGM1200A | Window | 208 | 1,499 | 59.63% | 56.05% |
| GRGM1200A | Full arc | 379 | 1,917 | 76.25% | 73.09% |

No tested case reaches 95%. The optimistic comparison grants every trial with both states a detection and keeps the free-fit draws in every other window. That gives 91.81% for both fields. This is a ceiling for that fallback and design on the same draws. It does not bound a different estimation method or a different hardware design.

## Gravity and independence

- The [Lunar Prospector GLGM-3 archive](https://pds-geosciences.wustl.edu/lunar/lp-l-rss-5-glgm3_gravity-v1/lp_1201/data/shadr/) supplies the full degree and order 150 control. The [NASA coefficient table](https://pds-geosciences.wustl.edu/lunar/lp-l-rss-5-glgm3_gravity-v1/lp_1201/data/shadr/gglp_glgm3150_sha.tab) predates GRAIL. Its 1,738 km reference radius and gravitational parameter come from the file header.
- [Goddard GRGM1200A](https://pgda.gsfc.nasa.gov/products/50) was estimated with GRAIL observations. The comparison uses the existing fully normalized coefficients through degree and order 180. The full degree-1200 model is outside this test. Differences include data sources, regularization and truncation, so they cannot be attributed exclusively to resolution.
- The clock survey sets the windows. No published spacecraft state, clock phase or inter-satellite range enters the dynamical normal equations. Only training S-band Doppler is used. The gravity field itself is a dependency in the GRGM1200A comparison. The optical experiment retains the original published survey templates. No result is an independent flight detection of gravitational redshift.

## Force model and numerical checks

The inertial frame is lunar-centred J2000. The satellite acceleration consists of the analytic monopole, the gradient of the rotating lunar harmonics and linear Earth and Sun tidal terms. The orientation uses DE421 lunar principal axes. Earth position comes from DE440s and the solar direction from Astronomy Engine. Rotations and tidal tensors are interpolated between five-minute knots. Latitude rings use fully normalized associated Legendre functions and Fourier synthesis. The nonspherical acceleration is cached on a quarter-degree grid with 6 km radial spacing. Six-point tensor interpolation and its derivatives supply the force and the variational equations. The grid extends across the poles. The integrator rejects states outside 1,728–1,840 km radius.

The check at 240 points per model compares the interpolated field against direct harmonic summation in the platform's reference implementation. RMS discrepancies in µm/s² were 0.00739 for GLGM-3 and 0.01675 for GRGM1200A. Maxima were 0.06494 and 0.10402. The test also differences the interpolation numerically to check the analytic spatial derivatives. This checks implementation consistency, without measuring the gravity field error or orbit accuracy.

## Fitting and validation

1. The original [Doppler preprocessing](orbits.md) selects one-second two-way counts at one-minute cadence, corrects the transmitter ramp, and uses approximate light time and station motion. UTC minutes 45–59 of every hour and all X-band data are withheld. The dynamical solver reads only training observations. Neither the initial state nor the best candidate uses withheld residuals.
2. Short Kepler solutions initialize a first GLGM-3 pass. The 31 spacecraft arcs below 0.15 m/s training RMS in that pass initialize a common plane trend with linear and monthly and half-monthly terms. This shares training information between the two satellites and across arcs. The final state fits have no plane constraint. Three candidate epochs near the midpoint and ±12 hours provide alternative starts. Each candidate uses a short training-only Kepler fit to seed its position and velocity.
3. Each fit integrates the state and 6 × 6 transition matrix forward and backward from the seed. Fourth-order Runge–Kutta steps are 15 seconds. Cubic Hermite interpolation supplies predictions and derivatives at measurement epochs. Damped differential corrections use growing half-widths of 6, 14 and 25 hours before solving the whole arc. Final passes use Huber weighting with a 0.25 m/s transition. Select the lowest training loss among candidates with valid propagation, at least 60 samples, an invertible normal matrix and raw RMS at most 30 m/s. The training RMS displayed in the lab is unweighted. Accepted estimates can still have poor predictive accuracy.
4. Validate on raw withheld S-band closing speeds and X-band residuals after removing pass offset and drift. Interpolate the one-minute trajectory with eight points at each held-out epoch. Require at least ten usable checks for each band and spacecraft and at most 0.5 m/s RMS by default. Window mode checks observations inside each window. Arc mode pools all checks within the same continuous fit. A successful pooled check can conceal a local problem. Window and arc counts cannot be treated as independent mission trials.
5. Approximate the covariance with the inverse weighted normal matrix times the weighted residual variance. Use the propagated velocity derivatives to integrate the derivative of kinetic clock phase. Remove quadratic drift and calculate the ratio of the root sum of propagated phase variances to the norm of the differential phase waveform. The spacecraft covariance blocks are treated as independent. This formal fraction omits cross-correlation, branch ambiguity and model bias. The multiplier lets researchers stress this approximation. Unresolved cases receive no calibration credit.
6. For qualifying windows, apply the selected optical design's assumed calibration (5% coefficient standard uncertainty and 1% bias limit by default). The formal fraction is a screening diagnostic, not a measured scale uncertainty. Other windows keep the free velocity fit. The earlier optimizer's reliability test requires the lower bounds for power-target attainment and noisy 5σ crossings to meet the goal overall and within both phases. Bounds use the same fixed-scenario Chernoff calculation and cover simulation draws only. Sharing one trajectory across multiple windows does not create extra independent flight experiments.

The dynamical model omits explicit spacecraft maneuvers, non-gravitational accelerations, time-varying lunar harmonics and full relativistic radio tracking. Holding out observations is useful for testing extrapolation. It cannot determine unobserved transverse velocity biases by itself.

## Reproduction

Use a separate writable data directory. Node 24, Bash and a C++17 compiler supporting OpenMP are sufficient. The solver can run in Linux or WSL.

1. Follow the [short-arc instructions](orbits.md) through the observation preparation step to create od-a.json and od-b.json. Keep de440s.bsp and the verified survey.gz. All spacecraft fits use the same original S-band and X-band preprocessing.
2. Run `bash research/run-multiday.sh DATA_DIR` from the repository root. The driver retrieves and verifies the GLGM-3 table, generates the force grids, runs both force checks and fits both models. The data directory holds scratch files. Use a fresh directory for a new run. The generated manifest and four gzip trajectory files are versioned. Differences in floating-point implementations can change solutions and hashes. Inspect any changed results before updating the pinned digest.
3. Run `node server/build.mjs`, `node server/check.mjs` and `node verify.cjs`. Run `node multiday-test.cjs DATA_DIR` to replay the complete optical study and test object integrity, malformed uploads and downloads. Set MULTIDAY_EXAMPLE to an output prefix to write example files.
4. A server deployment uses `node research/publish-multiday.cjs HTTPS_SITE_URL` to initialize the four public content-addressed objects. Only exact predeclared sizes and hashes are accepted. The application verifies each object before displaying it. The browser regression uses `node multiday-browser.cjs` with EDGE and RFURL.

The stored trajectory blocks contain 60-second samples of inertial position in km and velocity in km/s as little-endian float32 triples for A then B. Fits, covariance and scoring use double precision before export. The manifest supplies byte offsets, validity flags and model provenance. A missing spacecraft occupies an unused slot, and exports show blank values. Times are TDB seconds since J2000. The shaded region on the speed chart marks the selected survey window.
