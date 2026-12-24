# Reconstructing GRAIL orbits from two-way Doppler

## Result

A six-parameter lunar Kepler fit using only coherent S-band Doppler recovered both spacecraft in 576 of 838 survey intervals with the longer fitting arcs. Only 30 qualified for the conditional calibration scenario. None qualified in the extended science phase. The reference simulation gives 43.60% noisy 5σ crossings with this screen. This misses the 95% goal. Better forces, additional tracking and longer connected arcs could change the result.

| Screening or forecast | Within window | With 3 h on each side |
|---|---:|---:|
| Paired solutions | 261 | 576 |
| Enough held-out S and X observations | 239 | 343 |
| All four residual checks passed | 165 | 181 |
| Formal phase uncertainty at most 5% and checks passed | 29 | 30 |
| Conditional 5σ detections | 1,093 / 2,514 | 1,096 / 2,514 |
| Conditional rate | 43.48% | 43.60% |
| Lower simulation bound | 39.92% | 40.04% |
| Perfect detections wherever both fits exist | 56.72% | 81.70% |

## Independent information

The 197 survey dates, window keys and lengths come from the [existing survey](tracking.md). No GRAIL spacecraft ephemeris, inter-satellite ranging, clock reading, X-band frequency or held-out S-band observation enters the orbit estimator. The estimator uses an assumed near-polar family, lunar GM, the DE421 lunar orientation, station coordinates and JPL DE440s Earth and Moon positions. The survey schedule and optical forecast still depend on the published mission products. Only orbit estimation is independent of the published GRAIL states.

