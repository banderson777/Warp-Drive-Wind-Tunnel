# Joint GRAIL orbit estimation and gravitational time dilation

[Open the laboratory](https://gravitational-research-platform.ben-anderson534104.chatgpt.site/?lab=flight&source=jointorbits&v=78#afs-tx) · [Compare both phases and all methods](joint-comparison.csv) · [Check flight file hashes](joint-sources.json)

## Does velocity calibration reach 95% reliability at 5σ?

No configuration tested reaches the goal. The 197 study dates cover primary and extended science operations. We preserve all 838 original windows in 66 independent arcs, with three validation draws per window. Each row below uses the same 2,514 simulated optical trials. The lower bound addresses Monte Carlo noise only.

| Gravity and tracking | Withheld checks | Qualified windows | Detections | Rate | Lower bound |
|---|---|---:|---:|---:|---:|
| GLGM-3, Doppler only | Window | 172 | 1,471 | 58.51% | 54.92% |
| GLGM-3, joint | Window | 314 | 1,599 | 63.60% | 60.08% |
| GLGM-3, Doppler only | Full arc | 313 | 1,853 | 73.71% | 70.44% |
| GLGM-3, joint | Full arc | 535 | 2,049 | 81.50% | 78.59% |
| GRGM1200A, joint | Window | 318 | 1,604 | 63.80% | 60.28% |
| GRGM1200A, joint | Full arc | 522 | 2,037 | 81.03% | 78.08% |

Pooling gives every window the same tracking assessment as its arc and can mask brief errors or tracking gaps. The window test is the default. The GLGM-3 field predates GRAIL. GRGM1200A shares mission data with the observations, so use it for sensitivity testing. The earlier [Doppler-only study](multiday.md) documents the gravity fields, grid interpolation, station model and sampling.

GLGM-3 yields 53 paired arcs covering 676 windows. GRGM1200A yields 54 covering 690. Assigning a successful detection to every paired trial while keeping the same free velocity fit elsewhere gives 91.81% and 92.36%, respectively. These are ceilings under this fallback and these draws. A more complete reconstruction could change them. The first priority is recovering missing trajectories, then independently testing transverse velocity and correlated link biases.

## Flight measurements and assumed forces

- The [NASA PDS Level 1 archive](https://pds-geosciences.wustl.edu/grail/grail-l-lgrs-3-cdr-v1/grail_0101/level_1b/) supplies 394 THR1B thruster files, 394 MAS1B mass files and 197 KBR1C inter-satellite files. See the [product definitions](https://pds-geosciences.wustl.edu/grail/grail-l-lgrs-2-edr-v1/grail_0001/document/dpsis.htm) and [GRAIL orbit determination study](https://www.researchgate.net/publication/265727793_GRAIL_Orbit_Determination_for_the_Science_Phase_and_Extended_Mission).
- Sum quality-clear incremental on-times over eight attitude-control thrusters. Group activity with gaps up to 300 s. Round each on-time-weighted center to the nearest 15 s integration step. The 198 clusters indicate possible disturbances. Mass and thruster records do not specify main-engine ignition times or thrust vectors. Associate a mass step within 1,000 s with the nearest cluster. Each inertial impulse component has a zero-mean prior with scale 0.5 mm/s, widened to 0.1 m/s for mass losses above 4 g and 10 m/s above 100 g. Of 28 large-step candidates, 22 have fitted vectors under GLGM-3. Blank vectors in the export mean unsolved. The total on-time can exceed elapsed time because thrusters can fire together.
- The [JPL force analysis by Konopliv et al.](https://doi.org/10.1002/jgre.20097) motivates the order of magnitude. Use the most recent mass, an assumed effective reflective area of 5 m², 4.56 µPa at 1 AU, inverse square distance and a cylindrical 1,737.4 km lunar shadow. The anti-solar coefficient is 1 ± 0.3 before fitting, bounded at 0.25 and 1.75. The thermal proxy is a signed orbit-normal sinusoid with nominal amplitude 20% of uneclipsed radiation acceleration, driven by the projection of the anti-solar direction into the orbit and a fixed 30° phase offset. Its multiplier has prior 1 ± 1 and bounds −3 to 5. The thermal term continues through eclipse. These effective parameters can absorb unrelated errors. There is no spacecraft attitude, panel heat or temperature inversion.

## Joint estimation and checks

The orbit code starts from the earlier S-band fits or the training-only plane seeds when a fit is unavailable. Each spacecraft has one Cartesian state, two force parameters and three parameters per candidate impulse. The two spacecraft share one normal matrix. We integrate in both directions at 15 s steps, apply inverse velocity jumps when stepping backwards, and propagate the gravity Jacobian and force partials. The variational model freezes the force basis at each integration stage and omits shadow boundary derivatives. Each nonlinear trial recomputes the forces. Field-grid escapes, singular fits, insufficient samples and training RMS above 30 m/s can leave an arc unsolved.

Use corrected KBR1C range rate at minute epochs, adding light-time and antenna corrections. Apply the [tracking](build-tracking.cjs) flag and spike screen. Fit the projection of relative velocity on the evolving line between spacecraft, including the position derivative of that line. The robust fit uses Huber loss with cutoff five working standard deviations. Working scales are 0.05 m/s for S-band and 0.25 then 0.02 m/s for the inter-satellite link. They represent modeling tolerances. Keep every X-band pass, the last 15 UTC minutes per hour of S-band and minutes 45–59 of each arc-relative hour of Ka-band out of the normal equations. Also compare corrected 60 s range changes between consecutive held-out samples on the same link segment. Differencing cancels the unknown constant range offset. Range changes are diagnostic and share observations with the rates.

Across the 53 paired GLGM-3 arcs, 168,662 Ka-band samples entered the fits. The 56,406 reserved rates give a median arc RMS of 8.49 mm/s. The validation includes 52,527 range changes. The default gate needs at least ten samples per channel, RMS at most 0.5 m/s in each Doppler band on both spacecraft and at most 0.05 m/s for Ka-band. X-band removes pass offsets and slopes. S-band retains them. Published spacecraft states are excluded from the estimator.

The full inverse normal matrix, including cross-spacecraft terms, is scaled up when robust loss exceeds nominal degrees of freedom. We propagate the covariance through the integrated differential kinetic energy after quadratic detrending. Impulse times, model errors and serial correlations are outside this formal uncertainty. Qualifying windows also need fractional uncertainty at most 5% under the default design. These windows receive an assumed 5% velocity-scale uncertainty and 1% bias allowance. All other windows use the free-fit forecast. The optical templates still depend on mission navigation products. This analysis cannot establish an independently measured gravitational redshift. The reliability test requires the lower bounds for both detection and target margin to pass in the mission and each science phase.

## Reproduce and export

1. Follow [multi-day preparation](multiday.md) through the native fits. Retain the final +12 h seed run, all fitted binary files and survey.gz. Use Node 24, Bash and an OpenMP C++17 compiler.
2. Run `bash research/run-joint.sh DATA_DIR` in the project root. It retrieves missing mission products, records hashes and builds both joint archives. Use a directory free of prior joint outputs. Compare the source manifest and the printed data digest to the checked-in version. Compiler and math library differences can affect low-order bits. Review changes before updating the pinned digest.
3. Run `node server/build.mjs`, `node server/check.mjs`, `node verify.cjs` and `JOINT_EXAMPLE=grail-joint node joint-orbit-test.cjs DATA_DIR`. The last command replays the survey and exports the study, comparison, windows, arcs, impulses and one sample trajectory. The browser recomputes eligibility and the optical forecast from precomputed orbit solutions. It stores the settings and data revision for replay.
4. For deployment, initialize the four additional verified objects with `node research/publish-multiday.cjs HTTPS_SITE_URL joint`. Run `node joint-orbit-browser.cjs` with EDGE and RFURL set. The prior trajectory files and study digest remain available. The display uses 60 s float32 state samples. Scoring uses double precision before export. Arc IDs in CSV are zero-based, while the arc buttons count from one.