The [ODF manifest](orbit-sources.json) records 377 [NASA DSN orbit data files](https://pds-geosciences.wustl.edu/grail/grail-l-rss-2-edr-v1/grail_0201/odf/) covering the survey with boundary dates. The parser found 11,346,517 type-12 records. It samples valid same-station S/S one-second counts at second 30 each minute, checks spacecraft and receiver flags and requires an uplink ramp covering the transmit interval. Of 189,017 candidate samples, 170,434 remained after the date, ramp, duplicate and magnitude screens before window assignment. Time tags are seconds from 1950 UTC. Minutes 45 through 59 of every UTC hour are withheld globally, including from adjacent padded fits. All [X-band files](tracking-sources.json) are separate from orbit fitting. Padded fits can reuse training data, so windows are not independent flight experiments.

See the [TRK-2-18 format](https://pds-geosciences.wustl.edu/radiosciencedocs/urn-nasa-pds-radiosci_documentation/DSN_TRK-2-18/dsn_trk-2-18.2008-02-29.pdf) for bit fields and [Moyer](https://descanso.jpl.nasa.gov/monograph/series2/Descanso2_all.pdf) for full DSN modeling. The implementation uses an approximate closing-speed convention. With signed Doppler count D in Hz, record reference R in Hz and ramped uplink F at the estimated transmit midpoint, the equivalent speed is c × (R − D × 221/240 − F) / (2F). The ramp is evaluated two geometric light times before reception. Reject missing or discontinuous ramps and speeds outside ±5 km/s. This is a first-order conversion. A frequency ramp varying within one linear segment averages to its midpoint value.

The [DE440s kernel](https://naif.jpl.nasa.gov/pub/naif/generic_kernels/spk/planets/de440s.bsp) supplies geocentric lunar position and velocity by differentiation of type-2 Chebyshev polynomials. [Station locations](https://naif.jpl.nasa.gov/pub/naif/generic_kernels/fk/stations/earth_topo_260814.tf) include [legacy DSS-27](https://naif.jpl.nasa.gov/pipermail/spice_announce/2004-September/000024.html). Astronomy Engine supplies sidereal rotation and precession. The station state is shifted approximately to lunar bounce time. The model omits full two-leg light time, station displacements, precise Earth orientation, media, transponder delays and relativistic frequency transfer. Residuals include these approximations.

## Estimation and blind checks

- Fit the semimajor axis, two eccentricity components, mean argument of latitude, ascending node and inclination at the window midpoint. The axes are inertially fixed to the lunar principal axes at that midpoint. State-vector CSV times are TDB seconds since J2000. Positions are lunar-centred km and velocities are km/s. The JSON vector q contains a/1800 km, e cos ω, e sin ω, mean argument of latitude, node and inclination. Angles are radians.
- Require at least 40 training samples over at least 90 minutes. Estimate phase from a sinusoidal fit at trial axes of 1,755, 1,795 and 1,835 km with 24 candidate nodes. Retain four projected-orbit branches. Minimize unweighted range-rate residuals using damped nonlinear least squares with central finite differences. Select the admissible fit with the lowest training RMS. The spherical model uses GM = 4,902.8 km³/s². Reject degenerate normal matrices, fits above 30 m/s RMS, pericentres below 1,730 km, eccentricities near or above 0.04 and inclination offsets near or above 0.12 rad from polar. Semimajor axes stay between 1,737 and 1,900 km. These broad numerical filters do not establish terrain clearance or actual flight feasibility.
- Compare the frozen solutions with withheld two-way samples inside the window. Separately score one-way X-band frequencies after removing offset and drift on each continuous station stretch of ten or more epochs. This tests variation and cannot check constant or linear X-band errors. No withheld residual is used to select the orbital branch. Default checks require ten observations in each band for each spacecraft, with each RMS at most 0.5 m/s. This adjustable engineering screen has no claim to a calibrated false-alarm probability.
- Approximate the fit covariance by the inverse normal matrix times residual variance with six fitted parameters. Integrate each craft's speed squared divided by twice the speed of light squared at one-minute cadence. Remove quadratic clock drift from those accumulated phases. Propagate both covariances using numerical derivatives. The formal fraction is the square root of the summed phase-error variance divided by the norm of the differential phase vector, equivalently √tr(J C Jᵀ) / ‖phase B − phase A‖. Assume independent state errors across spacecraft. Singular or missing solutions never receive calibration credit.
- This diagnostic ignores common station errors, gravity harmonics, maneuvers, non-gravitational forces, systematic bias and discrete mirror ambiguity. Residuals along the line of sight do not bound every component of velocity. In particular, two-body orbital energy tightly couples potential and kinetic signatures. A low formal fraction cannot show independent measured gravitational time dilation.

## Optical forecast

The [reference optimizer](../README.md) selects a hardware design using the original simulated optical experiment. For each fit that meets the withheld checks and formal fraction threshold, assume the selected calibration (default 5% scale uncertainty and 1% bias bound). No measured bias certificate is inferred. Elsewhere preserve the paired free-fit result. The perfect-pair scenario credits every paired orbit with a detection while holding the free-fit outcomes fixed in uncovered windows. It bounds that specific fallback on these draws. The three validation draws per interval are synthetic. The 95% test uses lower bounds on both power-target attainment and noisy crossings overall and by phase. Simulation bounds use the original Chernoff calculation and exclude model error and repeated threshold tuning. The measured flight reliability is left unknown.

## Reproduce with Node 24

1. Run `node reconstruction-test.cjs` for archive checks and synthetic recovery tests on six orbital orientations. Run `node verify.cjs` for platform regression tests.
2. Download the [verified survey.gz](https://gravitational-research-platform.ben-anderson534104.chatgpt.site/grail-data/2f63f33b2e688664822c46eb0da9bd0fa9fc6a5c5d6e3b4ae2ad0fef00a6eb1e) to a separate DATA_DIR. Run `node research/fetch-sband.cjs DATA_DIR` to download the ODF files and DE440s. Run `node research/fetch-tracking.cjs DATA_DIR` to populate the earlier Doppler cache. Allow several GB of space.
3. Run `node research/prepare-orbits.cjs DATA_DIR` and then `node research/build-orbits.cjs DATA_DIR`. The first writes external observation caches and the source manifest. The second performs both orbit fits and builds the derived browser data. Compare the hashes with the committed versions. A different solver or floating-point implementation can change the digest.
4. Run `node reconstruction-test.cjs DATA_DIR` for the mission replay. Set ORBIT_EXAMPLE to a file prefix to write JSON and CSVs. The browser verifies the survey ID and derived data hash and recomputes the checks, trajectory traces and conditional scores. `node orbit-browser.cjs` uses Playwright, EDGE and RFURL to test interaction, exports and guest notebook replay.
