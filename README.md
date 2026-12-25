# Gravitational Research Platform

Exploring Warp Theory, Worm Holes, Gravity Wells, and their Effects

## LRO tracking validation

[Compare LRO radio and laser observations](https://gravitational-research-platform.ben-anderson534104.chatgpt.site/?lab=flight&source=lrocheck&v=85#afs-tx) with two lunar gravity models. The [reproducible study](research/lro-validation.md) tests the lunar clock term on held-out data and measures how simulated AFS positions respond to tracking discrepancies.

## AFS without lunar surface laser stations

[Compare radio and optical spacecraft ranging](https://gravitational-research-platform.ben-anderson534104.chatgpt.site/?lab=flight&source=space&v=84#afs-tx) with and without Earth support. The [seven-day study](research/afs-space.md) separates published benchmarks from engineering targets, tests shared orbit uncertainty and shows how gravity models change predicted clock time on a public LRO trajectory.

## Combined tracking for lunar AFS

[Compare ground radio, inter-satellite ranging and laser ranging](https://gravitational-research-platform.ben-anderson534104.chatgpt.site/?lab=flight&source=corrections&v=83#afs-tx) with all seven tracking combinations, a no-tracking control and a perfect-orbit comparison. The [seven-day study](research/afs-ranging.md) reports which simulated designs met the meter and centimeter criteria after clock instability, receiver noise and correction latency.

## AFS navigation with realistic errors

[Run the expanded corrections lab](https://gravitational-research-platform.ben-anderson534104.chatgpt.site/?lab=flight&source=corrections&v=82#afs-tx) to test transmitter instability, correlated orbit errors, receiver tracking, multipath and delayed or lost updates. The [seven-day simulation study](research/afs-noise.md) compares a LANS-scale baseline with two prospective designs and records how often the receiver met 1 m and 1 cm targets.

## Continuous AFS clock corrections

[Open the correction simulator](https://gravitational-research-platform.ben-anderson534104.chatgpt.site/?lab=flight&source=corrections&v=81#afs-tx) to compare clock prediction methods on archived LRO and GRAIL orbits. Test how lunar gravity, velocity, signal travel time and per-link errors affect timing and 3D navigation with simulated AFS relays. The [seven daily replays](research/continuous-afs.md) give the tested update intervals and separate clock and orbit error limits for 1 m and 1 cm targets.

## Gravitational clock signals, tracking gaps and AFS

[Open the adaptive GRAIL and AFS laboratory](https://gravitational-research-platform.ben-anderson534104.chatgpt.site/?lab=flight&source=adaptive&v=80#afs-tx). Inspect the gravitational signature left after removing motion, estimate error covariance from tracking residuals and compare overlapping trajectories during ground outages. A separate 24-hour receiver simulation shows the effect of clock corrections and update intervals on AFS time, range and position.

The 13,408-trial repeat reached 70.88% with independent GLGM-3 gravity and 91.00% with GRGM1200A, which incorporates GRAIL measurements. Both miss the 95% reliability criterion for 5σ detection. See the [methods, mission results and caveats](research/adaptive-afs.md).

## Recovering missing GRAIL orbits under correlated tracking errors

[Explore segmented estimation](https://gravitational-research-platform.ben-anderson534104.chatgpt.site/?lab=flight&source=segments&v=79#afs-tx). The GLGM-3 experiment recovers 146 missing windows and evaluates both spacecraft over 822 of 838 windows. The correlated tracking scenario gives 65.35% conditional detections with local checks and 83.29% with validation pooled within each segment. Both miss the 95% target. Compare independent and correlated fits, inspect residual correlations, and export the recovery records. The [methods and results](research/segmented-orbits.md) explain the limitations.

## Can joint GRAIL tracking reach 95% reliability at 5σ?

[Open the joint estimator](https://gravitational-research-platform.ben-anderson534104.chatgpt.site/?lab=flight&source=jointorbits&v=78#afs-tx) to compare two lunar fields with and without spacecraft force estimates and inter-satellite ranging. Inspect 198 possible maneuver events, change the withheld Ka-band error limit, and export the fitted impulses and trajectories. The default GLGM-3 forecast rises from 58.51% to 63.60%. Pooling validation data by arc gives 81.50%. Neither supports a claim of 95% reliability. The [research guide](research/joint-orbits.md) explains the measured inputs, assumed optical instrument, missing coverage and reproduction steps.

## Can continuous orbits and higher-resolution lunar gravity reach 95% at 5σ?

The [multi-day GRAIL laboratory](https://gravitational-research-platform.ben-anderson534104.chatgpt.site/?lab=flight&source=multiday&v=77#afs-tx) estimates one trajectory per spacecraft across each of 66 arcs spanning 197 science dates. Both gravity solutions recovered paired orbits in 53 arcs covering 676 of 838 survey windows. The same 2,514 optical trials are used in all five comparisons.

| Gravity and fit | Withheld checks | Qualifying windows | Simulated 5σ crossings |
|---|---|---:|---:|
| Short Kepler fits | Each window | 30 | 43.60% |
| GLGM-3, degree 150 | Each window | 172 | 58.51% |
| GLGM-3, degree 150 | Whole arc | 313 | 73.71% |
| GRGM1200A, degree 180 | Each window | 208 | 59.63% |
| GRGM1200A, degree 180 | Whole arc | 379 | 76.25% |

**The 95% goal remains unverified.** The default GLGM-3 field predates GRAIL. GRGM1200A incorporates GRAIL measurements. Pooling checks over an arc can credit a window without local tracking. Even granting every paired fit a detection gave 91.81% with the same free-fit outcomes elsewhere. These optical results are conditional forecasts.

See the [estimation method](research/multiday.md), [phase comparison](research/multiday-comparison.csv), [arc fits](research/multiday-arcs.csv) and [window results](research/multiday-windows.csv). Select a square to inspect a complete trajectory or export its one-minute state vectors.

## Can independent orbit reconstruction support 95% reliability at 5σ?

The [GRAIL orbit reconstruction laboratory](https://gravitational-research-platform.ben-anderson534104.chatgpt.site/?lab=flight&source=orbits&v=76#afs-tx) fits each spacecraft separately from two-way DSN S-band Doppler, withholding the final quarter of every UTC hour and all X-band data. The fits use no published GRAIL spacecraft states. The laboratory compares fits inside each survey interval with fits extended up to three hours on each side.

**The tested design falls short of 95%.** Extended fits recovered both orbits in 576 of 838 intervals. Of those, 343 had enough independent checks, 181 met the withheld RMS limits and 30 met the formal uncertainty screen. The optical simulation then gave 1,096 detections in 2,514 trials (43.60%). Even crediting every paired window with a detection yielded 81.70% with the same fallback elsewhere. These are simulated 5σ crossings. The independent orbit fits alone cannot establish the accuracy of a gravitational redshift measurement.

Inspect the [model and limitations](research/orbits.md), [unextended](research/orbits-summary-0.csv) and [extended](research/orbits-summary-180.csv) forecasts, [interval checks](research/orbits-intervals.csv), [sample trajectory](research/orbits-states.csv) and [ODF manifest](research/orbit-sources.json).

## Can GRAIL tracking independently calibrate the velocity term?

The [Doppler and ranging laboratory](https://gravitational-research-platform.ben-anderson534104.chatgpt.site/?lab=flight&source=tracking&v=75#afs-tx) finds **insufficient evidence for 95% reliability at 5σ**. The GRAIL orbits already incorporate these tracking observables. A comparison against those orbits measures consistency. It cannot supply an independent velocity uncertainty.

Among 838 intervals on 197 survey dates, 457 had simultaneous same-station X-band Doppler on both spacecraft and Ka-band range rate. Of these, 439 supported both fits and 418 passed the default common-scale check. Assuming a separate calibration only in those 418 intervals gave 1,729 simulated detections in 2,514 trials (68.77%). Even granting a detection for every trial with any overlap gave 71.68% with this design and the same free fits elsewhere. No spacecraft optical redshift measurement is claimed.

See the [methods and limitations](research/tracking.md), [phase comparison](research/tracking-summary.csv), [interval results](research/tracking-rows.csv) and [NASA source manifest](research/tracking-sources.json). Change the fit threshold or tolerance, inspect a gap or a fitted interval, and export the results. Notebook replay preserves the settings, archive digest and interval selection.

## Can better clocks and orbit estimates separate gravitational and kinetic time dilation?

Open the [clock and orbit optimizer](https://gravitational-research-platform.ben-anderson534104.chatgpt.site/?lab=flight&source=redshift&v=74#afs-tx). The model clears the 95% reliability goal in both phases **only with an assumed independent calibration of the velocity term**. This is a sensitivity experiment with simulated optical observations. It does not establish a measured redshift, a working lunar calibration system or optical-only detection across the mission.

The [search](research/redshift-designs.csv) holds the previous optimizer’s selected comb hardware fixed. The selected alternative has fractional clock instability 10⁻¹⁷ at 1 s, a 2 × 10⁻¹⁹ floor at one hour, 10 mm radial uncertainty and 10 µm/s speed uncertainty. A separate, hypothetical measurement constrains the dimensionless velocity-template coefficient to 5% standard uncertainty with a 1% absolute bias bound. Four designs tied on target counts. These values are illustrative design points, not minimum hardware requirements.

| Fit on 2,514 validation cases | Protected 5σ | 95% power target | Simulated 5σ detections |
|---|---:|---:|---:|
| Starting clocks and orbits, free velocity | 42.48% | 15.83% | 38.62% |
| Selected clocks and orbits, free velocity | 44.59% | 17.98% | 40.02% |
| Selected design with independent calibration | 99.64% | 99.28% | 99.72% |

The [phase results](research/redshift-validation.csv) show lower confidence bounds of 97.86% in the primary phase and 98.21% in the extended phase for exceeding the protected 6.645σ target. The corresponding bounds for simulated detections are 98.29% and 99.28%. Six [intervals](research/redshift-intervals.csv) missed the power target. They last 9–31 minutes. The March 17 reference interval has only seven usable observations. All short intervals remain in the denominator. Use **Inspect a missed target** to examine the failures and download their records.

### Separating the two signals

The filter whitens clock and orbit errors, then eliminates offset, drift, quadratic drift, periodic terms and coupling to range rate. For the residual velocity and gravity columns let the triangular factor have rows (a, b) and (0, d). Their signed correlation is b / hypot(b, d). With both scales free the nominal gravity score is d. With an independent velocity-scale measurement of uncertainty s it becomes √[d² + b²/(1 + a²s²)]. The calibration enters once per interval. In the interface a zero σ explicitly disables calibration. The known-velocity curve shows the limiting case of exact external information.

For example, the [September 14 sweep](research/redshift-calibration.csv) has a residual template correlation of 0.999775. That near-degeneracy explains why calibration matters. The optimizer subtracts twice the summed thermal, cyclic and calibration leakage in significance units to allow opposite biases under the null and signal. The calibration contribution on each side is |ab| × bias / [(1 + a²s²) × nominal score]. The independent coefficient error and the modeled time-varying orbital state errors represent different uncertainties. A flight test would need external information whose calibration and covariance are verified independently of the gravity fit.

### Reproduction and limits

Use two levels for 16 designs or three for 36. Clock endpoints pair short-term stability and clock floor. Orbit endpoints pair radial and speed errors. The third level uses geometric midpoints. Each pair tests the free fit and twice, once and half the chosen scale uncertainty. Set the scale uncertainty to zero for an optical-only search. Ranking favors target crossings, then 5σ crossings, then less reliance on calibration, then summed scores capped one sigma above target. A separate three-level check with seed 740237 and six validation draws per interval chose the same settings.

The default compares one paired search draw per interval and three [fresh validation draws](research/redshift-checks.csv) for each of 838 intervals across [197 survey days](research/redshift-days.csv). Each trial tests the protected score and samples a standard normal residual added to that score for a one-sided 5σ detection. Unresolved fits and zero protected scores count as failures. Under the assumed Gaussian linear model, this samples the standardized fit distribution. It does not empirically verify a 5σ false-alarm probability. The selected-interval replay also simulates the full time series with paired signal and null injections.

For an observed rate p over N cases, the lower bound q solves N × D(p ‖ q) = ln(36 / 0.05), where D is Bernoulli relative entropy. The [exponential bound](https://doi.org/10.1080/01621459.1963.10500830) covers independent draws with different success probabilities. A union bound covers four metrics, three fits and three populations. Passing requires both the target and detection lower bounds to reach the selected goal overall and in each phase. Bounds describe simulation sampling uncertainty for one fixed study. They exclude model errors, tuning across runs and common failures across days. They do not guarantee uninterrupted operation or success in every interval.

For context see the [Galileo redshift test](https://doi.org/10.1103/PhysRevLett.121.231101), [NIST clock measurements](https://www.nist.gov/publications/high-stability-single-ion-clock-55-x-10-19-systematic-uncertainty) and [LRO orbit determination](https://www.sciencedirect.com/science/article/abs/pii/S0032063317301435). Run `node redshift-test.cjs` for offline checks or append the verified survey folder for the full scan. Set `REDSHIFT_EXAMPLE` to an output prefix for JSON and CSVs. The browser test `redshift-browser.cjs` uses EDGE and RFURL.

## Can one comb design reach 95% reliability over the GRAIL survey?

Open the [mission optimizer](https://gravitational-research-platform.ben-anderson534104.chatgpt.site/?lab=flight&source=optimize&v=73#afs-tx). Both mission phases are included. Adjust the starting and alternate subsystem settings, choose two or three levels per subsystem, and run the search. Select a day to investigate its strongest reference interval, change the interval to examine a weaker one, and save or share the configuration. Downloads include fitted draws, interval results, design rankings, daily summaries and the full study.

**The three mitigations alone fall short of 95% under the default clock, orbit and estimator assumptions.** The optimized design passes 1,424 of 3,352 validation cases. Even the relaxed ideal link can reach 5σ in only 382 of 838 intervals. Requiring reliability in every interval would be stricter still.

| Validation case | Protected 5σ | 95% lower bound | At 90% detection power |
|---|---:|---:|---:|
| No mitigation | 39.14% | 36.08% | 18.08% |
| Starting design | 41.80% | 38.73% | 19.06% |
| Selected design | 42.48% | 39.42% | 19.21% |

See [validation by phase](research/mission-optimizer-validation.csv), [all intervals](research/mission-optimizer-intervals.csv) and [197 survey days](research/mission-optimizer-days.csv). In the primary phase, no six-hour-capped interval reaches 5σ even with the ideal link. The extended phase alone gives 78.07% with the optimized design. The survey covers the available matched measurements and excludes unobserved periods. Days, gaps and clock arc changes restart the fit. Short eligible tails count equally. This metric describes a randomly chosen interval and exposure, independent of its duration. It does not describe continuous lock, mission availability by elapsed time or a joint discovery across all epochs.

### Search and validation

The default [eight designs](research/mission-optimizer-designs.csv) combine two choices each for thermal control, shielding and isolation. Three levels include midpoints for 27 combinations. Each subsystem changes as a group. The optimizer tests one fixed design for the whole survey, with two matched search draws per interval. It ranks by target crossings, then bare 5σ crossings, then the sum of protected scores capped at target plus one, then design ID. The sum uses only intervals whose ideal link could reach 5σ. The default target of 5σ has 50% nominal detection probability. Select 90% to optimize for 6.282σ.

Designs 4 and 8 tied with 711 passes in 1,676 search cases. Design 8 won on the capped score. It cancels 99% of cooling up to 4 K with 0.001 K controller noise, transmits 10% of new dose and retains 10% of the reset rate. Its mount resonance is 6 Hz with 0.08 damping. These alternate settings are illustrative performance targets without a mass, power or cost constraint. This search cannot establish a unique physical optimum or validate hardware.

The winning design, starting design and unmitigated link share four fresh validation draws per interval. Matched draws use common forcing and potential resets. Draws are independent across intervals, with the exposure model described below. All intervals remain in the denominator. For each validation proportion p over N cases the lower bound is max(0, p − √[ln(27/0.05)/(2N)]). The [Hoeffding inequality](https://doi.org/10.1080/01621459.1963.10500830) and a union bound cover three populations, three designs and three thresholds simultaneously. This covers Monte Carlo uncertainty for one fixed search. Repeated tuning, physical model uncertainty and correlated multi-day failures are outside that guarantee. The selected-interval binomial test remains separate.

As a sensitivity check, set three levels per subsystem and seed 734953, keeping the default exposure counts. This 27-design search selected the same hardware with 1,423 of 3,352 independent validation cases at 5σ (42.45%). Three mount choices tied on search crossings. The purple threshold on the reference chart is for the two reference cases and their eligible prefixes. It is separate from both hardware selection and the validation bounds.

### What would closing the gap require?

The ideal fit restores every matched observation, removes reacquisition offsets, sets receiver noise to its floor and omits systematic penalties. Clock, orbit, correlated delay, sampling mismatch and nuisance parameters stay fixed. Removing observations or adding independent noise cannot increase information in this linear model. Intervals below 5σ on the ideal fit are counted as failures without redundant simulated fits. The [duration sweep](research/mission-optimizer-durations.csv) repartitions the survey for each cap. A 24-hour cap allows 141 of 264 ideal intervals to pass (53.41%). At the six-hour cap at least 797 of 838 must pass to reach 95%. The 797th strongest ideal score would need a 7.48-fold increase. This is a uniform signal-to-uncertainty requirement, not a specification for a particular clock.

Run `node optimizer-test.cjs` for offline checks or append the folder with the verified survey.gz for the full replay. Set `OPTIMIZER_EXAMPLE` to an output prefix to regenerate the study. The browser test `optimizer-browser.cjs` uses EDGE and RFURL.

## Can active control, shielding and isolation make 5σ detection reliable?

Open [Comb stabilization](https://gravitational-research-platform.ben-anderson534104.chatgpt.site/?lab=flight&source=stabilization&v=72#afs-tx). Compare the unmodified link with all three mitigations across the mission. Select an interval to run all eight combinations on paired exposure histories. Change the hardware, environment or target, then choose **Compare mitigations**. Save and share the configuration and interval or export the results and individual exposure histories.

**The answer depends on the orbit interval.** In the [reference replay](research/stabilization-160-intervals.csv) with seed 4815, 351 of 838 intervals retained protected 5σ with all three mitigations, up from 328 without them. Of these, 161 reached 90% detection power, up from 151. A one-sided Bonferroni search over 272,554 durations and two configurations raises the threshold to 7.124σ, reached by 108 versus 96 intervals. The five-case study below uses a different search penalty. These are counts for one simulated mission history.

### Reliability at fixed geometry

On 14 September 2012 from 12:02 to 18:02 UTC, the original study was close to the 90% power boundary. All configurations reached bare 5σ on all 512 histories. Requiring 90% detection probability raises the protected target to 6.282σ. The [initial 160 histories](research/stabilization-160-controls.csv) gave 157 successes with all three mitigations. The lower bound of 93.48% falls short of the chosen 95% reliability goal. Select **Check 512 histories** to reproduce the [separate sample](research/stabilization-512-controls.csv) using seed 724816.

| Configuration | Histories at 90% power | Lower confidence bound | Median protected score |
|---|---:|---:|---:|
| No mitigation | 143 / 512 | 23.09% | 6.253σ |
| Active thermal control | 498 / 512 | 94.91% | 6.469σ |
| Radiation shield | 155 / 512 | 25.30% | 6.258σ |
| Vibration isolation | 466 / 512 | 87.39% | 6.338σ |
| Thermal control and shield | 502 / 512 | 95.94% | 6.470σ |
| All three | 502 / 512 | 95.94% | 6.520σ |

Isolation made a larger difference on [7 September, 00:00–06:00 UTC](research/stabilization-recovery.csv), the earliest interval to cross 5σ with mitigation in the reference replay. Select 50% detection probability for the bare 5σ threshold and use the same 512-history setting. No history passed without isolation. All three mitigations together passed 474 times, with an 89.20% lower bound. **This interval still misses the reliability goal.**

Each simulated history independently scales eclipse cooling, radiation exposure, acceleration and drive frequency with uniform factors from 0.75 to 1.25 by default. Each factor stays constant for that history. Radiation scales both accumulated new dose and the Poisson reset rate. The paired cases share the same factors, pointing draws and potential upset events including recovery from prior minutes. After accounting for link losses, the estimator projects signed residual thermal delay and cyclic leakage as described below. Each success concerns the final fit over the interval, allowing gaps. The nominal signal injections shown below the chart are a separate test.

For each target we invert the binomial tail at 0.05/8 to obtain simultaneous one-sided 95% lower confidence bounds across the eight configurations for a fixed interval. A configuration qualifies if its lower bound reaches the selected reliability goal. Bounds describe simulation sampling error under the assumed distributions. They exclude selection across intervals, tuning, repeated runs and uncertainty in the physical model. Neither an isolated success nor this study establishes sustained flight performance.

### Engineering assumptions to replace with measurements

- **Active thermal control.** Cancel 90% of each lagged bench excursion up to 2 K per bench. Independent 0.005 K RMS minute errors at both terminals contribute √2 × 0.005 × 50 fs in quadrature. [NIST’s optical transfer study](https://tsapps.nist.gov/publication/get_pdf.cfm?pub_id=920254) reports enclosure suppression and control thermistor stability. This simplified response omits loop transients and correlated sensor error.
- **Shielding.** Default residual dose and upset rate are each 50%. Prior dose is unchanged. These are independent design assumptions. [NASA’s shielding guidance](https://www.nasa.gov/smallsat-institute/sst-soa/structures-materials-and-mechanisms/) discusses particle and material dependence. Use transport and device data for the actual design.
- **Isolation.** For a 60 Hz disturbance, 15 Hz natural frequency and damping ratio ζ = 0.15, the base-to-bench acceleration gain is 0.104. With frequency ratio r, the gain is √[(1 + (2ζr)²) / ((1 − r²)² + (2ζr)²)]. A near-resonant input can worsen both jitter and lock. See the [CubeSat vibration study](https://s3vi.ndc.nasa.gov/ssri-kb/static/resources/19160715.pdf). Replace the single-frequency scenario with measured spectra before hardware selection.

Run `node stabilization-test.cjs` for offline checks or append the verified survey folder for both samples and the September 7 comparison. Set `STABILIZATION_EXAMPLE` to a file prefix to regenerate the CSVs and full JSON studies. The Playwright test `stabilization-browser.cjs` uses EDGE and RFURL. The notebooks preserve the inputs and focus for deterministic replay.

## Can frequency combs retain 5σ through lunar environmental changes?

Open [Comb environmental tests](https://gravitational-research-platform.ben-anderson534104.chatgpt.site/?lab=flight&source=environment&v=71#afs-tx) and choose either comb receiver. Compare the same 838 intervals in all five environments, inspect a minute trace and adjust the inputs to reflect your terminal. Save, share or export the study. The results are conditional forecasts for synthetic optical measurements on GRAIL trajectories. GRAIL carried no such comb payload.

| Scenario | Expected 5σ | Protected 5σ | Protected 90% power | Protected search threshold |
|---|---:|---:|---:|---:|
| No added environmental stress | 359 | 356 | 161 | 103 |
| Thermal only | 359 | 343 | 158 | 100 |
| Radiation only | 357 | 354 | 161 | 102 |
| Vibration only | 344 | 342 | 159 | 99 |
| Combined | 342 | 328 | 151 | 90 |

The [case comparison](research/lunar-comb-comparison.csv) uses the 300 km projection and link settings below. The strongest [interval](research/lunar-comb-intervals.csv) on 6 December 2012, 17:13–23:13 UTC, retains **13.78σ** with 331 usable [minutes](research/lunar-comb-trace.csv). In its [stress sweep](research/lunar-comb-sweep.csv), multiplying both acceleration levels by 50 reduces the score to 4.68σ. Independently, adding 60 Gy at the assumed loss coefficient eliminates the link. These extremes probe failure modes. They are extrapolations beyond the evidence for flight hardware.

### Environmental inputs and evidence

- **Thermal response.** For both vehicles at 280,129 matched epochs, rotate the Moon-to-Sun vector from Astronomy Engine into the DE421 lunar principal-axis frame. A cylindrical shadow uses a 1737.4 km Moon. Ignore penumbra, terrain and spacecraft attitude. First-order benches cool toward −1 K and −0.8 K in shadow and warm toward zero in sunlight, with a 15-minute time constant. Each continuous record starts at equilibrium. The temperature states persist across fit boundaries and reset after gaps. Multiply the signed B minus A temperature change by 50 fs/K, a fiber-path estimate from [NIST, Fig. 15](https://tsapps.nist.gov/publication/get_pdf.cfm?pub_id=920254). The experiment also saw excess system drift. Calibrate the residual on complete terminals.
- **Radiation.** [Chang’e 4](https://doi.org/10.1126/sciadv.aaz1334) measured 13.2 µGy/h in silicon on the lunar surface. Use the equivalent 0.3168 mGy/day only as a reference scale. Elapsed time since the first survey record includes gaps. The assumed net attenuation is 1 dB/Gy. A separate seeded process gives each observed minute a reset probability of 1 − exp(−1/1440), with ten minutes of recovery per event. No events are drawn inside gaps. [ESA ERDURAC](https://www.esa.int/articles/an-erbium-doped-fiber-optical-frequency-comb) demonstrated operation to 1 kGy. Its irradiation test does not specify timing stability, shielding, in-orbit attenuation or event rates.
- **Vibration.** A repeating 90-minute schedule spends ten minutes at 0.05 g RMS and the remainder at 0.005 g. A hypothetical 100 fs/g effective one-minute response adds 5 or 0.5 fs RMS in quadrature. Above 0.5 g the model drops lock. [NIST’s shaker test](https://tf.boulder.nist.gov/general/pdf/2801.pdf) motivates that test point. Actual tolerance and timing depend on the vibration spectrum, isolation, resonances and servo response.

For each fit, project the differential thermal waveform through the full estimator. Add its absolute scale leakage to the cyclic bound below. Subtract twice the summed bound from nominal significance, clipping at zero. This allows opposite systematic shifts in the signal and null cases. Solve the same linear relation for the largest fs/K consistent with protected 5σ. The chart, first crossings, receiver limits and Gaussian trial pairs show nominal behavior with outages and jitter included. Protected counts use the final fit of each interval. The 7.249σ search threshold covers 272,554 prefixes times five environments in one run. It excludes other receiver choices, reruns and exploratory sweeps. Changing the seed changes pointing and reset history. This single-history calculation cannot establish mission reliability or flight qualification.

Run `node comb-test.cjs` for offline checks. Add the folder containing the verified survey.gz to reproduce the catalog. Set `COMB_EXAMPLE` to a file prefix for CSVs and the full JSON study. Run `node comb-build.cjs <folder>` with the survey and 394 GNV1B files to rebuild the two-bit eclipse masks. The worker checks the mask digest and survey identity. Run `node comb-browser.cjs` with EDGE and RFURL for the browser tests.

## Could an optical clock link alone measure lunar time dilation?

Open [Lunar optical transfer](https://gravitational-research-platform.ben-anderson534104.chatgpt.site/?lab=flight&source=optical&v=70#afs-tx). Choose a receiver, adjust the clocks and terminal assumptions, then compare technologies. Inspect a stretch, switch between signal strength, power and geometry, and export the study or save it for replay.

**An emerging comb link clears the modeled threshold under favorable assumptions. The flight-based pulsed scenarios fall short.** The fit uses simulated optical time differences without AFS, laser orbit updates or auxiliary Doppler observations. It still requires a trajectory and gravitational model. These forecasts do not demonstrate the operation of a lunar optical clock payload.

| Receiver projection | Peak expected significance | Intervals at 5σ | Intervals at 90% power | Search threshold met |
|---|---:|---:|---:|---:|
| Frequency comb, 300 km ground study | 14.40σ | 359 | 165 | 105 |
| Frequency comb, low turbulence | 14.43σ | 361 | 167 | 105 |
| Space laser, optimistic 2 ps at 1 s | 2.07σ | 0 | 0 | 0 |
| Space laser, 5 ps at 1 s | 0.91σ | 0 | 0 | 0 |
| Hypothetical 10 fs per minute | 8.78σ | 67 | 34 | 13 |

The [six-hour catalog](research/lunar-optical-intervals.csv) contains 838 nonoverlapping stretches capped at 360 elapsed minutes. Days, clock-arc boundaries and data gaps restart the estimate. Short tails with fewer than ten samples are excluded. This study includes periods without AFS coverage, so its population differs from the joint study below. A one-sided Gaussian test has 50% power for a mean of 5σ, and 90% at 6.282σ. The 7.249σ Bonferroni threshold covers 272,554 possible durations times five receivers in this run. The [duration comparison](research/lunar-optical-durations.csv) also tests caps of one, twelve and twenty-four hours. With the longest cap the 2 ps scenario peaks at 4.33σ. Each configuration has a separate search correction.

### What the technology evidence supports

- The [CSS laser experiment](https://doi.org/10.1007/s00190-026-02095-0) reported 2–5 ps precision at 1 s and 0.7 ps time deviation at 50 s. Dividing the 1 s values by √60 assumes independent samples, an optimistic white-noise case. The separate time deviation result cautions against that extrapolation.
- [NIST’s field study](https://tsapps.nist.gov/publication/get_pdf.cfm?pub_id=935946) motivates the 300 km and low-noise scenarios. For received power P in pW, the assumed low-noise timing contribution is 0.246/√(60P) fs with a 0.035 fs floor. The 300 km model takes the larger of that power term and 1.6/√60 fs, with a 0.32 fs floor. Floors enter in quadrature as measurement noise proxies. A time deviation curve alone cannot determine the full noise covariance. Review the [moving-link experiment](https://www.nist.gov/publications/femtosecond-optical-two-way-time-frequency-transfer-presence-motion) and [simulated Doppler preprint](https://arxiv.org/abs/2611.19263) before interpreting motion compensation.
- Both projections use the [Yb clock laboratory coefficient](https://www.nist.gov/publications/ultra-stable-optical-clock-two-cold-atom-ensembles) of 6 × 10⁻¹⁷ and an assumed one-hour floor of 2 × 10⁻¹⁸. Both were applied to two hypothetical payloads. [NASA’s lunar optical communications demonstration](https://www.nasa.gov/mission/lunar-laser-communications-demonstration-llcd/) provides relevant flight heritage for communications.

### Mission replay and error budget

The [minute trace](research/lunar-optical-trace.csv) for 6 December 2012, 17:13–23:13 UTC, has 341 usable samples. Independent [error limits](research/lunar-optical-limits.csv) give about 25.68 fs for the white receiver term or 58.85 fs for the correlated delay term at expected 5σ. Vary only one at a time. The [control runs](research/lunar-optical-controls.csv) show that replacing only the short-term clock coefficient with the [DSAC flight estimate](https://doi.org/10.1038/s41586-021-03571-7) reduces the forecast to 0.0099σ. A separate 100 fs correlated delay case gives 2.95σ. All [128 signal injections](research/lunar-optical-trials.csv) and zero paired nulls crossed 5σ in the default comb projection. This checks implementation behavior under the model. Such a small sample cannot resolve the 5σ false-alarm probability.

The geometry builder verifies both [PDS GNV1B files](https://pds-geosciences.wustl.edu/grail/grail-l-lgrs-3-cdr-v1/grail_0101/) per day against the survey fingerprints. It stores range, range rate, transverse speed and minimum chord clearance above a 1737.4 km sphere at 280,129 epochs, quantized to 0.1 km, 0.001 m/s, 1 m/s and 0.5 km respectively. Clearance rounds down. The 1550 nm symmetric Gaussian beam model assumes point-ahead compensation, 4 mW, 50 mm aperture, 30 µrad half-angle, 35 dB additional loss, 6 µrad pointing jitter per axis, 5 MHz capture and a 0.27 pW gate. This common gate is a comb-based assumption. Flight-specific detector response, terrain, thermal-vacuum performance and Sun avoidance need independent verification.

The joint filter fits a free motion coefficient, range-rate coupling, gravity scale, quadratic clock drift and active periodic terms. It propagates orbital, white and flicker clock errors through blackouts of five minutes per 90 minutes. A 15 fs lock offset resets at each acquisition. The colored delay has 20 fs RMS and 30-minute memory. A 1 µs asynchronous sampling uncertainty adds white timing noise equal to absolute range rate times mismatch divided by twice light speed. A separate 112-minute, 10 fs cyclic error is projected through the fit in both quadratures. Subtracting twice its maximum significance shift allows opposite bias under signal and null. This leaves 103 intervals above the search threshold for the 300 km scenario. The paired trials exclude that deterministic stress and share the pointing realization.

Run `node optical-test.cjs` for unit tests. Pass the folder containing the verified `survey.gz` linked below for the full replay. Set `OPTICAL_EXAMPLE` to an output prefix for JSON and CSVs. Run `node optical-build.cjs <folder>` to regenerate the compact geometry with both daily GNV1B files in that folder. The Playwright test `optical-browser.cjs` uses EDGE and RFURL. The interactive default runs 32 trial pairs.

## Can AFS and optical links isolate gravitational time dilation?

Open [AFS + optical links](https://gravitational-research-platform.ben-anderson534104.chatgpt.site/?lab=flight&source=fusion&v=69#afs-tx). Select the clock pair, AFS receiver and orbit prior, then toggle laser tracking, crosslink range rate and two-way clock transfer. Edit the effective uncertainties and sampling intervals and select **Simulate mission**. The notebook preserves the settings and selected window. The JSON export includes the mission fingerprint, fits and controls.

**The joint model reaches expected 5σ under an ambitious optical transfer assumption. AFS contributes little to that result.** For a 10 fs white error and a 20 fs correlated residual, 22 of [344 continuous stretches](research/afs-fusion-stretches.csv) reach expected 5σ. Ten reach 90% power. The same 22 pass when AFS observations are removed. With transfer noise increased to 100 fs, none pass and the peak falls to 3.502σ. With clock transfer disabled, even AFS plus both tracking products peaks at only 0.000730σ. All measurements are synthetic. The simulation uses the GRAIL time grid, gaps, motion and gravity templates. It does not establish lunar hardware performance or an observed redshift.

The strongest joint stretch runs from 05:31 to 14:46 UTC on 9 December 2012. The [sensor controls](research/afs-fusion-controls.csv) give 9.608σ with all four components, 9.606σ without AFS, 9.349σ without laser ranging and 9.457σ without crosslink range rate. Substituting the flight-estimated DSAC short-term coefficient gives 0.00948σ. The [duration curve](research/afs-fusion-duration.csv) reaches expected 5σ after 222 minutes and 90% power after 322 minutes. The fastest tested start on 5 December at 00:19 UTC needs 142 and 166 minutes, respectively.

For that 555-minute December 9 observation, the [conditional limits](research/afs-fusion-limits.csv) on white transfer noise are about 49.36 fs for expected 5σ and 29.58 fs for 90% power. Hold every other setting fixed when interpreting each limit. The [128 paired trials](research/afs-fusion-trials.csv) use a fresh realization for each pair, then refit it with gravity scales 1 and 0. All 128 injections and zero nulls crossed 5σ. A small null sample cannot measure a 5σ false-alarm rate.

### Observation model and limitations

- Both channels observe the same pair of clocks and orbit error processes. The default uses the [laboratory Yb coefficient](https://www.nist.gov/publications/ultra-stable-optical-clock-two-cold-atom-ensembles), a hypothetical one-hour floor, the LRO overlap proxy and the optimistic averaged AFS-Q case detailed below. The fit estimates gravity freely along with kinematic time dilation, quadratic clock drift and active harmonic terms. Each timing channel has its own intercept and slope. The link residual has a 30-minute exponential correlation time. Laser and Doppler updates have no direct gravity term.
- Each five-minute laser epoch supplies two independent radial estimates with 50 mm standard error per spacecraft. Their mean and difference variances are σ²/2 and 2σ². A separate one-minute Doppler product constrains differential speed with 1 µm/s uncertainty. The [LRO ranging demonstration](https://pgda.gsfc.nasa.gov/products/100) and [GRAIL tracking study](https://ntrs.nasa.gov/api/citations/20160008410/downloads/20160008410.pdf) motivate these observables. The modeled errors are assumptions after geometric projection. A raw line-of-sight range or range rate alone does not supply a radial coordinate or speed difference.
- The hypothetical reciprocal clock comparison runs once per minute. [Terrestrial optical synchronization](https://www.nist.gov/publications/femtosecond-synchronization-optical-clocks-over-free-space-links) motivates the experiment. Lunar visibility, delay reciprocity, clock stability and in-flight calibration remain unverified. The simulation assumes separate measurement noise for tracking and clock transfer, known covariance, and scheduled availability within each stretch. Common unmodeled biases can reduce sensitivity.
- The earliest longest eligible window per day is split into continuous stretches with AFS clock contrast. Even the control without AFS uses the same times. Unit signal divided by formal standard error gives expected significance. A one-sided 5σ test has 50% power at an expected 5σ. For a search over 65,491 prefixes of at least ten samples, a Bonferroni bound raises the critical value to 6.826σ. Seven full stretches reach that forecast both with and without AFS. The bound covers this single configuration and excludes additional searches over instrument settings.

Run `node fusion-test.cjs` for deterministic checks including a gravity template deliberately degenerate with motion. Pass the directory containing the verified `survey.gz` linked below for a full replay. Set `FUSION_EXAMPLE` to a file prefix for JSON and CSV exports. The interactive default runs 32 pairs. The published trial file uses 128. The Playwright test `fusion-browser.cjs` uses EDGE and RFURL.

## Can existing and emerging technology meet the AFS-only 5σ requirement?

Open [Technology feasibility](https://gravitational-research-platform.ben-anderson534104.chatgpt.site/?lab=flight&source=technology&v=68#afs-tx). Choose clock, orbit and AFS-Q presets or edit eight uncertainty inputs. Run the mission, inspect any eligible window, then save, share or export the study. **Copy design values** sets all eight estimates to the design candidate so you can change one component at a time.

**The evidence reviewed here does not demonstrate a complete system capable of 5σ.** The default combination clears the threshold on 0 of [344 continuous stretches](research/afs-technology-stretches.csv). Even eliminating all clock and orbit errors leaves this receiver model at 2.684σ at best. The strongest design stretch runs from 05:02 to 10:26 UTC on 7 December 2012. Compare its [time series](research/afs-technology-duration.csv), [benchmark substitutions](research/afs-technology-benchmarks.csv) and [individual limits](research/afs-technology-limits.csv).

| Component substituted into the 9.828σ design | Evidence and interpretation | Expected significance |
|---|---|---:|
| [DSAC](https://doi.org/10.1038/s41586-021-03571-7) | Inferred short-term flight coefficient of 7 × 10⁻¹³ | 0.00782σ |
| [DSAC-2](https://science.nasa.gov/wp-content/uploads/2023/11/jpl-poster-2-lits-future.pdf) | JPL concept goal of 1 × 10⁻¹³ at one second | 0.0547σ |
| [Ytterbium optical clock](https://www.nist.gov/publications/ultra-stable-optical-clock-two-cold-atom-ensembles) | Laboratory short-term coefficient of 6 × 10⁻¹⁷ | 9.801σ |
| [LRO radio reconstruction](https://www.sciencedirect.com/science/article/abs/pii/S0032063317301435) | Typical 50 cm radial overlap used as an uncertainty proxy | 0.000174σ |
| Future orbit scenario | Hypothetical 1 mm correlated radial knowledge | 0.0868σ |
| [AFS-Q tracking model](https://www.politesi.polimi.it/retrieve/1d34bcdd-4b1d-42e4-9aa4-19e5eca1487d/2026_07_Landi_Executive%20Summary.pdf) | Single loop estimate, then an optimistic 60 s average | 0.0490σ and 2.525σ |

Each row changes only the named inputs. The selected combination uses the Yb coefficient, LRO proxy and averaged pilot model together. The one-hour flicker floor, white radial term and two speed uncertainties remain design assumptions. A short-term optical result cannot establish long-term stability in lunar flight. [Lunar laser retroreflectors](https://doi.org/10.3847/PSJ/ae0e0b) can improve reconstruction. Neither orbit adjustments nor [GRACE-FO separation changes](https://gracefo.jpl.nasa.gov/laser-ranging-interferometer/) directly specify absolute lunar radial error. External orbit and clock measurements never enter the fit.

The pilot model uses [LSIS](https://www.nasa.gov/wp-content/uploads/2025/02/lunanet-signal-in-space-recommended-standard-augmented-forward-signal-vol-a.pdf) carrier and chip rates and Landi §3. Code jitter is approximately 0.01 chip. Phase jitter is wavelength divided by 2π times √(2 / 10³·⁹) for 2 Hz bandwidth and 39 dB-Hz. The optimistic case divides both by √3000 for independent 20 ms samples, giving 10.70 mm code and 5.55 µm phase per minute. Filtering typically correlates samples. [NASA signal analysis](https://ntrs.nasa.gov/citations/20260003089) provides waveform context. These estimates are unverified on lunar AFS hardware.

For code and phase variances v and w, the filter uses vw/(v+w) for the combined range and v²/(v+w) for the scaled offset constraint. It recomputes both for every trial with fixed geometry and lock history. The technology forecast uses full covariance propagation. The separate Monte Carlo trials below it test the design candidate. Single-input limits hold the other seven at design values. A high code-only tolerance assumes continued phase lock and known slip resets, and says nothing about acquiring the signal. No scan establishes a flight detection or rules out other receiver designs.

Run `node technology-test.cjs` for unit tests. Pass the directory containing the verified `survey.gz` linked below for the full replay and set `TECH_EXAMPLE` to the desired output prefix for JSON and CSV files. The Playwright test `technology-browser.cjs` uses EDGE and RFURL.

## What clock, orbit and observation time would AFS need?

Open the [AFS requirements laboratory](https://gravitational-research-platform.ben-anderson534104.chatgpt.site/?lab=flight&source=requirements&v=67#afs-tx). Set the noise reduction factors, coherence cap and desired probability of crossing 5σ. Run the study and inspect the strongest or fastest interval. The graph reports cumulative sensitivity minute by minute. The notebook preserves the study settings and selected window for replay.

**The reference receiver falls short.** Over 197 GRAIL science days, the strongest of 344 continuous stretches reaches 0.0667σ. Even removing clock and orbital errors entirely gives a best stretch of 0.204σ with reference ranging. Pooling separate daily fits under independent errors gives 1.138σ in that ideal case. These are forecasts for synthetic AFS observations with GRAIL sampling and signal templates. No independent tracking observations enter the AFS fit.

The strongest example runs from 05:02 to 10:26 UTC on 7 December 2012. Keep the reference fractional clock instability at 4.8 × 10⁻¹⁷ at one second, the one-hour floor at 2 × 10⁻¹⁸ and correlated and white speed errors at 300 and 1 µm/s. Divide both radial errors (1 and 0.1 mm) and both receiver errors (1 mm code and 120.3 µm phase) by the same factor. The full 324 minutes require a factor of about 75.37 for expected 5σ or 94.95 for a 90% chance of crossing 5σ. At the two boundaries, [fresh simulations](research/afs-requirements-verification.csv) crossed in 71 and 116 of 128 trials respectively. Neither paired null set crossed. Such small samples cannot establish the 5σ false-alarm rate.

The editable example uses a factor of 150 for radial and ranging errors. **16 stretches** reach expected 5σ and **8** reach 90% power. The fastest tested start was 09:22 UTC on 27 November 2012, taking 69 and 147 minutes respectively. The [December sensitivity curve](research/afs-requirements-duration.csv) reaches those thresholds at 125 and 165 minutes. The [conditional accuracy limits](research/afs-requirements-limits.csv) vary one group at a time with all others at the example settings. Do not combine the separate maxima.

The [stretch catalog](research/afs-requirements-stretches.csv) uses the earliest longest eligible window per day. Each stretch starts with fresh phase offsets and ends at a gap, arc boundary, loss of AFS clock contrast or coherence cap. At least ten one-minute samples are needed. Durations count elapsed minutes from each tested start. The covariance forecast retains the simulated geometry and lock schedule while fitting motion, drift and periodic nuisance terms. A unit gravity signal divided by its fitted uncertainty gives expected significance. Under Gaussian errors an expected 5σ gives 50% power for a positive threshold, and 6.282σ gives 90%. These design targets depend on the noise model and do not establish achievable hardware accuracy or a flight detection.

Run `node requirements-test.cjs` for unit checks. For the full replay, use the mission index linked below and run `node requirements-test.cjs path/to/directory-containing-survey.gz`. Set `REQ_EXAMPLE` to an output file prefix for the CSVs and JSON. The Playwright test `requirements-browser.cjs` uses EDGE and RFURL.

## Can AFS alone isolate gravitational time dilation at 5σ?

Open the [AFS-only test](https://gravitational-research-platform.ben-anderson534104.chatgpt.site/?lab=flight&source=isolation#afs-tx) or choose **AFS-only 5σ test** in the flight laboratory. Select **Simulate mission** after editing the receiver channel count, maximum position dilution of precision (PDOP), carrier error, constellation or station. The daily replay uses the earliest start of the longest eligible window each day. Inspect an epoch on the chart to see which satellites were selected and how each fractional offset was estimated. The notebook saves settings, the selected interval, mission fingerprint and seed.

The default six-channel simulation did **not** reach 5σ. The 197 daily replays yielded 192 estimable optimized fits. Their inverse-variance pooled gravity scale was 3.883 ± 3.247, a one-sided 1.196σ result. The expected signal for a true scale of 1 was only 0.308σ. Before bias correction the paired null produced 39 positive crossings. After correction it produced zero. The full-channel control gave an expected 0.317σ. These are sensitivity tests on synthetic AFS measurements using GRAIL sampling, gaps and model templates. They neither establish a lunar flight detection nor rule out a more precise future system.

### Independent estimator

* The science input is AFS code and accumulated phase. The solver receives no precision time-transfer updates or auxiliary orbit measurements. It still assumes the nominal constellation geometry, stochastic orbit and oscillator priors, and predicted gravity and velocity templates. The simulated orbit and clock errors are hidden from the estimator. The older precision ranking is retained only to browse windows.
* Let D be carrier range minus code range and γ the code variance divided by the sum of the two variances. The running average of D gives the per-lock offset, reported modulo a cycle. The mixed range code + γD has white noise uncorrelated with D under independent Gaussian measurement noise. Subtract γ times the first D and carry its remaining uncertainty as a separate state. Subsequent differences constrain that state. This propagates correlations through the clock and orbit fit without counting overlapping running averages as independent observations. Reset the state after a detected cycle slip, loss of lock or arc change.
* The optimizer starts with visible links and greedily removes the satellite costing the least residual differential clock information after projecting out the four receiver coordinates. It enforces the PDOP limit and uses the reference selection whenever that scores better. Selection uses geometry alone. The procedure optimizes channel allocation within the simulated constellation. It cannot guarantee a global optimum. Four channels supply no independent clock contrast.
* Each daily fit removes active harmonics and quadratic drift and fits motion freely. The one-sided statistic is estimated gravity scale divided by its standard error. The paired null removes the injection by linearity and is checked by a separate zero-injection run. Pooled significance assumes independent day errors and a common scale. Matched comparisons restrict all policies to estimable days. Repeated trials for the selected window do not enter the mission statistic. A small null sample cannot validate a 5σ false-alarm rate. Unmodeled drifting biases and correlated hardware errors can change the result.

### Reproduce the comparison

The [comparison CSV](research/afs-isolation-comparison.csv) includes the default run, zero injection, zero fractional bias and all-channel controls. [Daily estimates](research/afs-isolation-daily.csv) include integer-only, bias-corrected and geometry-optimized fits. Bias RMS in cycles is the square root of the sum column divided by the link count, with the division inside the square root. Expected z is the inverse standard error for a unit signal.

Run `node isolation-test.cjs` for deterministic unit checks. Download the [public mission index](https://gravitational-research-platform.ben-anderson534104.chatgpt.site/grail-data/2f63f33b2e688664822c46eb0da9bd0fa9fc6a5c5d6e3b4ae2ad0fef00a6eb1e) as `survey.gz` and supply its parent directory to `node isolation-test.cjs` to verify the fingerprint and repeat the four runs. Set `ISO_EXAMPLE` to an output file prefix to write JSON and CSV files. Run `node server/build.mjs` to build the worker. The public source omits the site-specific hosting manifest and all account and research storage.

## Carrier phase and multi-satellite ranging

Open `/?lab=flight&source=carrier#afs-tx` or choose **Carrier tracking**. The replay synthesizes per-link code and accumulated carrier phase at one-minute GRAIL epochs. It uses the [NASA LunaNet AFS signal standard](https://www.nasa.gov/wp-content/uploads/2025/02/lunanet-signal-in-space-recommended-standard-augmented-forward-signal-vol-a.pdf) carrier at 2492.028 MHz, equivalent to 120.3006 mm per cycle. The phase and code accuracies are experimental assumptions. This is a simulation of observables with computed geometry removed. It does not track raw RF samples.

### Ranging and clock isolation

* The elevation mask, constellation size and station are under AFS station settings. The channel limit applies to visible links. The first four are chosen by descending elevation for the initial link and maximum remaining independent geometry for the rest. Remaining channels use elevation order. Each receiver solves three position components and one clock offset. Scores use common valid epochs with a reference PDOP limit of 100. The joint filter reference keeps its original analytic range variance. The new comparison uses explicit draws and a matched subset of fixes.
* Each pass begins with an unknown integer and optional constant fractional bias. Estimate the ambiguity from the running mean of carrier minus code. A jump over 0.5 cycles restarts accumulation. Use the nearest integer after the minimum lock samples when the distance plus three standard errors fits the gate. Fall back to code during acquisition or rejection. Simulated one-cycle slips are independent per link-minute. The receiver sees neither the injected slip flags nor the true integers.
* The leveled alternative removes the whole running mean on each lock. This [code and carrier alignment](https://gssc.esa.int/navipedia/index.php?title=Carrier-smoothing_of_code_pseudoranges) absorbs constant phase bias. For n independent samples, use range variance (1 − 1/n) σ²phase + σ²code/n. The running estimates are correlated over time, so the science test excludes this navigation-only alternative.
* For science, project the differential transmitter-clock signature away from the receiver design matrix using inverse variance weights. Four independent ranges leave no residual. Five or more can provide an additional scalar observation when a test transmitter is visible and the projected signature is nonzero. Propagate its readout variance and sensitivity to both radial states into a separate Kalman update. The science calculation uses uncorrected ranges and allows a free gravity coefficient, velocity, drift and harmonics. Compare AFS code and carrier alone with precision transfer alone and with each combined solution. All use the same auxiliary orbit tracking. Only transmitters 1 and 2 carry the differential clock and orbital errors. Other links still have measurement noise.
* Use the paired-day median alongside scale RMSE because weak geometries can dominate pooled error. Scale 1 is the modeled signal. Null hits use the linear response with the injection removed. The uncertainty assumes correct ambiguity resolution and zero residual hardware bias. A nonzero bias can mimic a signal even when every integer was correct. The simulation excludes multipath, detailed RF loop dynamics, unmodeled propagation and flight receiver calibration.

The selected channel CSV contains first-trial observables, lock history and applied corrections. The navigation and gravity CSVs contain daily comparisons. The full study JSON includes inputs and the selected trace. Saving and sharing preserve settings, selected interval, seed and mission fingerprint. Run `node carrier-test.cjs` to test ambiguity handling and geometry. Supply the directory containing the verified `survey.gz` to run the mission and controls. Set `CARRIER_EXAMPLE` to an export prefix. The Playwright test `carrier-browser.cjs` uses EDGE and RFURL.

## Adaptive joint clock and orbit estimation

Choose **Joint Kalman filter** in the flight laboratory or open `/?lab=flight&source=kalman#afs-tx`. Run **Simulate mission** after editing the model. The GRAIL index supplies the gravity and motion series, sample times and gaps. The clock observations, independent tracking, orbit errors and AFS receiver are simulated. There is no live equipment feed.

### Experiment design

Each selected interval uses repeated paired trials. The daily comparison uses the earliest start among the longest eligible intervals on each day, one seeded trial per day. It pools squared errors over valid fixes for receiver statistics, over epochs for state errors and over estimable days for gravity scale. These statistics differ from the error budget's median over all overlapping windows. The seed is mixed with the first TDB epoch. One-minute samples are processed in order. Changing the replay speed affects only the display.

* Compare calibrated navigation, clock filtering without orbit telemetry, joint filtering with fixed weights and adaptive joint filtering. All receive the same simulated disturbance. The default burst increases the standard deviations of auxiliary tracking observations eightfold between 30% and 55% of elapsed time. Use a multiplier of 1 for steady noise. A tracking outage also starts at the configured onset and skips orbit updates while clock transfer continues.
* The ten stochastic states represent accumulated phase, common and differential radial displacement, differential speed and six colored frequency components. The filter propagates their cross-covariances using the same exponential relaxation and weak-field sensitivities as the reference budget. Phase receives g Δr/c² − v Δv/c² and clock-noise increments. Time transfer observes phase. Auxiliary measurements observe the mean and difference of radial errors and the speed difference. This is a reduced orbit-error model, not a full trajectory solution.
* Each adaptive tracking variance follows an exponential average of squared tracking innovation minus prior predicted state variance, bounded between 1 and 2,500 times nominal variance. Parallel scalar tracking predictors exclude clock data, so changing the injected gravity coefficient cannot change the weights. Only subsequent measurements use those new weights. This approximation draws on [innovation-based adaptive filtering](https://www.ion.org/publications/abstract.cfm?articleID=1263). See also [NASA's differential orbit estimation example](https://ntrs.nasa.gov/citations/20070020013).
* The operational receiver applies the nominal gravity and velocity model and uses the first clock measurement of each continuous arc to anchor the remaining bias. It predicts phase from prior transfers plus current tracking. A separate noisy readout scores the correction. Each radial residual projects onto its transmitter's line of sight. The AFS range variance for all visible links is added analytically. Clock RMS includes removal of the initial residual link offset and must not be interpreted as a gain due solely to adaptation.
* The independent science estimate never assumes the injected coefficient. It applies Kalman whitening to the observation and design columns together. Incremental Givens rotations eliminate per-arc phase, linear and quadratic drift and both quadratures for each active modeled harmonic. The two remaining shared parameters are velocity and gravity scale. State priors restart at arc gaps while the shared triangular fit persists. A positive threshold crossing uses the final gravity estimate divided by its formal standard error. The paired null subtracts the injected coefficient by linearity, checked by running a separate zero-signal control. The normalized error and hit rates are diagnostic. Formal uncertainties depend on noise matching, arc resets and model completeness. No correction for multiple comparisons is applied.

### Reproduction

Saved and shared studies include the settings, index fingerprint, selected window and seed. Download the study JSON for daily and selected comparisons, or export daily records, selected summary and the first trial's epoch trace as CSV. The timing residual is in femtoseconds and receiver time is in picoseconds. The tracking multiplier is the root mean square of the next three channel standard deviation factors.

Run `node joint-test.cjs` for analytic and simulation checks. Add a directory containing the matching `survey.gz` for the mission sweep, steady tracking and zero-signal controls. Set `JOINT_EXAMPLE` to a file prefix to export all three. Run `node joint-browser.cjs` with Playwright, EDGE and RFURL to verify the interface and saved study replay.

## Gravitational time dilation and AFS error budget

Choose **Error budget** in the flight laboratory or open `/?lab=flight&source=errors#afs-tx`. The settings are illustrative forecasts for a new clock pair using GRAIL sampling and dynamics. The original data screen remains separate. Select **Simulate mission** after changing parameters. Each single-error comparison includes the same white reference. Combined includes all four effects. Calibration scales down only temperature and systematic link terms. The mission summary uses overlapping windows with equal weights. Timing and position statistics exclude windows with no fixes.

* Radial and speed errors have exponential memory, independent of each other. Each component has correlation ρ between the two spacecraft. The differential variance multiplier is 2(1 − ρ). Slow radial errors also perturb the two synthetic AFS ranges through the line of sight. Propagation includes covariance between radial range and accumulated clock error. The underlying white orbit terms remain clock-only.
* Six independent first-order processes with 1, 4, 16, 64, 256 and 1,024 minute time constants approximate band-limited flicker frequency noise. Their combined Allan variance at 60 samples sets the per-clock one-hour floor. Covariance persists across data gaps. Clock accumulation restarts at each continuous arc.
* A differential sinusoidal temperature drives integrated clock frequency and instantaneous group delay. Link asymmetry includes a constant and a sinusoid at twice the thermal frequency. Both phases are relative to 383832000 seconds after J2000 TDB. Differencing removes the fixed delay from the gravity fit. It remains in the navigation budget.
* Both drift fits keep the reference estimator weights. Propagate the full added covariance through each fit. B is the sum of the two worst-phase amplitudes in fitted gravity scale. A null can shift up by B and the unit signal down by B. Require the smaller (1 − 2B)/σ to meet the per-window joint-power target. The minimum calibration is the least common fractional removal needed for both fits. A blank CSV or null JSON value means even complete systematic removal falls short.
* Selected-window trials use common Gaussian draws and specified phases. The rare-event threshold is analytic. Expected AFS RMS uses the specified phases, equal and opposite halves of the clock difference, a linearized range solution, and an exact modeled gravity correction. Cancellation can reverse an apparent benefit. Mission-wide medians describe a synthetic receiver. The model excludes gravity-field uncertainty, clock dead time, and calibration-estimation noise.

Save or share to reproduce the selected window and settings. Error budget CSV includes the seven cases, mission medians, signed scale biases and both drift fits. The search CSV includes the minimum calibration per interval. The epoch CSV includes thermal, link, orbit, clock floor and receiver values. JSON combines these data and the model inputs. Existing saved clock experiments retain their original white model.

Run `node error-test.cjs` for the covariance, calibration, simulation and navigation tests. Supply a directory containing the verified `survey.gz` as the first argument for a complete mission regression. Set `ERROR_EXAMPLE` to a file prefix for the CSV and JSON results. Run `node error-browser.cjs` with Playwright, EDGE and RFURL for a guest round trip.

Background reading includes the [NIST Handbook of Frequency Stability Analysis](https://nvlpubs.nist.gov/nistpubs/Legacy/SP/nistspecialpublication1065.pdf), [NIST time transfer study](https://tf.nist.gov/general/pdf/1288.pdf) and [ranging system delays](https://ilrs.cddis.eosdis.nasa.gov/lw21/docs/2018/papers/Session5_Schreiber_paper.pdf).

## Clock and tracking requirements

Open `/?lab=flight&source=precision#afs-tx` or choose **Clock requirements** in the flight laboratory. Simulate the mission, select a day or window, inspect the trade-off chart, and use **Simulate joint design** to rerun with a 1% margin. Choose **Search all GRAIL data** for the historical analysis. Saving or sharing stores the mission index fingerprint, selected interval, uncertainties, geometry and seed. JSON includes the selected trial series and mission results. Separate CSV downloads include all eligible windows, the selected epochs, the design curve and clock comparisons.

### Forecast model

These calculations reuse the measured epochs, gaps and modeled gravitational and velocity terms in the GRAIL index. The experiment substitutes two independent simulated clocks and a time-transfer link for observed clock noise. Fractional Allan deviation follows a white frequency model. Example benchmarks come from the [PTB cesium fountain](https://www.ptb.de/cms/fileadmin/internet/fachabteilungen/abteilung_4/4.4_zeit_und_frequenz/pdf/2010_Gerginov_-_Metrologia_47_CSF2_Evaluation.pdf), [ytterbium lattice clock](https://doi.org/10.1088/1681-7575/aeb809) and [strontium lattice clocks](https://doi.org/10.1038/s41566-019-0493-4). The 10⁻¹⁸ one-second case is hypothetical. These scenarios extrapolate short-term laboratory performance. They do not imply space qualification or verified absolute accuracy.

In SI units with T = 60 s, differential phase increment variance Q = 2T σy(1 s)² + 2T² [(1650 σv)² + (1.6 σr)²] / c⁴. Independent one-way range uncertainties yield paired timing variance R = σrange² / (2c²). Within each arc, differencing removes the initial offset. The differenced covariance has diagonal Q + 2R and first off-diagonal −R. Bidiagonal Cholesky whitening and orthogonal projection eliminate drift per arc and a free common kinematic coefficient. The norm of the remaining whitened potential term is the expected SNR for unit gravitational scale. Reject collinear designs.

For a positive threshold z and joint power p use z + Φ⁻¹(1 − (1 − p)/2) in both drift models. This sufficient power condition follows from a union bound for the two miss probabilities. It applies to one design window, not a mission-wide false-alarm claim. Under the covariance assumptions the quadratic nuisance space contains the linear space. Limits use the stricter quadratic estimate. Varying one uncertainty at a time gives conditional ceilings by bisection. A blocked limit indicates that other sources already exhaust the budget. The illustrative joint allocation sets Q = R and splits Q equally between clock, speed and radius contributions. Other points on the frontier are valid. A seeded Monte Carlo check shares Gaussian realizations across both fits for 1,000 trials with and without a unit signal.

The AFS experiment propagates the full accumulated potential signal through the existing two-transmitter error geometry. Expected mean-square position and receiver time include cumulative noise since the start of each arc, a single paired transfer error and independent AFS ranging noise through PDOP and TDOP. Applying gravity removes only the deterministic contribution. The speed and radial inputs affect the clock model only. They do not perturb transmitter ephemerides in the navigation solution. Effects of persistent orbit errors, systematic link asymmetry, colored clock noise, instrument dead time, thermal shifts, imperfect gravity fields and timing model errors require separate evaluation. The simulation cannot establish a physical detection.

Run `node precision-test.cjs` for analytical checks. Provide a directory containing the verified mission survey.gz to exercise the full scan. Set PRECISION_EXAMPLE to a file prefix for CSV and JSON outputs. Run `precision-browser.cjs` with EDGE and RFURL for the notebook, downloads, mobile and interactive tests.

## Mission-wide GRAIL search

Open `/?lab=flight&source=survey#afs-tx`. The mission heatmap shows the highest-ranked eligible interval starting at each UTC hour on each observing day. The search uses both archived GRAIL science phases. The span between phases is omitted. No window crosses a UTC day boundary. Intervals overlap and are statistically dependent.

The index contains one-minute estimates derived from 1,379 [NASA PDS mission files](https://pds.nasa.gov/ds-view/pds/viewProfile.jsp?dsid=GRAIL-L-LGRS-2-EDR-V1.0) on 197 days. We integrate GRGM1200A through degree 90 and velocity time shifts along the reconstructed orbits. Ambiguous repeated orbit timestamps are excluded. Observations reset at breaks in clock or orbit arcs. Each index row contains UTC minute of day, arc ID, clock difference change in ns, integrated potential and velocity terms in ns, maximum time-tag age in seconds rounded up and TDB seconds past J2000. The browser checks a SHA-256 fingerprint and recomputes window fits and simulated AFS sensitivity locally. Opening an interval verifies the original seven files against its daily fingerprint.

Test lengths of 1, 3, 6, 12 and 24 hours on an hourly grid. Default minimum coverage is 95 percent and maximum CLK1A correlation age is two hours. Exclude arcs shorter than six samples for both fits. Remove offset and drift within arcs, project the velocity signature out of both the data and gravity prediction, then regress residual code on residual gravity. Rank by the smaller signal-to-code RMS ratio across the linear and quadratic fits. The screening interval uses five Bartlett HAC standard errors with 10 lags. Both fits must exclude zero in the positive direction and include unity. This exploratory criterion is sensitive to systematic error and short correlations. It is not a calibrated mission-wide significance test. Independent verification is necessary.

The synthetic AFS constellation advances continuously from a common TDB epoch. Full gravity shifts represent accumulated differential potential time from each arc start. Separable shifts use only the part outside the motion and drift fits. Raw replay before and after correction holds the motion coefficient fixed at one. The default station is 89.5° south and 35° east with a 5° elevation mask and 24 simulated satellites. The simulated position and time shifts include zeros when both affected transmitters are hidden and exclude unavailable solutions.

### Reproduce the mission index

Use Node 24. Choose a fresh data directory for every archive or model revision. The download and builder reuse existing files. Run these commands from the project root.

1. `node grail-fetch.cjs DATA_DIR` checks the three directory indexes and downloads roughly 2.8 GB of public data.
2. `node grail-build.cjs DATA_DIR pack` creates survey.gz and dist/grail-manifest.json. The build requires all 197 days. Rebuilding on other runtimes can change the compressed digest.
3. `node server/build.mjs` embeds the expected index hash and size. Run `node survey-test.cjs DATA_DIR` to check sources, raw replays and injected cases. SURVEY_EXAMPLE sets the output prefix for example CSV and JSON.
4. After deploying the matching manifest, `node survey-test.cjs DATA_DIR HTTPS_SITE_URL` uploads and verifies the public derived index against the deployed hash. The site serves this file through /grail-data/ followed by the manifest digest. The index is separate from accounts and notebook storage. Run survey-browser.cjs with EDGE and RFURL set to test the full workflow.

## Raw GRAIL timing and AFS sensitivity

Open `/?lab=flight&source=raw#afs-tx` or select **Raw timing & AFS**. NASA PDS supplies [APID 73 packets and LGRS bias information](https://pds-geosciences.wustl.edu/grail/grail-l-lgrs-2-edr-v1/grail_0001/level_0/), CLK1A for approximate time tags and GNV1B for reconstructed geometry. The decoder extracts 10 s S-band code measurements and associated phase and SNR using the [GPA specification](https://pds-geosciences.wustl.edu/grail/grail-l-lgrs-2-edr-v1/grail_0001/document/gpa_td_d_71987_reve.pdf) and [BlackJack framing](https://pds-geosciences.wustl.edu/grail/grail-l-lgrs-2-edr-v1/grail_0001/document/blackjackdlp.txt). Escaped packets are decoded and checked with CRC-16. The phase values are exported as recorded, including counter wraps. The time solution uses code only.

Within each continuous arc, interpolate reciprocal ranges onto simultaneous one-minute navigation epochs. Use (PA − PB)/(2c) + (xB − xA)·(vA + vB)/(2c²) for the approximate relative clock observable in SI units. Difference from each arc start. Treat large code jumps, missing samples and channel changes as breaks. Absolute code ambiguities are outside the analysis. Clock offsets for tag alignment are linearly interpolated inside CLK1A coverage and held at the nearest endpoint outside. Inspect the time tag support plot before interpreting the results.

Remove an arc-specific linear or quadratic polynomial from observation, gravity and motion. Fit the gravity amplitude with kinetic amplitude fixed to unity and report a conditional Bartlett HAC uncertainty with ten lags. Then allow free motion amplitude by projecting the gravity and observation series off the motion term. Inspect retained gravity power and the projected signal against remaining clock variation. Where those models are nearly collinear the joint scales can be arbitrarily large. They do not measure a departure from general relativity. The raw estimate bypasses CLK1B and DEL1A clock estimates but still relies on reconstructed states, time tags and a local weak-field model. Unmodeled hardware drift, time-transfer asymmetry, thermal effects, reference-frame terms and shared orbit errors preclude attributing residuals solely to gravity.

The AFS replay injects differential timing into two hypothetical transmitters, split equally with opposite signs. The gravity-only plot uses accumulated potential time. The raw before/after comparison uses detrended observations after removing motion, with and without the detrended gravity model. All valid fixes and the subset exposed to a perturbed link are reported separately. GRAIL does not supply AFS receiver observations. Export decoded S-band samples, epoch results or full JSON. The notebook retains settings and source fingerprints.

Run `node raw-test.cjs` after the server build for regression and archive route checks. Supply a local directory of manifest files for the numerical checks. Optional SBR1A products enable a cross-check against the published code series. Set RAW_EXAMPLE to an output prefix for CSV and JSON. The Playwright test `raw-browser.cjs` exercises the new mode.

## NASA and JPL flight data comparison

Open `/?lab=flight#afs-tx` or select **NASA / JPL · Flight data** in the AFS cable lab. The primary preset starts at 00:00 UTC on April 1, 2012. Choose another day, an interval within that UTC day, forecast length and harmonic degree. The twenty sample files in the manifest cover two reference days. Each GRAIL study requests the selected date from the [PDS archive](https://pds-geosciences.wustl.edu/grail/grail-l-lgrs-3-cdr-v1/grail_0101/level_1b/) on the first run. Refresh bypasses the device cache. Fingerprint-verified copies of the two example days can serve as backups if PDS is unavailable. LRO retrieves the required blocks from [JPL NAIF](https://naif.jpl.nasa.gov/pub/naif/pds/data/lro-l-spice-6-v1.0/lrosp_1000/data/spk/). Missing records and archive errors never trigger a synthetic replacement.

GRAIL uses matched GNV1B A and B records in the chosen window. State velocities are treated as inertial components in lunar principal axes. The app converts TDB to UTC for display. Product day boundaries can differ from UTC, so the final minute of a day may be incomplete. The LRO window includes its ending sample. Both runs propagate from the reconstructed orbit in J2000, restart at each forecast horizon or gap, and summarize only complete forecasts. Compare point mass and GRGM1200A with common linearized tides. Errors combine model omissions and orbit reconstruction uncertainty.

Ka-band range, rate and acceleration use additive light-time and antenna terms. The processing omits optional temperature adjustments. GRAIL clock changes use the difference between B and A time corrections at common TDB. The weak-field comparison integrates the local potential and kinetic contributions every minute and removes a linear trend per arc for the clock residual. This leaves instrument and processing effects. It cannot independently measure gravitational time dilation or AFS positioning errors. See the [record definitions](https://pds-geosciences.wustl.edu/grail/grail-l-lgrs-3-cdr-v1/grail_0101/document/dpsis.pdf) and [JPL algorithms](https://pds-geosciences.wustl.edu/grail/grail-l-lgrs-3-cdr-v1/grail_0101/document/atbd.pdf).

Save and share use the existing notebook with configuration and a fingerprint of the mission files or SPK block manifest. Export JSON for full results and sources, or CSV for per-epoch analysis. Cite the linked mission files, processing versions, interval, model degree, forecast length and data hashes. Empty residuals mean missing samples, new arc anchors or unscored initial states.

Run `node server/build.mjs`, then `node flight-test.cjs` for input and archive checks. For numerical tests supply a directory containing the original ASCII files listed in `server/flight.json` as the first argument. Set `FLIGHT_EXAMPLE` to an output prefix for example JSON and CSV. A second HTTPS site argument explicitly selects publication of the twenty hash-verified public reference files to that site. `flight-browser.cjs` uses Playwright with EDGE and RFURL set and exercises live retrieval, guest replay, mobile layout and exports.

## Artemis atlas and mission analysis

In Cabled TX open **Moonbase · Artemis atlas**. The indexed points represent all [nine regions listed by NASA](https://www.nasa.gov/mission/artemis-iv/). Each region contains possible landing sites. The reference coordinates extend the seven original presets with Nobile Rim 2 and Peak Near Cabeus B from [Table 4 of this preprint](https://www.preprints.org/manuscript/202511.1488). For a particular landing ellipse, enter mission-supplied coordinates. Use positive degrees south and east longitude in the range −180 to +180. Click a point or marker to set either endpoint. Start and finish may be anywhere in the 80°–90° S cap, subject to grid resolution and terrain exclusions.

### Data and path interpretation

The site retrieves checksummed tiles derived from the [LROC south summer WAC mosaic](https://data.lroc.im-ldi.com/lroc/view_rdr/WAC_ROI_SOUTH_SUMMER) at 100 m and the [Goddard adjusted LOLA DEM](https://pgda.gsfc.nasa.gov/products/90) at 80 m. The grids use the same 1,737,400 m polar stereographic reference sphere. Native elevations are stored at quarter-metre precision. WAC is a historical mosaic. Dark values alone do not establish a permanent shadow. The route solver uses slope and roughness. A 320 m terrain and 400 m image overview supports large searches or wider detours. Local searches within 110 km on both axes use 80 m terrain. At native resolution the application rechecks along-track grades at intervals of at most 80 m. When both candidates on the coarse grid exceed the native grade limit, the solver attempts up to five detours. It excludes interior cells on flagged segments and keeps changes that do not increase the minimum flag count. A flag marks a projected segment that violates the requested grade. The optional 10 m LOLA check uses the separate NASA archive for points at 83° S or farther south. Terrain beyond the DEM boundary or beyond the 5 km ray limit is unmodeled. This regional product cannot exclude rocks or small craters. Retain the separate 1 m close-ups for local screening.

The two endpoints are mapped to cell centers. Named areas can move to nearby connected cells within roughly 1.5 km. Inspect the reported offsets and actual track. A path through shadow, a native-grade warning, energy below reserve or sparse navigation fixes all require additional investigation. Distances are projected grid lengths, with scale distortion increasing away from the pole. Coverage is sampled, not a guarantee of continuous service. AFS links are simulated even for measured orbit replay. Use a simulated constellation outside the LRO archive. The arrival date of each path must fit the selected orbit span.

### Gravity experiments

The departure clock remains fixed on the surface as tides change. For each path integrate the rover-minus-departure potential over time divided by c squared. The proper-time trace also includes the difference in kinetic time dilation. A paired least-squares solve freezes just the receiver gravitational model at departure and keeps all link geometry and noise fixed. In a four-state fit a common offset enters clock bias. One-way range equivalent is not a 3D position error. Separate plots omit gravitational clock correction across the entire constellation and compare the full result with no relativistic corrections. The ID 1 acceleration comparison subtracts the point-mass acceleration magnitude at the same orbital radius. This is an instantaneous dynamics diagnostic, not a second propagated orbit.

Compare receiver data using UTC time error in ns and 3D position error magnitude in m on a matching trajectory and clock definition. Up to 600 records can be attached. CSV columns are `utc,time_error_ns,position_m` or `elapsed_s,east_m,north_m,up_m,time_error_ns`. The importer interpolates the modeled error scalars between consecutive valid fixes without extrapolation. It reports observed-minus-modeled residuals, sample counts, RMS differences and descriptive Pearson correlations. A correlation from time-ordered waypoints is neither independent evidence of causality nor a test of exotic spacetime geometries. Imported measurements are included when saving, sharing or exporting. Export before modifying settings or replacing the current study.

The comparative reading panel connects the potential gradient and clock redshift to [lunar coordinate time](https://www.nist.gov/publications/relativistic-framework-establish-coordinate-time-moon-and-beyond) and [optical clock measurements](https://www.nature.com/articles/s41586-021-04349-7). Strong-field observations and hypothetical metric comparisons are identified separately.

### Reproducibility

Run `python polar-region-build.py CACHE_DIR` with curl, NumPy and Pillow, then `node server/build.mjs` and `node polar-region-test.cjs CACHE_DIR`. The builder checks the source grid metadata before extracting registered tiles. The optional third argument to the test script is the HTTPS deployment URL for seeding only the exact 81 public atlas blocks in the manifest, followed by byte verification. Prebuilt data are separate from source. `node polar-region-browser.cjs` uses EDGE and RFURL and tests sample import, replay, caching, a cross-pole route and custom positions in a temporary guest session.

## Moonbase long traverses

On the hosted site, open the AFS cable bench and select **Moonbase · Long traverses**. Pick Mons Mouton and Nobile Rim 1, the south pole and Connecting Ridge, or your own 10 m cells within either corridor. The default 18° slope screen disconnects the latter pair. The settings panel lets you test a different limit. Reverse recalculates the timing, terrain masking, illumination and battery profile. The notebook stores replay settings and the atlas fingerprint. Use JSON for the full results from both candidate paths, or CSV for detailed records along the displayed path.

**Atlas.** The site stores 41 adjacent 1,920 m squares from the [NASA/GSFC/ASU LROC NAC mosaic](https://data.lroc.im-ldi.com/lroc/view_rdr/NAC_POLE_SOUTH_CM_MAX) and 60 surrounding blocks from [NASA GSFC adjusted LOLA heights](https://pgda.gsfc.nasa.gov/products/90). Lossless 1 m imagery and 10 m elevations share the 1,737.4 km polar stereographic grid. The planning pyramid stores mean brightness, gaps and compact bright/dark candidate flags measured at native resolution with 16 m overlap across image seams. Candidate screening is heuristic. Missing imagery is excluded. Full-resolution inspection stitches across tile boundaries. Browser cache entries are checked against SHA-256 before use. Planning layers download first. With automatic caching enabled, native images along the selected route follow. The full corridor cache button includes off-route tiles. Storage depends on browser quota and eviction. An initial network connection is required.

**Model.** A* excludes corner cutting, steep slopes, rough surfaces, candidate depressions and image exclusions. It compares shortest distance with a second cost of distance multiplied by 1 + 2 × (slope fraction squared + 0.3 × roughness fraction). Coverage mode adds one distance-ratio unit per missing percentage point. Balanced mode adds 0.03 per missing point, 0.03 per metre of RMS position error, 0.005 per ns of RMS clock error and 0.002 per point of charge used at the minimum. Both give a large penalty below 15% charge. These are comparisons of two candidates, not global multi-objective optima. Distance and speed use horizontal grid units. Altitude, gravity, energy and terrain-limited satellite visibility are evaluated at each visited cell. The simulated constellation uses four planes, 75° inclination and eccentricity 0.15. ID 1 can use the pinned LRO replay. No real AFS reception is implied.

Local gravity uses the gradient of [GRGM1200A](https://pgda.gsfc.nasa.gov/products/50) truncated at degree 180 plus lunar-frame tidal acceleration. Timing uses the same potential along the moving receiver track. Relative to a stationary departure clock the gravitational offset is the trapezoidal integral of potential difference divided by c squared. This common receiver term is distinct from the much larger satellite-to-receiver offsets and generally enters the fitted clock bias. Satellite CSV includes geometric predictions even for masked satellites, with explicit usage flags. Future sunlight calculations use the extended DE421 orientation subset through 2049 with the last known leap-second offset.

**Rebuild.** From the source directory run `node server/build.mjs`, `node corridor-build.cjs CACHE_DIR` and `node corridor-index.cjs CACHE_DIR`, then rebuild. Pass `--resume` after the cache directory to reuse completed tiles from a partial build. Run `node corridor-test.cjs CACHE_DIR` to verify seams, clock integration and terrain screening. After publication, `node corridor-build.cjs CACHE_DIR HTTPS_SITE_URL` seeds the separate public atlas and checks each readback. Only exact published block hashes and lengths are accepted. The external imagery and elevation objects are outside the source archive. Run `node corridor-browser.cjs` with EDGE and RFURL for browser checks.

An interactive browser laboratory for prescribed general-relativistic metrics. Open `dist/index.html` in a modern browser. The simulator runs locally without a build or package installation.

Start with [Technology development](#technology-development) to design an experiment or browse the papers. For cross-device access, use [server accounts](#server-accounts). The standalone offline edition has [local accounts](#local-accounts-and-recovery).

## Server accounts

Open the [hosted laboratory](https://gravitational-research-platform.ben-anderson534104.chatgpt.site) to use the synchronized edition. Visitors start in guest mode. Guest notebooks stay on the current device. Signing in never uploads them automatically.

1. Select **Sign in** and sign in with ChatGPT. Choose a unique research ID and a notebook password of at least 14 characters. Save the recovery code separately. The same ChatGPT identity and notebook password unlock the account on another device.
2. To bring over an offline account, use **Encrypted backup** in the offline copy and select **Bring an encrypted local backup** during account creation. Alternatively export a guest or offline notebook, then use **Import JSON** inside the server notebook. Plain JSON includes readable research.
3. Save an entry to capture the active experiment. Draft changes sync after a short delay. Wait for **Syncing…** to clear before leaving. A stale tab cannot overwrite a newer version. Export any unsynced entries, then reload, unlock and import to merge. Copy unsaved draft text separately.
4. The account panel lists the 20 most recent prior saves, including drafts. **Restore** creates a new current version and retains the one it replaced. These rolling backups share the same hosting account. Keep separate exports for long-term archiving.
5. For password recovery, use **Forgot password?** with the same ChatGPT identity and the recovery code. Save the replacement code. Resetting invalidates the previous code and other tabs' authorization. Without the password or recovery code, the server cannot decrypt your private notebook.
6. Expand an entry and choose **Share**. Check the recipient's research ID and the contents before sharing. One read-only snapshot, including references, settings, results and entered measurements, becomes readable by the server and the recipient. The recipient can review and copy it under **Shared with me**. **Revoke** removes future access to that share. It cannot remove saved copies. Updates to the original are private unless shared again.
7. **Lock notebook** reloads the tab. On a shared machine also sign out of the site's ChatGPT session and close other unlocked tabs.

### Server implementation

Run `node server/build.mjs` to produce the Sites Worker. The build embeds public assets and selects the server interface only for hosted HTML. Do not expose a raw Worker that trusts arbitrary incoming identity headers. This deployment requires Sites dispatch to authenticate visitors and supply the identity headers. D1 stores identity mappings, encrypted key envelopes, revision pointers and access-controlled shared snapshots. R2 stores encrypted notebook versions. Both password and recovery code wrap the notebook key and a random access token. The server verifies the authenticated owner and token for private operations. Applied equations and drafts are part of the encrypted record.

Use `node server/check.mjs` with Node 24 for SQLite and object-store tests. After building, run `node server/browser.cjs` with Playwright for end-to-end tests using simulated Sites identities and isolated browser contexts. The test adapters are excluded from the deployed Worker.

[Quick start](#quick-start) · [Research notebook](#research-notebook) · [Bayesian localization](#bayesian-localization) · [Detector network](#detector-network) · [Matched filtering](#matched-filtering) · [GW observations](#gw-observations) · [EHT observations](#eht-observations) · [Spacetime media](#spacetime-media) · [Transformation optics](#transformation-optics) · [Analog lab](#analog-lab) · [Virtual observatory](#virtual-observatory) · [Black holes](#black-holes) · [Wormholes](#wormholes) · [Gravitational waves](#gravitational-waves) · [Quantum vacuum](#quantum-vacuum) · [Metric Lab](#metric-lab) · [Controls and readouts](#controls-and-readouts) · [Experiment tools](#experiment-tools) · [Independent benchmarks](#independent-solver-benchmarks) · [Clock rates](#clock-rates) · [Custom equations](#custom-equations) · [Shell experiments](#shell-experiments) · [Reproduction](#reproduce-the-research) · [Model references](#model-references)

[Internal AI-assisted scientific review, numerical checks, and known limitations](research/scientific_review.md)

## Quick start

1. Open `dist/index.html`. The **Help** button summarizes the interface. Close it with **Close** or Escape.
2. Start with **Alcubierre bubble** and **Energy density**. Change **Bubble speed** or **Wall scale** to see the field and photon paths update.
3. Enable **Compare two models** and choose **Natário bubble**. Compare **Expansion** and then **Energy density**.
4. Choose **3D view** to rotate the bubble and photon bundle. Choose **Clock rate** to compare the center and wall.
5. Open **Shell experiments** for the matter-sourced models and recorded time evolution.
6. Open **GW observations** to inspect measured LIGO, Virgo and KAGRA strain, then **Record in notebook** to save a comparison.
7. Select **Filter this pair** or open **Matched filtering**. Try **Noise vs collapse** and **Same injection, two filters**.
8. Open **Detector network** to compare sky searches with and without Virgo. Choose **Inject collapse**, rotate the sky in 3D and run the recovery sweep.

The calculation and packaged research data work offline. The simulator uses system fonts. External papers require internet access.

## South polar archive and Artemis candidate regions

From the cabled bench, choose **Moonbase · South pole & Artemis**. The initial example retrieves the geographic south pole. Selecting a location or changing the window starts another example. For a custom center enter positive degrees south from 84.05 to 90 and east longitude from −180 to 180, then choose **Load area**. The two route windows span 960 or 1,920 m between the outer cell centers. Choose **Edit endpoints** to change the suggested start and finish. Screens apply to all 10 m cells touched by a route. If no connected corridor is available, the terrain remains inspectable. A new center starts a fresh scenario. Save studies before switching.

The eleven presets include the pole, two Shackleton rim references, Connecting Ridge and seven of [NASA's 2024 candidate regions](https://www.nasa.gov/news-release/nasa-provides-update-on-artemis-iii-moon-landing-regions/). The reference points come from [M2M-30044 Table A2.1-1](https://ntrs.nasa.gov/citations/20250002845), using the Leibnitz Beta Plateau point for Mons Mouton, with additional research coordinates for [Slater Plain and Mons Mouton Plateau](https://www.preprints.org/manuscript/202511.1488). The centers of Nobile Rim 2 and Peak Near Cabeus B are outside the image footprint. These are study locations only. No official landing slot or certified corridor is implied.

**Data.** Each area combines the [1 m LROC NAC south controlled maximum pixel mosaic](https://data.lroc.im-ldi.com/lroc/view_rdr/NAC_POLE_SOUTH_CM_MAX) (NASA/GSFC/Arizona State University) and [10 m adjusted LOLA heights](https://pgda.gsfc.nasa.gov/products/90) from NASA Goddard. LROC control extends to 85°S. The image is a composite of multiple times and illumination angles. Compact bright patches with nearby dark pixels are weak boulder candidates. Depressions use a 20–40 m radius ring screen. Neither small hazards nor continuous image quality are guaranteed. Values 0 and 1 in the 8-bit image conservatively exclude the containing 10 m cell. Missing elevation data stops the run. AFS and solar horizons use 10 m spacing through 5 km, so more distant mountains are outside the model. Solar energy and AFS are simulated. The archive date and simulated time are independent.

**Coordinates.** The source grid uses a lunar mean-Earth south polar stereographic projection on a 1,737,400 m sphere. Projected X increases toward 90°E and Y toward 0°. The center is snapped to the nearest projected metre. The solver transforms locations and local velocities to MOON_PA_DE421, including meridian convergence. Heights are bilinearly sampled. The image spans an additional half-cell on each edge. Terrain cells CSV gives grid coordinates, principal-axis latitude and longitude, elevation, slope, roughness, availability and exclusions. Mission JSON records the image product URLs, elevation product and digest. Replay checks SHA-256 of the stitched image followed by the 1,217 × 1,217 native float32 elevation samples (little endian). Changed data prevents silent substitution.

**Retrieval and testing.** A dedicated worker selects geographic sectors and reads only matching blocks. The public site stores exact 1,930 × 1,930 pixel LROC reference crops for all eleven presets separately from account storage. For windows inside a crop the browser verifies the image digest before sampling. Other centers depend on archive availability and cross-origin access, which may be limited. If imagery cannot be read the planner stops. To rebuild the reference manifest run `node polar-snapshots.cjs CACHE_DIR` after building the Worker. Build again, deploy and use the same command with the HTTPS site URL appended to populate and check the public reference cache. Only byte-identical copies of those specific public rasters can be stored. The browser requests 206 byte ranges directly from the NASA PDS image archive with credentials and referrer omitted. Fixed site endpoints provide elevation ranges and an alternative path for imagery. It retries incomplete responses, caches retrieved blocks in browser storage when supported, and handles 256-pixel LROC tiles and 512-pixel predictor-compressed LOLA tiles. Network access and the hosted routes are needed for uncached areas. The archive service accepts only catalog names and bounded groups of neighboring blocks. No account data or custom source URLs are forwarded. Run `python build-polar.py CACHE_DIR` with Pillow and curl to regenerate the archive indexes. Run `node server/build.mjs`, then `node afs-polar-test.cjs --live` to retrieve the pole and test planning. Without the flag the test checks geometry and endpoint restrictions. The Playwright test `afs-polar-browser.cjs` expects EDGE and RFURL with the Worker routes available.

## Close-up rover hazards and power

Choose **Moonbase · Hazards & power**. The example starts on 1 December 2022 at 08:00 UTC and runs for six hours with simulated AFS links. Each rover starts with a separate 360 Wh pack at 90% charge, a 15% reserve, a 180 W panel, 12 W base consumption and a 32 W drive load. These are editable scenario assumptions. Expand each rover to pick endpoints in metres (±96 m). Speed remains in km/h. Choose **Plan & compare** after changes. The regular 250 m planner also supports **Include solar & battery**. Older studies retain their original settings.

**Source footprints.** The two close-ups are individual 194 m windows from NASA/GSFC/Arizona State University [LROC NAC Apollo 15](https://data.lroc.im-ldi.com/lroc/view_rdr/NAC_DTM_APOLLO15) M111571816 and [Apollo 11](https://data.lroc.im-ldi.com/lroc/view_rdr/NAC_DTM_APOLLO11) M150361817. They sample the Hadley and Tranquillitatis regions. These are hypothetical rover experiments, with no claim about actual astronaut routes. Run `python build-nac.py CACHE_DIR` with Python 3.11+, Pillow, NumPy and curl to extract the matching data from the PDS GeoTIFF strips. The extractor checks map origins and co-registration. It retains 388 × 388 archival grayscale samples at 0.5 m spacing, with contrast stretched only for display, plus 193 × 193 stereo elevations at 2 m spacing rounded to centimetres. Quantization does not imply centimetre accuracy. The source URLs, SHA-256 digests of raw grayscale bytes and little-endian signed centimetre samples, and tile centers appear in Mission JSON. The builder interprets map coordinates as mean-Earth and rotates the centers to principal axes with the DE421 rotation in [moon_080317.tf](https://naif.jpl.nasa.gov/pub/naif/generic_kernels/fk/satellites/moon_080317.tf). Within each crop the two local east/north grids are approximated as parallel. No absolute geolocation refinement or field validation was performed.

**Candidate detection.** The bright threshold is the larger of the 96th percentile and 1.30 times median brightness. Compact four-connected islands of 3–34 pixels need at least five nearby pixels at or below the lower of the tenth percentile and 0.73 times median. A six-pixel search radius and a border exclusion apply. This tests contrast, without estimating rock height. For crater candidates, a local elevation minimum needs a mean rim rise over 0.52 m with at least seven of eight directions above 0.22 m at a sampled radius of 4–12 m. Overlapping centers are suppressed. Candidate radii are exclusion estimates. The planner buffers features by the chosen clearance and blocks intersecting cells in addition to slope and roughness. Check the overlays against the orthophoto. **Hazards CSV** lists each candidate by receiver with east/north offsets and evidence. False positives include albedo changes and ejecta. Shadow, poor stereo matches and limited resolution can hide hazards. These screens are unvalidated and unsuitable for authorizing real drives.

**Illumination and energy.** Moon-to-Sun directions use Astronomy Engine Earth and Moon vectors and the SPICE DE421 body rotation, interpolated at one-minute knots. The panel is 1 m above ground, parallel to the local slope. Visibility compares Sun center elevation against the curvature-aware terrain horizon. In close-up mode the Sun and AFS use local elevations through 95 m and 250 m regional elevations sampled from 250 m through 23 km. The gap and different model resolutions introduce skyline uncertainty. Solar incidence uses the positive dot product with the local surface normal. The panel rating is electrical power at normal incidence. No eclipses, individual rock shadows, dust, storage losses or thermal loads are modeled.

The power model integrates midpoint samples between output epochs and waypoints, caps stored energy at capacity and adds the base load even after arrival. Drive load is multiplied by one plus three times positive grade. Generation totals are before clipping. A* adds solar and joint geometry/solar candidates, then rejects any path below reserve through mission end. For feasible candidates the AFS score gains a penalty equal to one minus minimum fractional charge. Energy comparisons span the whole mission. Direct-path AFS is a powered reference even when reserve is exhausted. **Receiver tracks CSV** contains direct and planned solar, energy and AFS samples. **Waypoints CSV** adds charge and illumination at arrival at each waypoint. The time slider drives the charge, Sun and panel readings. Use `node afs-nac-test.cjs` for numerical checks and `node afs-nac-browser.cjs` with EDGE and RFURL for UI tests.

## Moonbase automatic rover planning

Choose **Moonbase · Plan rover routes** for a 24-hour example with two stations and two rovers. Expand a rover, choose A or B and click the map, or enter exact east/north offsets. The map is north up. Mint shows the chosen path, the dashed line is a direct reference, and coral marks excluded cells. Set slope, roughness, maximum extra distance and priority, then choose **Plan & compare**. Planning applies to all rovers and requires the 250 m terrain. The separate Terrain & rovers preset starts in direct mode. Existing 500 m studies retain their original elevations and horizon spacing.

**Elevation source.** The 250 m option uses the [128 pixels/degree MOON_PA_DE421 LOLA grid](https://pgda.gsfc.nasa.gov/products/95) from NASA Goddard, May 2024. The eight 72 km maps retain their centers. Each contains 289 × 289 elevations. The horizon profile uses a 50 m initial sample followed by 125 m intervals. For reproducibility run `python build-terrain-128.py CACHE_DIR` with curl, Pillow and NumPy. This fetches the required [GeoTIFF](https://pgda.gsfc.nasa.gov/data/LOLA_PA/LDEM128_PA_pixel_202405.tif) byte ranges and checks its layout. The SHA-256 digest in the report covers the first 250,000 bytes followed by the compressed tiles used in increasing tile index order. Coordinates, spherical datum, interpolation and height encoding follow the legacy grid. Grid spacing does not imply uniform measurement accuracy.

**Constraints.** The search domain is ±12 km in east and north. For each 250 m cell the model measures the largest absolute grade angle from the center to the eight neighbors. Roughness is the largest absolute vertical difference between the center and the mean of each opposing pair. Defaults of 15 degrees, 25 m and a 40% detour are scenario settings. All cells touched by each path, including corners, must pass both tests. Travel must finish by mission end. If a rover fails, the previous completed study stays intact. Edit the endpoints or mission settings and rerun. These regional grids cannot resolve individual boulders, small craters, soil bearing strength, wheel slip or dynamic rollover. Verify routes independently with site-specific data before any operational use.

**Optimization.** A* uses eight-way motion and a Euclidean lower bound. It generates distance, terrain, AFS geometry and mixed candidates. The geometry heuristic estimates visibility, PDOP and TDOP using the archived and modeled constellation near the predicted arrival time. A direct route enters the candidate set only if feasible. Path length includes connections to the user coordinates. This is a bounded search with one best cost per cell, without waiting, speed changes or a guarantee of global optimality.

The simulator scores distinct feasible paths over the same elapsed time, including parked time, capped at the lesser of the allowed travel time and mission duration. It uses at most 1,024 comparison samples and a common set of satellite states. For gap fraction g and error penalty f(x,L) = x/(x+L), the score is (C+T+P)g + T f(time RMS,time limit) + P f(position RMS,position limit) + 0.12(extra distance fraction). A missing RMS receives penalty one. Balanced weights (C,T,P) are (6,1,1). Coverage raises C to 24, timing raises T to 5, and positioning raises P to 5. Lower scores win. The winning route and direct reference are then simulated at all output epochs. For planned runs the maximum step is 450 divided by the fastest speed in km/h, in seconds, to keep motion below half a cell per step.

**Reproduction.** The route cards compare both paths over the common travel window. The regional table covers the full mission. Waypoints CSV contains timed coordinates, height, local slope and roughness. Receiver tracks CSV includes simultaneous direct-route values. Mission JSON includes candidate scores, the winning path, metrics and model provenance. Notebook replay regenerates paths from the saved scenario. Run `node afs-routes-test.cjs` for numerical checks and `node afs-routes-browser.cjs` with EDGE and RFURL for a local browser check.

## Moonbase terrain and rover comparisons

Open **Moonbase · Terrain & rovers** on the cabled AFS bench. The 24-hour example starts on 23 November 2022 at 00:00 UTC. Four JPL trajectories (CAPSTONE, Orion I, ARTEMIS P1 and P2) and 12 modeled relays serve two stations and two rovers. All AFS broadcasts and receiver errors are simulated. To use other dates and spacecraft, select a shared window under Moonbase · Joint AFS and enable **Compare stations & rovers**.

1. Expand any receiver to choose a region and set its antenna height above ground. Enter local offsets up to ±12 km. For a rover, set end offsets and map speed. Motion begins at mission start. The simulator adds an epoch on arrival and the rover parks. Speed does not adapt to slope. These test tracks have no traversability guarantee.
2. Choose the receiver for the sky, orbit, clock and observation comparisons. Use **Compare receivers**. The maps and receiver timelines share a cursor. The pink bands mark missing fixes for the detailed receiver. A coral satellite is terrain-blocked. **First blockage** jumps to a screened link for that receiver.
3. Compare fix coverage, time with any healthy link blocked, RMS errors during valid fixes, time within both limits and longest gap. Open sky removes local screening only. Missing intervals have no position or clock residual. The solver needs at least four healthy usable links, a nonsingular design and finite PDOP of at most 1,000. Intervals take the value at their left edge. Shorten the step for brief passes or fast movement.
4. Export **Regional CSV** for totals or **Receiver tracks CSV** for paired epochs, local coordinates, signed time and 3D errors, geometry and terrain. Filter to epochs with fixes in both cases for a matched comparison. Mission JSON includes the settings, dataset digest and all per-receiver series (rx0 is receiver 1). The notebook saves replayable settings with the existing sharing controls.

**Legacy 500 m topography.** [NASA GSFC PGDA product 95, Gregory A. Neumann](https://pgda.gsfc.nasa.gov/products/95), [LOLA 64 pixels/degree pixel-registered GeoTIFF, May 2024](https://pgda.gsfc.nasa.gov/data/LOLA_PA/LDEM64_PA_pixel_202405.tif). The grid combines lunar altimetry and terrain camera data. It uses MOON_PA_DE421 and a 1,737.4 km sphere. No mean-Earth frame shift is applied. Run `python build-terrain.py LDEM64_PA_pixel_202405.tif` with Python 3.11+, NumPy and Pillow to regenerate the eight 72 km tiles. The builder bilinearly samples the original elevations into local azimuthal equidistant grids at 500 m spacing, rounds to metres and delta-encodes each tile. Map colors show relative relief within a tile.

**Screening and timing.** Each azimuth is rounded to 0.5°. The local projection differential accounts for meridian convergence. Straight rays in the map approximate great-circle ground tracks. Legacy profiles sample at 50 m and then every 250 m out to 23 km. The finer model halves the regular interval. The maximum apparent ground elevation includes lunar curvature and antenna height. This misses sub-grid objects and more distant obstructions. Diffraction and multipath are omitted. Gravity and kinetic clock offsets relative to a common integration site use trapezoidal integration at output epochs. Receiver velocity includes lunar rotation, projected horizontal travel and a one-metre forward slope estimate. The simulator uses repeatable Gaussian range errors (default 1 m standard deviation) shared by link and epoch across sites for controlled comparisons. Set this to zero to study only clock and relativistic terms. Results are conditional on modeled noise, geometry and selected corrections.

Run `node afs-terrain-test.cjs` for geometry and navigation checks. The Playwright test `afs-terrain-browser.cjs` uses EDGE and RFURL for the browser and local preview.

## Moonbase and simultaneous AFS

Choose **Moonbase · Joint AFS** on the cable bench to start a 72-hour example. The simulated surface receiver and its orbiting transmitters share UTC epochs. Moonbase is a configurable hypothetical site. The two example locations were chosen to illustrate simultaneous visibility, without evaluating terrain or suitability for landing. The south pole setting is a separate experiment.

- **Artemis I** starts 23 November 2022 with CAPSTONE, Orion, ARTEMIS P1, ARTEMIS P2 and LRO. The example site is 35° S, 80° W.
- **Artemis II** starts 6 April 2026 at 60° S, 45° W. This example replaces Orion I with the Artemis II lunar flyby.
- **GRAIL** selects the 2012 pair and LRO. These tracks cannot provide a four-link fix on their own. Keep simulated support links enabled to estimate a 3D position.

Select up to five trajectories. The display shows shared date windows, with each end date at 00:00 UTC. IDs follow the list order. Check the tracked ID after switching spacecraft. The satellite count includes both the assigned trajectories and the remaining simulated links. The default Orion examples use five simulated relays and a common experiment setup with 12 h of holdover every 24 h on a simulated cesium transmitter. **Archived only** sets the total count to the number of selected missions. Click **Run mission** after changing controls.

The combined solution fits all currently usable ranges together. The archived-only solution excludes the extra relays. Each named comparison uses one archived trajectory in its assigned slot and substitutes simulated trajectories in all remaining slots. The baseline has no archived links. Overall RMS excludes invalid fixes. The matched comparison uses only periods with fixes in both the combined and the archived-only solutions. The sky, tables, per-spacecraft timeline plots, CSV and JSON results identify the modeled links. Reports include overlap time and peak simultaneous archived visibility. In the joint simulation the flight clock calculation uses differential third-body potentials and acceleration along the archived orbits. The simulated support orbits retain the quadrupole approximation.

[NAIF Artemis II SPK](https://naif.jpl.nasa.gov/pub/naif/ARTEMIS/kernels/spk/aareadme.txt) provides Earth-centered reconstructed Orion states, including the official gap-fill segments. The browser retrieves both files through the same allowlisted block service as LRO and GRAIL. CSPICE samples from DE440s translate Orion to Moon-centered coordinates. The simulator limits this replay to 5–9 April 2026 UTC.

[JPL Horizons](https://ssd.jpl.nasa.gov/horizons/) supplies pinned geometric Moon-centered ICRF state vectors for Orion I (−1023, 20 November–7 December 2022), CAPSTONE (−1176, 16 November 2022–17 January 2023 and 2–11 April 2026) and THEMIS-B/C (−192 and −193, 16 November–12 December 2022 and 2–11 April 2026). The latter pair is the ARTEMIS science mission. Some operational trajectory solutions include predictions. The stored snapshots avoid embedding the Horizons API. Study JSON contains retrieval URLs and source-file digests. AFS transmissions remain hypothetical for every mission.

The source grid uses 60 s for Orion I, 120 s for the science pair and 120 or 240 s for CAPSTONE. The builder keeps extra points where motion changes quickly, omitting intermediate points only when a cubic Hermite fit agrees within 1 m at those grid times. This is a compression check. Between grid times, particularly at maneuvers, discrepancies can be larger. Do not use the results for operational navigation.

Run `python research/fleet-build.py CACHE --fetch` with NumPy, SpiceyPy, leap.tls and lunar-de440s.bsp to refresh snapshots under the [JPL fair use policy](https://ssd-api.jpl.nasa.gov/doc/). Omit the flag to rebuild from cached closefleet0.json through closefleet6.json. Run `node afs-fleet-test.cjs` for offline tests. Pass CACHE with the two Artemis II SPKs and the November 2022 and April 2026 LRO kernels for CSPICE comparisons and live-orbit integration checks. Run `afs-fleet-browser.cjs` with the browser test settings and a local preview serving the SPICE block endpoint.
## Multi-mission SPICE comparison

Choose **Compare SPICE missions** on the AFS cable bench for a seven-day run. Under **Orbit source**, select LRO, GRAIL A, GRAIL B or all three. Set the start and end UTC or use the 7, 30 or 60 day duration buttons. The catalog accepts LRO windows between 2010-01-02 and 2026-09-14 00:00 UTC, and GRAIL or joint windows between 2012-03-02 and 2012-12-17 00:00 UTC. These conservative bounds apply to this release. The actual segment descriptors must cover every instant of a run.

Each scenario assigns one archived trajectory to transmitter ID 1. Other links remain synthetic. A fully simulated baseline uses the same station, holdover, mask and corrections. Joint runs show LRO in the detailed sky, clock and receiver panels. The comparison plots show all three trajectories. Mission totals and daily CSV cover all scenarios including the baseline. Durations and RMS use the interval starting at each sample. No-fix time is excluded from RMS. Check visibility before interpreting low error values, because a faulty transmitter can spend most of a run below the mask. Daily periods start at the chosen UTC epoch. Mission JSON identifies the exact files and source mode. AFS timing and position results are simulations.

The Worker proxies only versioned catalog files in fixed 2 MiB blocks. The browser reads relevant [LRO LRORG](https://naif.jpl.nasa.gov/pub/naif/pds/data/lro-l-spice-6-v1.0/lrosp_1000/data/spk/) files and selected blocks in the larger [GRAIL NAV](https://naif.jpl.nasa.gov/pub/naif/pds/data/grail-l-spice-6-v1.0/grlsp_1000/data/spk/) archive. The browser can reuse cached blocks for a week. Long runs can transfer hundreds of MB. Use the built server for automatic retrieval. The static preview alone can demonstrate the backup week.

The reader evaluates [SPK](https://naif.jpl.nasa.gov/pub/naif/toolkit_docs/C/req/spk.html) type 13 unequal-step Hermite states and type 1 modified difference arrays. Source states are geometric in Moon-centered J2000 with no aberration corrections. Time conversion uses naif0012.tls constants. Binary [PCK](https://naif.jpl.nasa.gov/pub/naif/toolkit_docs/C/req/pck.html) type 2 angles rotate positions and inertial velocity components into DE421 principal axes. The simulator then uses its uniform lunar rotation for station and link calculations. It uses 86,400-second civil days without a distinct leap-second observation. The integrator samples at 30 s or less. The model does not simulate spacecraft operations, transmitter hardware or actual AFS reception on those missions.

If the archive fails during a new run wholly within 1–8 April 2012 UTC, the labeled backup uses a 30-second CSPICE extract with Hermite interpolation. GRAIL interpolation stays within navigation arcs. Interpolation away from grid epochs may differ around maneuvers or trajectory adjustments. Saved runs pin the acquisition mode, so a failed retrieval never changes their model. Outside this interval the system reports a retrieval error and preserves previous results.

To rebuild the catalog, install SpiceyPy and run `python research/spice-build.py CACHE`. Supply the NAIF LRO SPK directory HTML as lro-list.htm, lrorg_2012076_2012169_v01.bsp, the three GRAIL NAV files named in the script, naif0012.tls as leap.tls, moon_080317.tf and moon_pa_de421_1900-2050.bpc as moon421.bpc. Keep full kernels outside the deployment. Run `node afs-spice-test.cjs` for offline checks. Add the cache directory as the first argument and include lrorg_2025074_2025166_v01.bsp for CSPICE comparisons and the full 60-day test. Use `LIVE_SPK=1` with `afs-spice-browser.cjs` and a local server to require live retrieval.
## NASA/JPL GRAIL replay and receiver comparisons

Open **NASA/JPL GRAIL replay** on the AFS bench. The built-in experiment covers six hours on 1 April 2012 UTC. Change the window within 00:00–23:56 UTC on that day. IDs 1 and 2 use JPL reconstructed orbits for GRAIL A and B. The other 22 preset links are synthetic and supply the extra geometry for a position fix. The initial station is at 82° S, 170° E. The replay stops at archive boundaries. Simulated constellation mode remains available for 60-day studies.

[The PDS Level 1B archive](https://pds-geosciences.wustl.edu/grail/grail-l-lgrs-3-cdr-v1/grail_0101/level_1b/2012_04_01/) provides GNV1B states at 60 s and CLK1B clock correlations at 10 s. [GRAIL product specification](https://pds-geosciences.wustl.edu/grail/grail-l-lgrs-3-cdr-v1/grail_0101/document/dpsis.pdf) tables 39 and 42 describe the source columns. The build checks row counts, regular tags and zero quality flags. Stored state precision is 1 mm and 1 µm/s, with CLK1B corrections rounded to 1 ps. Run `python research/grail-build.py CACHE_DIR --fetch` from the checkout to rebuild. Remove the fetch flag for a cached build. File URLs, byte counts and SHA-256 digests are included in the mission JSON for the data bundle. Gravity digests cover the downloaded 2,300,001-byte prefixes.

The code interpolates GNV1B positions and inertial velocity components in lunar body axes with eight adjacent records. Uniform rotation approximates the DE421 frame change. UTC + 66.18566 s approximates TDB on this day. CLK1B labels are on the LGRS + bias scale. Interpolation uses each corrected TDB tag. The recorded change in A minus B equals the change in the B correction minus the A correction. This raw differential includes oscillator drift. It is independent of the selected laboratory clock.

For the paired AFS comparison, the simulation applies that differential to A, replacing the configured test clock. It also projects a coarser four-node, 120 s orbit interpolation error for A along the line of sight. Only fixes using A are paired. The orbit check compares interpolated Cartesian positions with withheld GNV1B solutions. The downloadable JPL comparison CSV includes both position vectors and the relative clock change. The reference is a reconstructed solution. Neither an AFS broadcast nor a measured AFS receiver fix is present in GRAIL.

Under **Gravity & corrections**, [GRGM900C and GRGM1200A](https://pds-geosciences.wustl.edu/grail/grail-l-lgrs-5-rdr-v1/grail_1001/shadr/) use their respective GM values and fully normalized coefficients. Degree/order 90 or 180 applies to the surface and GRAIL state evaluations. Numerical gradients are tested against the analytic force. Synthetic orbits use degree 12 in these modes. Legacy studies retain their original degree 2/64 settings. Consult [NASA's model notes](https://pgda.gsfc.nasa.gov/products/50) for resolution and uncertainty.

Under **Compare with receiver measurements**, import 1–600 sorted unique UTC timestamps ending in Z, up to millisecond precision, with signed time error in ns and 3D error magnitude in meters. The header is `utc,time_error_ns,position_m`. Alternatively, a cable bench CSV with `elapsed_s,east_m,north_m,up_m,time_error_ns` uses mission start at import and reduces ENU to its Euclidean norm. Check common truth, station, reference frames and timing corrections first. Observations outside the interval or lacking a valid fix do not enter the paired bias, RMS difference or maximum absolute difference. Paired rows have equal weight. Differences are model minus reference. Study sharing includes the imported observations.

Run `node afs-grail-test.cjs` for numerical and parsing checks. The browser checks in `afs-grail-browser.cjs` require a local preview, EDGE, RFURL and Playwright.
## AFS lunar mission analysis

Open **Lunar mission** on the cable bench to propagate a three-day synthetic constellation. **Try 30 days · daily outages** loads a month with a 12-hour loss of steering every day. Set the start in UTC, length in hours, satellite spacing through plane count and phase, and station coordinates. The maximum length is 1,440 hours. Use an output interval of 450 seconds or longer for a full 60 days. The integrator takes smaller internal steps.

Use **Run moving mission with selected trace** in the clock laboratory to transfer the chosen reduced time-error series, clock location, tracked ID, station and limits. The simulator interpolates between retained points and enforces the record duration. Use the original stability analysis for full-resolution extremes. The model option supports editable clock profiles, aging, repeated outages and exponential recovery. Settings are illustrative. A clock can sit on one satellite, all transmitters or the receiver.

The Moon-centered integrator includes uniform lunar rotation, GRGM900C degree 2 along the orbit, degree 64 at the surface, and interpolated quadrupole Earth and Sun tides. Each satellite starts synchronized to the station. Fourth-order integration accumulates the potential difference and the difference of squared speeds divided by twice the squared speed of light for the kinetic term. A finite light-time calculation gives emission geometry, Doppler and lunar Shapiro delay. The plots compare selected, full and omitted relativistic corrections with identical clock inputs. The launcher uses synthetic orbits defined relative to the Moon at the initial epoch, independent of the eight waveform channels. This is a sensitivity study. No live ephemerides, tracking loops, terrain, maneuvers or flight validation are included.

The sky plot and timeline share one time cursor. Blank position solutions mean insufficient links, singular geometry or PDOP above 1,000. Interval weighting uses the left sample. RMS excludes gaps and the percentage within both limits uses total elapsed time. Decrease output spacing to resolve short visibility windows. Timeline CSV and mission JSON include epoch results. Satellite CSV covers every satellite at the selected epoch. Save, share or export a cable study to regenerate the run. Existing studies without a mission remain compatible.

See the [NASA constellation study](https://ntrs.nasa.gov/citations/20240000536), [relativistic modeling for lunar PNT](https://arxiv.org/abs/2509.08871) and [GRAIL mission](https://science.nasa.gov/mission/grail/). Run `node afs-mission-test.cjs` for numerical tests and `node afs-mission-browser.cjs` against a local preview with RFURL and EDGE set.
## GPSDO, rubidium and cesium holdover

Choose **Cabled TX → Long-term stability → Compare four clocks**. The comparison uses adjustable GPS-disciplined quartz, GPS-disciplined rubidium, rubidium and cesium examples. These are reproducible sensitivity tests, not manufacturer specifications. A 600 s baseline precedes a user-selected 60 s to 7 day outage. Integrated initial frequency offset and linear aging drive time error during the outage. Exponential decay models one hour after reference return. The simulations add seeded white time noise and make no claim about actual relock or the noise processes of a particular oscillator.

For a physical test, use the current recorder with a dedicated clock and an independent comparison standard. Select the clock type and **Mark holdover**. Only interrupt the steering reference through the instrument's supported test mode. Leave the 10 MHz output feeding the SDR and the independent comparison input connected. A radio reference-lock failure still aborts the capture. The terminal accepts H at confirmed loss of steering, R at reference restoration and L at confirmed relock. Markers are operator observations at sample resolution and include observation delay. Hardware control and clock status protocols vary by model. There is no automatic clock control. Free-running atomic standards without steering use the unmarked workflow.

An external CSV can add a third column, for example `elapsed_s,time_error_ns,state`. Supply one continuous event sequence from `locked` through `holdover`, `recovery`, then `locked`. Incomplete recovery is allowed. Without outage evidence the system analyzes the full record. At least eight baseline and eight outage samples are required for marked intervals. For example, run `python afs-stability.py test.csv --demo --holdover --clock-type gps-rb --input pps --seconds 600 --radio Test --clock GPSRb --standard LabPPS` to check the file workflow without hardware.

Time error is relative to the last locked sample. Excess is the signed departure from the fitted pre-outage trend. The impact report uses the local-clock sign convention, reversing the sign of phase from an independent received tone. Peaks and RMS come from every sample. Stored block maxima bracket first breaches and the observed return to tolerance. Reported relock is a separate event. Retain the original CSV for finer analysis. Reimport pre-update CSV logs to add full-record accuracy estimates to older comparisons.

The fixed-frame AFS projection uses the cable model's frozen lunar frame, mask, health flags and all visible links. Change the cable settings and press **Use current cable geometry** to test another frame. A linearized equal-weight navigation solution projects a one-nanosecond change on the selected link into receiver time and east, north and up. The resulting coefficients scale the full observed error history. A common receiver or shared transmitter clock offset changes the solved receiver time without a first-order position shift. Single-link faults depend on geometry. Four independent healthy links are needed for a fix. The model isolates clock effects after nominal corrections. It does not predict spacecraft motion throughout a multi-day outage, RF lock, multipath or total navigation uncertainty.

See [NIST TN 2189](https://tf.nist.gov/general/pdf/3140.pdf), [NIST holdover observations](https://tf.nist.gov/general/pdf/2868.pdf), [ESA code positioning](https://gssc.esa.int/navipedia/index.php/Code_Based_Positioning_(SPS)) and the [NASA AFS demonstration](https://ntrs.nasa.gov/citations/20250009447). Use `node afs-holdover-test.cjs` for numerical checks and the local preview with `afs-holdover-browser.cjs` for workflow checks.

## Long-term SDR and reference clock stability

Open **Cabled TX → Long-term stability** or choose **Compare SDRs & clocks** in the synchronized validation guide. Try the 24 h synthetic comparison first. The separate receive-only recorder requires Python 3.10+, NumPy and a local SoapyUHD device for physical work. It never opens TX. Set up an independent comparison standard and leave the SDR's external 10 MHz input connected to the clock under test. The guide generates a local command from lab aliases. The serial stays local. Use **Analyze short trace** in a completed validation for a 12 s code-residual diagnostic. No RF phase noise or long-term pass is inferred from code tracking.

- **PPS** reads last-edge hardware timestamps against an independent 1 PPS input. Time error is device elapsed time minus nominal elapsed time, in ns. Tick resolution, PPS distribution jitter and shared clocks can dominate or mask instability.
- **CW** measures the receiver against an independent, cabled tone. Verify levels and DC protection first. The recorder tunes 125 kHz below the tone at 1 MS/s, discards one second, integrates complex phase in 1 ms blocks and averages unwrapped phase at 1, 10, 100 or 1,000 records per second. The observed sign follows input phase relative to the receiver. Keep the offset within 100 Hz and verify continuity independently. Strong steps, clipping, low coherent amplitude, missing timestamps and lock loss stop recording. A rectangular average does not eliminate aliasing. Check spurs, signal quality and the noise floor before interpreting results.
- **Duration** supports 14 days at 1 sample/s, or up to 1,209 seconds at 1,000 samples/s. The recorder streams CSV to disk and flushes every second. The final completion marker is required. Retain the source file. An external instrument log can use the two-column header `elapsed_s,time_error_ns` or `elapsed_s,phase_rad` with uniformly sampled unwrapped phase in radians. Supply the correct carrier and aliases before importing an external file. The external log date in the study records import time.

For an offline test run `python afs-stability.py example.csv --demo --input pps --seconds 86400 --radio RadioA --clock OCXO --standard LabPPS`. Run `python afs-stability-test.py` to check the receiver algorithms and compare the browser math with independent NumPy calculations. Browser tests are in `afs-stability-browser.cjs`.

Allan deviation uses overlapping second differences of time error at 1, 2 and 5 times each decade of sample intervals, up to a quarter record. Actual overlapping term counts are included. Least-squares linear slope is in ns/s. Twice the fitted quadratic coefficient times 86,400 gives fractional frequency drift in ppb/day. The slope and curvature use the full record. Stability includes deterministic drift. Single-sideband noise in dBc/Hz uses half the one-sided phase power density with 50% overlapping periodic Hann windows of up to 1,024 samples, each detrended linearly. Bin zero, bin one and Nyquist are excluded. PPS phase noise is an equivalent conversion at the stated carrier. CW results include both sources and the receive chain. See [NIST SP 1065](https://www.nist.gov/publications/handbook-frequency-stability-analysis), [NIST phase noise measurements](https://tf.nist.gov/general/tn1337/Tn190.pdf) and [Welch's method](https://docs.scipy.org/doc/scipy/reference/generated/scipy.signal.welch.html).

Baseline comparisons require matching method, source class, nominal frequency, sampling, record length, standard alias and gain when recorded. Keep all other lab conditions consistent. Changing both radio and clock confounds attribution. The displayed minima describe observations without significance testing. Apply lab-specific limits for duration, Allan deviation at the selected averaging time, absolute time slope, absolute frequency drift and optional noise at a selected offset. Limits are examples. A demo or a short code trace cannot pass. Reports are unsigned. Studies retain reduced trends, full reported spectra, Allan curves, metrics and limits. Raw receiver samples and original CSV files stay local.
## Guided hardware validation

Open **Cabled TX → Synchronized TX/RX → Guided hardware validation**. Use the supported two-radio configuration and fixture precautions below. A validation study lasts 12 seconds plus guards, reference checks and calibration. Provide a radio-pair alias, independent reference record, signed end-to-end delay and positive uncertainty bound. Establish the reference at the same gain, sample rate, clock settings, RF ports and path. The suggested acceptance limits are examples. Confirm your lab's criteria before downloading the validation plan.

Run the generated local command with both Python files from this release. The helper requires `--validate` with this plan. It prints the profile for review before authorization. No configuration, study or browser action can arm the radios. The same two local confirmations and power gate apply. The preflight samples each radio's external clock and PPS status for at least 5 seconds and 30 successful checks, with at least five edges. The radio's reported PPS epoch must stay within 100 ns of the integer-second grid. The helper continues monitoring across the two bursts. This cannot verify the physical 10 MHz frequency or distribution skew independently.

The 17-window calibration uses the median valid offset and population standard deviation. The absolute error plus the reference uncertainty must be within the approved limit. Failed accuracy, scatter or acquisition checks block the measurement burst. The report compares all 600 scheduled epochs with the measured coverage, residual RMS, population standard deviation about the mean and signed least-squares slope in ns/s. Missing samples count against coverage and are excluded from the other statistics. These short-run metrics do not establish long-term stability. See the [NIST Handbook of Frequency Stability Analysis](https://www.nist.gov/publications/handbook-frequency-stability-analysis).

The local timing JSON records the measured evidence and decision. A completed run outside limits returns exit code 2. A fault stops the run and records the failed stage where possible. Import the JSON with the matching plan. The browser recomputes the checks and requires agreement with the helper to issue a pass. Export the assessment and evidence as JSON, or save the 15 checks as CSV. The notebook retains the original acceptance settings. Files are unsigned and a report only describes the identified setup. Canceled runs and software demos cannot pass. For an offline workflow check run `python afs-sync.py PLAN.json --validate --demo --no-monitor` on a validation plan.

Run `python afs-sync-test.py` to exercise the emulated clock, stream and validation paths. Use `afs-validation-browser.cjs` with the local preview for the guide, exports and replay.
## Synchronized AFS timing bench

Open **Cabled TX → Synchronized TX/RX**. Download the plan and current copies of both Python files into the same folder. Run `python afs-sync.py PLAN.json --demo` with Python 3.10+ and NumPy. Paste the temporary key into the local monitor, then press Enter in the terminal. The repeatable synthetic test injects 217.4 ns of fixed lag followed by 3 + 2t + 6 sin(4t) ns of disturbance, with t in seconds. Use `--no-monitor` for an offline JSON report.

Hardware mode requires two distinct local UHD radios with SoapySDR, channel 0, a distributed external 10 MHz reference, synchronous 1 PPS, and an authorized shielded and attenuated cable fixture. Check the [synchronization requirements](https://files.ettus.com/manual/page_sync.html) and [timed stream support](https://files.ettus.com/manual/page_timedcmds.html) for both devices. Verify the fixture and power bounds below. The browser then shows the two-radio command. Replace the serial and RX gain placeholders. Both hardware clocks will be reset. Only the local terminal can authorize the two bursts. A software stop cannot retract buffered samples. Keep an independent disconnect available.

The helper sets the same relative epoch on both radios, checks the following PPS and monitors reference lock. Each timed receive opens 5 ms before transmission and ends 5 ms after it. The first burst measures aggregate skew using 17 windows from a single zero-delay PRN. A median offset is accepted with at least 14 peaks and less than 0.4 samples of standard deviation. Failed calibration blocks the second burst. The measurement burst tracks the first PRN even for a composite transmission. Neither absolute UTC nor independent receiver navigation accuracy is established.

Every 20 ms, a 4096-sample timestamped window is correlated with the integer-aligned code after modeled carrier wipeoff. A local DFT refines the peak inside ±256 samples. Correlations below 0.12 or less than 1.6 times the competing peak outside five samples are excluded. The signed residual is the calibrated delay minus the total scheduled propagation delay. Compare residuals to probe scatter, sampling bandwidth and distribution uncertainties before interpreting small effects. Untracked points remain empty in CSV. A stopped run is incomplete even if some measurements arrived.

The read-only monitor accepts a per-run key on loopback port 48674 and refreshes at about 4 Hz. The helper writes a new timing JSON file. Reopen the matching plan to import this report. Study files and notebook records retain the trace, calibration probes and mode without the access key. Test without hardware using `python afs-sync-test.py` and the browser fixture in `afs-sync-browser.cjs`.

## Cabled SDR playback

Open [Cabled TX](https://gravitational-research-platform.ben-anderson534104.chatgpt.site/#afs-tx) or use **Cabled TX** in the SDR bench or an active AFS receiver study. The browser creates a waveform plan. All radio operations are separate, one-shot actions on a local instrument computer. Loading, sharing or reopening a plan cannot operate hardware.

1. Select a single PRN for acquisition and timing, or all visible transmitters for multi-link testing. Choose static geometry to isolate clock terms or a moving pass to add range dynamics. The orbital model, station and clock age determine the offsets. Source switches control which effects are injected, independently of the receiver's corrections. Keep settings fixed between runs when changing one term.
2. Download the plan and [Python player](dist/afs-cable.py) into one directory. Use Python 3.10+ and NumPy. Running `python afs-cable.py PLAN.json` validates the file. Use `python afs-cable.py PLAN.json --render trial01` for offline SigMF. Use a fresh prefix and receipt path for each run. The complete 20.46 MS/s test consumes about 1.97 GB of disk for offline rendering or RAM for hardware playback. Short 0.1 s and 1 s trials include only part of the frame.
3. Use **Recorded I/Q** to open the rendered file pair and check the PRN, carrier and frame. The SDR bench’s short reference represents a post-ADC signal with geometric Doppler removed. Use **Truth CSV** for the actual planned delay histories. Uncalibrated oscillators or timestamp offsets can conceal the small physical shifts.
4. Hardware testing requires an authorized, shielded, terminated cable fixture with no antennas, appropriate RF attenuation, DC protection and an independent RF disconnect. Verify the power budget with the specific instrument manuals and a calibrated load or meter. See [Keysight RF protection guidance](https://www.keysight.com/us/en/assets/7018-01845/technical-overviews/5989-8785.pdf). Never connect the unattenuated output directly to a receiver. Software cannot verify cable routing, RF leakage or absolute power.
5. Install the [SoapySDR driver and Python bindings](https://github.com/pothosware/SoapySDR/wiki/PythonSupport) for the transmitter. In **Cable setup and one-shot transmission**, enter a verified maximum output including transients, minimum path loss and the lower of the input rating and linear ceiling. A 10 dB margin is imposed by this player. The page shows the local command when the budget passes. Specify a unique local device and the correct channel. The player prepares all samples, requires interactive confirmation before configuration, requests minimum gain, checks device readbacks and requires the plan ID before stream activation. Ctrl+C requests a stop. Keep a physical RF disconnect available. Only run hardware tests with a documented, compatible TX driver.
6. Attach the receipt and receiver error CSV to that plan, then save or export the study. The receipt distinguishes an offline render, accepted stream writes and a driver end-of-burst acknowledgment. Only independent observations establish receiver performance. The comparison uses the error columns described below against the initial ideal estimate for a receiver omitting the injected relativistic terms.

**Signal model.** The center is fixed at 2492.028 MHz. The plan uses [LSIS v1](https://www.nasa.gov/wp-content/uploads/2025/02/lunanet-signal-in-space-recommended-standard-augmented-forward-signal-vol-a.pdf?emrc=0f6993) AFS-I, tiered AFS-Q and FID 0 with GRP1 research content. The receiver needs that layout for ephemeris and clock interpretation. Simulated propagation time controls both fractional code and carrier phase. PRN 1 uses the integrated lunar pass. Companions follow local circular arcs, with visibility and optional relative power fixed at the starting epoch. Clock rates preceding the modeled pass are extrapolated. Each plan includes a 20 ms lead and 40 ms tail. The player normalizes the total peak below 0.1 digital full scale. This setting has no universal conversion to dBm. It adds no receiver noise, front-end distortion, external timing reference or PPS trigger.

**Verification.** Run `python afs-cable-test.py` for the emulated driver contract. Set RFPY to the Python executable and run `node afs-cable-test.cjs` for plan and SigMF checks. FULL=1 renders and decodes a complete frame. Run `node afs-cable-browser.cjs` with Playwright, RFURL and EDGE, and `node server/browser.cjs` with TEST_CABLE=1 to verify sharing. None of these tests operates an SDR.

## SDR receiver bench

Open [SDR bench](https://gravitational-research-platform.ben-anderson534104.chatgpt.site/#afs-hil) and choose **Try a 40 ms software test**. The input and simulated reference use the same receiver processing. Use **Edit RF reference**, run an AFS study and choose **SDR bench** to compare against your selected model. Download both reference files for bench equipment that accepts SigMF.

**Recorded I/Q** accepts a matching .sigmf-meta and .sigmf-data pair, interleaved raw I/Q, stereo I/Q WAV or CSV headed `i,q` or `sample,i,q`. Single-channel contiguous binary samples may be little- or big-endian float32, signed 16-bit, signed 8-bit or unsigned 8-bit. Set the sample rate, center frequency and PRN. A complex baseband recording must include the AFS band. Sample rate, anti-aliasing, gain calibration and receiver timestamps matter. Use at least 15.944 MS/s centered on 2492.028 MHz when practical. Select 12,000 ms for an aligned frame or 24,000 ms to find a boundary. The browser reads in bounded chunks. The reference is limited to 100 ms.

**Live SDR** uses the [receive-only Python bridge](dist/afs-sdr.py). Run it on the computer with the receiver and browser. Use Python 3.10+, NumPy, [SoapySDR Python bindings](https://github.com/pothosware/SoapySDR/wiki/PythonSupport) and a matching hardware driver. Adapt the example driver, rate and gain to the instrument.

```text
SoapySDRUtil --find
python afs-sdr.py --demo
python afs-sdr.py --device driver=uhd --rate 20460000 --frequency 2492028000 --gain 25
python afs-sdr.py --device driver=uhd --record trial01 --seconds 24
```

Use one bridge command at a time. Demo mode sends a synthetic tone. For live bursts paste the temporary key into **Live SDR**, allow local network access if prompted, and choose **Capture & compare**. Each request acquires 2–100 ms of receive samples. The helper binds to 127.0.0.1:48673 and checks the site origin and key. Stop it with Ctrl+C. For a full frame or a browser without loopback access use the recording command. A 24-second CF32 file at the default rate needs about 3.93 GB and 164 MB/s sustained throughput. Use a fresh prefix. A failed recording may leave incomplete data without metadata. The helper never transmits.

The spectrum and C/N₀ proxy use normalized sample amplitudes. Phase and delay are relative to the selected start sample modulo 2 ms. One PRN alone cannot locate the receiver. Use **Import receiver errors** with a CSV headed `elapsed_s,east_m,north_m,up_m,time_error_ns` for measured receiver residuals against known position and time. The bench compares the log RMS with the model preview fix at one epoch. Align reference settings, timestamps and chain delay before interpreting differences. Reports retain reduced measurements, any decoded bits and model settings. Raw I/Q, full traces, receiver log rows and session keys are excluded from notebook entries. Download captures and tracking CSV separately.

Run `node afs-bench-test.cjs` (FULL=1 includes a streamed 12-second synthetic frame), `python afs-sdr-test.py` (requires NumPy), and `node afs-bench-browser.cjs` (Playwright, EDGE). Set RFURL to http://127.0.0.1:48261/ and RFPY to the Python executable for a browser-to-bridge demo test. TEST_HIL=1 selects bench sharing in `node server/browser.cjs`. The driver test uses an emulated device. Physical calibration requires local equipment.

## AFS RF receiver and navigation messages

Open [AFS RF & decoder](https://gravitational-research-platform.ben-anderson534104.chatgpt.site/#afs-rf). Select **Gravity correction off** for a paired test. In this experiment the receiver omits gravitational correction while the control removes relativistic clock shifts and Shapiro delay from both ends of the link. Compare pilot lock, RMS phase error, symbol errors, receiver time error and position. The separate correction table holds observations fixed to isolate receiver processing choices.

**Run preview** samples one primary epoch and projects the rest of each 12 s frame onto correlators. **Run full RF** samples every epoch on PRN 1. Enable **Full RF on every visible link** for the same treatment on the companion links. Each fully sampled frame processes 245,520,000 complex samples, typically requiring tens of seconds per link. The paired control doubles the work. A browser worker permits cancellation. Notebook saves and shares preserve inputs, seed and summary. Replay recomputes outputs. Export results JSON to preserve numerical arrays and diagnostic captures.

The signal uses the [NASA LSIS Volume A v1](https://www.nasa.gov/wp-content/uploads/2025/02/lunanet-signal-in-space-recommended-standard-augmented-forward-signal-vol-a.pdf?emrc=0f6993) Annex 2 LDPC matrices and Annex 3 primary and tertiary sequences. Rebuild the numerical tables with `python research/afs-tables.py path/to/volume-a.pdf` and pypdf. The study pairs like-numbered codes with S0. Provider assignments, health values, trajectories and payload content are simulated.

The 20.46 MS/s complex-envelope model assumes independent links, synchronized epoch boundaries, a static geometry during each frame, ideal geometric Doppler removal, coarse range aiding, a two-path channel and a symmetric filter. Receiver noise is white at the ADC. The sampled real carrier view is a short reconstruction. I/Q export contains the first 4,096 complex samples. The decoder uses the 68-symbol sync pattern, BCH header, FID 0 deinterleaving, soft LDPC iteration, parity and CRC-24 checks. Import hard bits or signed soft symbols (positive for zero) to inspect a frame independently. Imported symbols are separate from notebook simulations. Export that analysis using **Export decoded JSON**.

The custom GRP1 SB2 layout is MSB-first. WN (13), ITOW (9), tag 0x47525031 (32), node (8), health (1, healthy is 1), XYZ (3 × 38 signed millimeters), transmitter bias, gravitational and motion clock terms (3 × 43 signed picoseconds), and clock age (24 bits in seconds) precede alternating spare bits and CRC. SB3 and SB4 carry a six-bit test type and eight-bit node ID. The receiver displays unknown payloads as raw bits. Position estimates use the local linear approximation around a known test station. This research format does not certify provider interoperability or flight readiness.

Run `node afs-test.cjs` and `node afs-browser-test.cjs` for numerical and browser checks. Set FULL=1 for sampled frame tests. Set TEST_AFS=1 for the AFS variant of `node server/browser.cjs`.

## Lunar timing, positioning and AFS

Open the [six lunar laboratories](https://gravitational-research-platform.ben-anderson534104.chatgpt.site/#lunar-pnt) or use `dist/index.html#lunar-pnt`. Start with **Mascon crossing**. Compare the orbit departure with the line-of-sight residual, toggle the orbit correction, and inspect the PRN 1 delay–Doppler search. **Relativistic correction failure** shows the difference between a common clock offset and a position error under changing geometry.

- **Lunar Time Atlas** compares four sites. The map samples one altitude at one instant. Station curves integrate the rate differences at the individual heights using GRGM900C through degree 64, lunar rotation and optional Earth and Sun tides.
- **Atomic Clock Laboratory** adds seeded white frequency noise, phase, aging and scheduled synchronization. Export overlapping Allan deviations for comparison across averaging times.
- **AFS Signal Simulator** generates one noisy 2 ms AFS-I or AFS-Q primary-code epoch. See [LunaNet LSIS Volume A](https://www.nasa.gov/wp-content/uploads/2025/02/lunanet-signal-in-space-recommended-standard-augmented-forward-signal-vol-a.pdf) and [NASA’s interoperability demonstration](https://ntrs.nasa.gov/citations/20250009447). Satellite passes, receiver settings and clock errors are synthetic. Choose **Run this pass in the RF receiver** for a tiered pilot, RF front end and message decoding.
- **Lunar Navigation Simulator** estimates position, velocity, clock bias and drift errors using visible links. Missing fixes stay blank. Scenarios cover descent, provider offsets, correction loss and a 12-configuration coverage and geometry search.
- **Relativistic Time Transfer** models elapsed time offsets with approximate periodic terms and a simplified two-way link. This tool does not realize an operational time standard.
- **Experimental Validation** accepts a CSV headed `elapsed_s,observed_ns,sigma_ns` with 1–1,000 increasing elapsed times in seconds and positive one-sigma uncertainties in nanoseconds. Choose the reference model and check the epoch, duration and station settings. Generated measurements are labeled separately.

**Save to notebook** keeps settings, input observations, random seed and summary for replay. **Share results** sends a snapshot including any imported measurements to a specified research user ID. Review those data before sharing. **Full results JSON** includes the numerical output, methods and references. **Open results** recomputes from the saved settings. CSV exports cover the series and applicable supporting data. Guests can exchange JSON directly.

Run `node lunar-test.cjs` for numerical checks. Run `node lunar-browser-test.cjs` with Playwright and EDGE set to a Chromium executable for interface tests.

## Solar system and Lagrange points

Open the [Solar system](https://gravitational-research-platform.ben-anderson534104.chatgpt.site/#solar-system) workspace. **Choose bodies & Lagrange points** in the Earth–Moon view transfers the UTC instant and probe location. Select **Pair only** to isolate two sources, **Sun + planets** for the eight planets and Sun, or check individual bodies. All 37 sources include Pluto and 27 moons. At least one source must remain active.

The source list controls the gravity sum. The primary and secondary define a separate reference pair. For example, choose Jupiter and Europa, isolate the pair and track L2. Add Io, Ganymede, Callisto and the Sun one at a time. Compare the combined vector at the same point and time. Select **L1 & L2 close-up** to distinguish nearby markers. The full system and inner planet maps project bodies onto the J2000 ecliptic, so some markers overlap. Pair orbit samples the instantaneous orbital plane. Uncheck **Free fall with primary** for the inertial potential. Readings always report the inertial total.

With the primary at x = 0 and secondary at x = 1, μ = GM₂/(GM₁ + GM₂). The collinear roots solve x − μ − (1 − μ)x/|x|³ − μ(x − 1)/|x − 1|³ = 0 by interval bisection. The triangular points have x = 1/2 and y = ±√3/2. The basis uses instantaneous separation and the relative velocity from a two-minute central difference. These are reference positions in an idealized circular restricted three-body problem. They need not be equilibria of the selected multi-body field. See [NASA’s explanation](https://science.nasa.gov/resource/what-is-a-lagrange-point/).

**Observation JSON** captures the selection, constants, vectors and points. **Time series CSV** follows the selected point or fixed J2000 offsets up to 60 time steps on either side of the instant. **L1–L5 CSV** reports primary-relative coordinates and both distances. Save to the notebook to restore the selected sources and probe.

### Solar data and verification

Positions use Astronomy Engine 2.1.19 for planets, the Moon and the Galilean satellites. We approximate Pluto's center using the Pluto–Charon barycenter and Charon offset. For the other 22 satellites, `node research/build-moons.cjs <folder> --download` retrieves [JPL Horizons](https://ssd.jpl.nasa.gov/horizons/) geometric states relative to the parent planet's center. Omit `--download` to rebuild from previously saved files. Each series contains 2,401 positions and velocities from 1900-01-01 through 2101-01-02 TDB. Positions are stored in meters and velocities in units of 10⁻⁸ km/s. TT approximates TDB. We propagate the osculating ellipse at each bounding sample with a nominal sidereal period, then blend the two positions by elapsed time.

[JPL physical parameters](https://ssd.jpl.nasa.gov/sats/phys_par/), [mean elements](https://ssd.jpl.nasa.gov/sats/elem/) and [individual gravitational constants](https://naif.jpl.nasa.gov/pub/naif/generic_kernels/pck/gm_de440.tpc) inform the model. The mass of Nereid is an illustrative estimate assuming 1,500 kg/m³ density. Exclude it to avoid that assumption. Interior fields use uniform spheres. Changing sources does not recompute ephemerides.

Run `node solar-test.cjs` for source isolation, all five points across six pairs compared with Astronomy Engine, and an independent comparison with Horizons at 2024-04-08 18:00 UTC. The reference file `research/moon-check.json` uses each satellite's parent center, J2000 ecliptic frame and km. At that one instant the largest relative position discrepancy for the 22 interpolated moons was about 0.58% of parent distance. This is not an error bound. Check high-precision work against direct ephemerides.

## Earth, Moon and Sun

Open [Earth · Moon · Sun](https://gravitational-research-platform.ben-anderson534104.chatgpt.site/#orbital-wells) or use the link within Gravity wells. Set a UTC date and time between 1900 and 2100. Try **2024 eclipse** for a near alignment, then **Play orbits**. Six hours per step gives about a month of coverage in the 121-sample plot. Use shorter steps to resolve Earth's daily rotation. Widely separated samples can miss short-period variations.

- **Follow** determines how the probe moves. XYZ offsets in km use parallel J2000 ecliptic axes relative to the chosen center. Changing XYZ origin preserves the instantaneous point. Earth latitude and longitude follow a rotating 6,371 km sphere. Height is measured from this sphere. The Earth–Moon midpoint and percentage modes track the moving center line.
- The two panels share a geocentric Z slice through the probe. Select a location directly on a well or the flat map. The solar scale shows total potential throughout. Body markers are projected onto the slice. The cross-section follows the actual three-dimensional Earth–Moon line, even when the centers lie off the slice. Its fixed logarithmic scale shows the combined Earth-relative potential in MJ/kg. Click it to track a fraction of the separation.
- **Total potential** sums all three Newtonian potentials. **Earth free fall** subtracts the external potential at Earth’s center and its linear part. **Moon + Sun tides** retains only that external remainder. The matching accelerations are negative potential gradients. The tidal vector is the difference in external acceleration between the probe and Earth’s center. The table includes all three components and their vector norm.
- **Record in notebook** preserves time, sampling window, probe, layers and plot controls. Observation JSON includes the state, source positions, constants and all samples. Time series CSV reports components in m/s² and potential in J/kg. Local field CSV samples a 101 × 101 square at the probe Z using the selected local layer.

The bundled [Astronomy Engine 2.1.19](https://www.npmjs.com/package/astronomy-engine/v/2.1.19) by Don Cross retains its MIT license in `dist/astronomy.browser.min.js`. We rotate the geometric Moon vector and negated heliocentric Earth vector into J2000 ecliptic coordinates. Ground probes use sidereal time and an equator-of-date rotation. The simulation uses [JPL gravitational parameters](https://ssd.jpl.nasa.gov/astro_par.html), spherical exteriors and idealized uniform-density interiors. It excludes multipoles, other gravitating bodies, relativistic corrections and rotation forces. Use full precision ephemerides and body models for navigation.

Run `node orbit-test.cjs` for field gradients, rotations, interior continuity checks and an independent [Horizons](https://ssd.jpl.nasa.gov/horizons/) comparison. Reproduce the comparison using targets 301 and 10, center 500@399, geometric vectors in km, ecliptic J2000, 2024-04-08 18:00:00 UT. The test covers one instant. It does not establish a bound across the full date range.

## Gravity wells

Open **Gravity wells** or follow [the direct link](https://gravitational-research-platform.ben-anderson534104.chatgpt.site/#gravity-wells). Drag the globe to rotate, click to place the probe, or use the arrow keys. The flat map shows the far side too. The well samples the chosen latitude around all longitudes with a cutaway facing the viewer. Its height shows gravitational potential. Colors show departures in inward radial gravity. The white marker follows the probe. Relief exaggerates the potential departures for visibility and leaves the numerical readings unchanged.

1. Start at **Moon · Crisium basin**. Compare the basin and its surroundings, then increase altitude to see shorter wavelength features fade. Compare [GRAIL gravity models](https://doi.org/10.1002/2014GL060027) with [JPL’s account of lunar mass concentrations](https://www.jpl.nasa.gov/news/nasas-grail-mission-solves-mystery-of-moons-surface-gravity/).
2. Select **Earth · weekly changes** and **Play changes**. Scrub to a date, then switch between **At probe** and **Global RMS**. The first plots signed change at a location. The second plots the root mean square across a sphere at that altitude. A rotating tide can move past the probe while keeping a constant global amplitude.
3. Return to the Moon and choose **Time change**. The simulated tide from Earth is separate from the fixed mass concentrations. Compare it with [Goddard’s lunar tidal measurements](https://pgda.gsfc.nasa.gov/products/96). The other non-Earth bodies also use simulated cycles. The Enceladus response is hypothetical.
4. Use **Record in notebook** to preserve and replay the analysis. **Field CSV** saves the 240 × 121 longitude and latitude grid for the displayed layer. **Time series CSV** saves local potential and acceleration changes plus global RMS gravity change. **Analysis JSON** includes settings, coefficients source links, assumptions, series and references. Select **Cite in notebook** under **Further study** to add a source.

### Field models and time sampling

The static field uses fully normalized real spherical harmonics. Included maximum degrees are 64 for Moon GRGM900C, 48 for Earth GGM05C, Mars GMM-3 and Venus MGNP180U, 36 for Mercury JGMESS160A, 5 for Titan (Durante et al.) and 3 for Enceladus (Park et al., case 2). Regional detail omits degree two. Full departures use all retained degrees above the monopole. Gravity is evaluated outside a reference sphere, without terrain, centrifugal acceleration or horizontal components. Altitude zero can lie below actual terrain. High-degree structure and measurement uncertainties are omitted. Use the original solutions for quantitative mission planning.

The [NASA GSFC satellite laser ranging series](https://earth.gsfc.nasa.gov/geo/data/slr) uses version 3 coefficients of degrees 2–5 after subtracting their mean over 157 weekly midpoints from January 2023 through December 2025. The 28-day windows overlap. These broad-scale changes cannot resolve individual basins. The other six histories model the induced degree-two potential over 120 evenly spaced phases, minus the cycle mean. Equations and parameters appear beneath each graph. The display scale stays fixed across a body's playback at a given altitude.

The bundled data work offline. Run `node research/build-gravity.cjs <folder> --download` with curl to fetch the inputs and rebuild the data, or omit `--download` to reuse saved files. Run `node gravity-test.cjs` to check the field synthesis, potential gradients, global RMS, lunar cycle and Earth chronology. The [Earth static model](https://doi.org/10.5880/icgem.2016.002) and Mark Wieczorek’s [Titan](https://zenodo.org/records/10808302) and [Enceladus](https://zenodo.org/records/10809142) compilations are used under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The displayed coefficients are rounded and truncated, with normalization converted for the two Saturnian satellites.

## Technology development

Choose **Technology development** or open `dist/index.html#development`. Each project includes a testable prediction, a development plan, limitations, and links to papers. These are metrology, analogue and numerical studies. None demonstrates a working warp engine.

| Research path | What to compare | Suggested reading |
| --- | --- | --- |
| Differential gravimetry | Change sensor spacing and pulse timing. Compare the differential phase with a uniform-gradient prediction. | [Bertoldi et al., Eq. 5](https://arxiv.org/abs/physics/0606126), [Perrin et al., double-loop alternative](https://arxiv.org/abs/1810.06042) |
| Optical clock comparison | Compare fractional shifts at different heights after correcting the reference offset. | [Bothwell et al.](https://arxiv.org/abs/2109.12238), [Takano et al.](https://arxiv.org/abs/1608.07650) |
| Water-wave horizon | Test the zero of the upstream long-wave velocity against flow measurements. | [Weinfurtner et al.](https://arxiv.org/abs/1008.1911), [Michel & Parentani](https://arxiv.org/abs/1508.02044) |
| Warp wall requirements | Compare calculated equatorial energy densities with independent solver output. | [Alcubierre](https://arxiv.org/abs/gr-qc/0009013), [Pfenning & Ford](https://arxiv.org/abs/gr-qc/9702026), [Santiago et al.](https://arxiv.org/abs/2105.03079), [Fuchs et al.](https://arxiv.org/abs/2405.02709) |
| Critical light trajectories | Bracket the critical impact parameter for a Schwarzschild horizon or an Ellis throat. | [Tsukamoto](https://arxiv.org/abs/1607.07022), [Hioki & Maeda](https://arxiv.org/abs/0904.3575), [Cardoso et al.](https://arxiv.org/abs/1701.01116) |

The first parameter sets the highlighted point. The other parameters remain fixed during a 101-point sweep. Paste or load up to 400 comma-separated numeric pairs (16,000 characters, optional `x,y` header). Use the displayed units. For example, choose **Optical clock comparison** and paste these illustrative values.

```csv
x,y
1,1.10e-16
2,2.16e-16
5,5.50e-16
```

The plot overlays the supplied values in gold. Residuals equal supplied minus predicted values at each supplied x. RMS is unweighted and has the same units as y. Document calibration, provenance and uncertainties in the notebook. **Export CSV** includes the selected point, sweep and residuals. **Analysis JSON** also includes model settings, input text, limitations and paper links. **Cite in notebook** adds a reference to the draft. Save an entry for replay before leaving.

## Local accounts and recovery

This section applies only to the standalone file opened directly from disk.

1. Choose **Sign in** and **Create account**. Use a case-insensitive user ID of 3–40 ASCII letters, digits, dots, underscores or hyphens. Passwords must contain at least 14 Unicode code points. There is no password reset.
2. The account menu offers **Encrypted backup** for the notebook, draft and both applied equation slots. Keep a copy outside the browser. To restore in another browser, open **Sign in**, enter the original credentials, expand **Restore an encrypted backup**, select the file and sign in. Restore refuses to overwrite an existing ID.
3. **Sign out** reloads this tab. Other signed-in tabs remain open. Avoid simultaneous edits in multiple tabs. If a tab reports a conflict, save a backup there before reloading. Use **Export notebook** and **Import JSON** to merge saved entries.

Accounts belong to the current browser profile and site. No server receives credentials or research. Guest work remains unencrypted and separate. To transfer guest entries, export the guest notebook, sign in and import the JSON. **Notebook and analysis downloads are plaintext.** Opening the local file, moving it or switching to a hosted copy can change the storage location. Clearing browser data, private browsing and storage quotas can cause loss of access. Keep backups.

The browser derives a non-extractable AES-256-GCM key with PBKDF2-HMAC-SHA-256, a random 16-byte salt and 600,000 iterations. Each write uses a fresh 12-byte IV and authenticates the account identifier. The ID is visible in storage and in encrypted backups. The key stays in the unlocked page. Use a trusted copy of the application and a browser supporting Web Crypto and Web Locks, preferably on HTTPS or localhost. Local encryption cannot prevent deletion of browser data or access to an unlocked tab.

Run `node verify.cjs` for numerical checks. With Playwright installed, `node development-browser-test.cjs` exercises local accounts, encrypted restore in a fresh browser context, draft recovery, replay, exports and mobile layout. Set `EDGE` to a Chromium executable if needed.

## Research notebook

Open **Research notebook** from the simulator workspace bar. Enter a title, question or hypothesis, results and limitations, and references. **Save new entry** records a timestamp and the active workspace. The notebook preserves prior entries when you revise a hypothesis. Expand a saved title to review its contents or remove it. You can undo the most recent removal in the current tab.

- **EHT observations** records both datasets, source revision, model parameters, probe position, view and camera. **Replay & open** recalculates the comparison from the bundled release and copies the text into the draft. The notebook displays an RMS summary computed from the recorded settings. Keep the separate comparison JSON when you need the numerical results as originally exported.
- **GW observations** records both detector IDs, data revision, conditioning choice, span, spectral window, probe sample, view and camera. Entries show probe amplitudes, strongest local frequency bins and eligible lag comparisons. Replay recomputes the plots and statistics from the bundled data. Export the analysis JSON for a separate numerical record.
- **Matched filtering** saves both recordings, reference or noise mode, injected waveform, timing and strength, search families and template choices, probe, view, camera and analysis revision. A saved entry shows the selected peaks and, for injections, the noise-only peaks and overlap. Replay recomputes from the matching bundled revision. Save the analysis JSON separately to preserve numerical outputs.
- **Wind tunnel** records the existing version 1 experiment snapshot including the two models, numerical settings, custom profiles, field and view. Replay uses the same validation and computation as **Open experiment**. Replaying a custom equation is session-local.
- **Detector network** captures the two search configurations, injected direction, camera, probe, threshold and trial count. Entries include recorded peaks, directions, slide counts and any completed recovery counts. Replay recomputes the maps and reruns a requested sweep, including one in progress when saved. A saved summary is a historical record. Use the JSON analysis export for complete numerical results.
- **Technology development** stores the path, parameters and supplied comparison pairs. Replay recomputes the sweep and residuals.
- **Black holes, Wormholes, Virtual observatory, Gravitational waves, Quantum vacuum, Spacetime media, Transformation optics and Analog lab** store controls, view and camera. Replay pauses animations at the captured position. Analog lab includes measurements for each active configuration. Use its separate export to keep all trials. Older text-only entries retain their workspace links.
- The notebook records the active simulator. Use separate exports for raw numerical arrays, standalone Metric Lab and Shell experiments, and sweep bundles.

The draft autosaves as you type, including a snapshot of the active simulator when available. **Resume draft experiment** restores those settings. Editing a draft in another workspace updates its snapshot. **Save new entry** always records the currently active simulator. Changes to simulator controls alone remain temporary until recorded or exported.

**Export notebook** saves a versioned JSON backup. **Import JSON** merges compatible entries and skips exact duplicates. Limits are 200 entries and 1,000,000 serialized characters per notebook, with an input file limit of 4 MB. Replay requires the matching GW or EHT release or a compatible tunnel experiment. Review notes and any custom equations before sharing the backup.

## Bayesian localization

Open **Detector network** at `dist/index.html#network` and choose **Add Virgo**. The two panels use the same [GW170814](https://gwosc.org/events/GW170814/) recording and a fixed SXS:BBH:0305 template scaled to 60 solar masses. With circular polarization and the default amplitude prior, adding Virgo narrows the 90% credible region from about **401 to 45 square degrees**. These are reproducible estimates from this exercise. Use the [published analysis](https://doi.org/10.1103/PhysRevLett.119.141101) for the collaboration's results.

- **SNR vs posterior** copies A's experiment to B and compares the maximized coherent signal-to-noise ratio (SNR) with the marginalized sky density. **Compare priors** uses the same data in both panels with amplitude prior widths of 3 and 20. Each panel also has independent statistic and prior controls.
- Click a direction in **2D sky map** or **3D sky sphere** to probe both maps. Drag or use the arrow keys to rotate the linked spheres. Center on either peak and zoom up to 4× to inspect a small region. Zoom leaves the numerical grid unchanged.
- White and teal outline the 50% and 90% highest-density regions. Gold marks the maximum a posteriori (MAP) direction on a posterior map. Pink marks an injection. Color shows natural log density relative to each panel's peak, clipped at −14. Compare areas and probe values across panels. The site table and peak SNR refer to the separate coherent search.
- **Posterior CSV** exports posterior cells for the selected Bayesian panels. **Export JSON** includes probability masses, densities, region thresholds, enclosed probabilities and injection checks when applicable. **Record in notebook** saves the settings including selected windows, prior widths, layers, probe, zoom and requested searches. Replay recomputes the results. Older network entries reopen on the coherent score layer.

### What the posterior assumes

The model assumes a signal of the chosen shape, independent stationary Gaussian detector noise with the bundled spectra, and a uniform prior per solid angle. Given the unit network response w and delayed complex filters z [defined below](#coherent-statistic-and-localization), assign independent zero-mean Gaussian priors of width σ in apparent network SNR to the two common signal quadratures. Integrating them gives the relative likelihood at each time and polarization

```text
L = exp(σ² |Σ conj(wᵢ) zᵢ|² / (2 (1 + σ²))) / (1 + σ²)
```

Average L with equal weights over 321 geocenter samples at 4096 Hz within ±39.0625 ms and both circular signs or the chosen linear mode. The implementation sums in log space and uses six-point Lagrange interpolation at eight subdivisions per detector delay tick. Simulated injections retain the underlying 4096 Hz timing grid. The amplitude prior is the same in every direction after response normalization. There is no distance, population, calibration or waveform-parameter marginalization. For a fuller treatment see [Singer and Price on BAYESTAR](https://arxiv.org/abs/1508.03634).

Evaluate 288 × 144 midpoint cells at 1.25° spacing. Multiply by each cell's solid angle ΔRA × (sin Decₕᵢ − sin Decₗₒ) in radians and normalize to unit total probability. Density is reported per square degree. Accumulate whole cells in descending density order, including ties at the cutoff. Enclosed mass can exceed the target. Check the cell count before interpreting narrow regions. Even pure noise has a normalized map under this signal hypothesis. The regions have no guaranteed frequentist coverage.

### Longer detector noise and false alarms

Choose off-source noise or injection data and select a **Noise window** to change the recording and sidereal angle. **Run background search** compares each panel's peak coherent SNR to maxima from 128 simultaneous, nonoverlapping two-second windows, holding out the selected numbered foreground window when applicable. Each control repeats the same one-template, 2,522-direction, 81-time and polarization search at its own GPS epoch. This tests the coherent peak even when displaying a posterior. **Background CSV** saves the individual controls.

For k maxima at least as loud as the foreground among n controls, the adjusted tail rank is (k+1)/(n+1). With zero exceedances among 128 controls the resolution floor is **0.775%**. The 95% Wilson interval for the raw fraction k/n then extends to about 2.91% under independent, identically distributed trials. The 256 seconds of input cover just 128 × 81/1024 = 10.125 seconds of candidate time by sample count. Nearby windows, shared noise estimates and changing detector conditions limit the interpretation. Selecting a template or threshold after checking multiple results adds trials. Neither this estimate nor the short slides establish an annual false-alarm rate or a detection probability.

For recovery tests, **Use distinct long-file windows** selects the middle window index of each equal subdivision of the archive, one per direction. Each strength reuses those same windows to allow paired comparisons. The trials export includes GPS times. Recovery continues to use the coherent search criteria below.

### Reproduce the noise archive

The bundled spectra derive from [GW150914](https://gwosc.org/events/GW150914/) H1/L1 V2 and [GW170814](https://gwosc.org/events/GW170814/) H1/L1 cleaned and V1 Virgo releases from GWOSC (LIGO/Virgo, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)). The builder verifies the five HDF5 checksums and selects eight aligned 32-second blocks per detector at ±128, ±512, ±960 and ±1440 seconds relative to GPS 1126259462 or 1186741861. Each second must pass DATA, CBC_CAT1 and CBC_CAT2 and have no flagged compact-binary or burst hardware injection. Other injections, lines and noise transients may remain.

Each two-second 4096 Hz clip is demeaned, tapered, Fourier transformed and divided by the fixed event-specific amplitude spectral density over 35–400 Hz. The archive stores interleaved signed 16-bit complex components with one float scale per window. The maximum relative spectral L2 error across 640 clips was below 0.00012. The simulator works offline with these derived data.

Run `python research/build-background.py --check` with Python 3.11+, NumPy and h5py to download and compare against the archive. Add `--cache PATH` for an existing directory of source files. Omit `--check` to regenerate. Run `node bayes-test.cjs` for likelihood, sky measure, region, data and background checks and `node bayes-browser-test.cjs` with Playwright and Chromium for controls, comparisons, exports and replay.

## Detector network

Open **Detector network** or `dist/index.html#network`. The default compares [GW170814](https://gwosc.org/events/GW170814/) in LIGO Hanford and Livingston (H1/L1) with the same event including Virgo (V1). Choose any pair of these three instruments or all three. [GW150914](https://gwosc.org/events/GW150914/) has H1 and L1 only. KAGRA's O3GK sample belongs to a different epoch and remains available for single-detector analysis.

### Explore a network

1. **Add Virgo** restores the two-site versus three-site example with a 60 solar-mass time scaling of SXS:BBH:0305. **GW150914 vs GW170814** compares events. Each panel searches **one** selected template over the sky, time and the selected polarization model. The individual **Matched filtering** bank provides a separate comparison across template scales.
2. **Network search** in Matched filtering opens the full simultaneous network for each panel's event. It transfers the search family, scale, input type, nominal target and 2D/3D choice. Network injections use the selected search template and a common geocenter time, even if the single-detector injection was mismatched or shifted. The new target is for the full network. Circular polarization is the initial binary choice and linear plus is the initial bubble choice.
3. **2D sky map** uses right ascension (RA) increasing leftward and declination (Dec) increasing upward. In **3D sky sphere**, drag or use arrow keys to rotate both panels. **Center A** and **Center B** bring the indicated peak into view. Click either map for a shared probe. Gold marks the best direction and pink the injected direction when visible. Angles are degrees. Interpolated color uses each panel's own maximum. Numeric readouts use the sampled grid. Compare SNR values directly across panels.
4. The site table reports theoretical geocenter-to-site delay in milliseconds, single-site filter magnitude at the winning sample and signed antenna factors. A positive delay means a later arrival. **Residual SNR** measures the component outside the assumed response at that time. Detector noise, a poorly fitting template or a wrong polarization can increase the residual.
5. **Inject collapse** compares a hypothetical pulse in the same off-source data with and without Virgo. Change the shared direction, target strength, polarization and waveform. **Noise vs injection** compares the full three-site background with an added pulse. The interactive injection is centered at geocenter time zero. **Sky error** is the angular separation of injected and peak directions. At zero strength there is no true direction to recover.
6. **Run recovery tests** runs a separate matched-template experiment on the off-source observations for each configured network, waveform and polarization. Choose 8, 16 or 32 trials per strength and a minimum SNR from 3 to 15. A completed sweep stays available while you change the interactive injection direction, strength or data mode. Changing the network, template, polarization, cut or trial count clears the prior sweep. Cancel to discard a partial sweep.
7. **Sky scores CSV** contains coordinates and both coherent scores. **Trials CSV** contains trial settings, truth, recovered peaks and pass flags. **Export JSON** includes the setup, source URLs and checksums, grid, peak and per-detector components, time-slide peaks, and completed trials. Use **Record in notebook** to save the comparison for replay. The notebook import reads exported notebooks, not the standalone analysis files.

### Coherent statistic and localization

The workbench reuses the [two-second spectra, templates and noise estimates](#matched-filtering). Detector vertices and arm unit vectors come from the [LALSuite detector header](https://github.com/lscsoft/lalsuite-archive/blob/master/lal/src/tools/LALDetectors.h). The search treats Earth as stationary within each short clip. GPS time is converted to approximate Greenwich mean sidereal angle using the [GMST polynomial](https://www2.mps.mpg.de/homes/fraenz/systems/systems3art/node10.html), taking UTC as UT1 and GPS minus UTC as 17 s for GW150914 and 18 s for GW170814. Coordinates are approximate equatorial angles of date. There is no precession, nutation or polar-motion correction to a catalog frame.

For right ascension α, declination δ and sidereal angle θ, the Earth-fixed source direction is n = (cos δ cos(α−θ), cos δ sin(α−θ), sin δ). The delay is −r·n/c. The response tensor D = (x⊗x − y⊗y)/2 uses the two arms. For tangent vectors e pointing east and b north, F+ = D:(e⊗e − b⊗b) and F× = D:(e⊗b + b⊗e). The two linear modes fix this basis. The circular model evaluates F+ ± iF× and keeps the stronger sign. It assumes one waveform with a shared complex amplitude, a restricted polarization model. It does not fit arbitrary independent plus and cross waveforms.

For each site i, multiply its chosen antenna response by its unnormalized noise-weighted template norm. Normalize this complex vector to unit length over the selected detectors, giving w. Evaluate the complex two-phase matched filters z at the appropriate delayed times. The algorithm computes

```text
coherent SNR = |Σ conj(wᵢ) zᵢ(t + delayᵢ)|
residual SNR = sqrt(max(0, Σ |zᵢ|² − coherent SNR²))
```

Zero-padding the frequency series gives a delay grid of 1/4096 s. Round only the projected delays to this grid. The common geocenter time search has 81 samples at 1/1024 s spacing, from −39.0625 to +39.0625 ms. The directional search samples every 5° in RA and Dec with one cell per pole, 2,522 directions in total. Each direction retains its maximum over time and any tested signs. Two detectors often leave extended arcs. At the poles the fixed linear basis adopts RA zero. Bright regions are scores, not posterior probability, credible area or calibrated sky localization. The default peak should not be used as a catalog position. See [Bose et al. on coherent searches](https://arxiv.org/abs/1104.2650), [localization beyond triangulation](https://arxiv.org/abs/1712.04724) and the [published GW170814 analysis](https://doi.org/10.1103/PhysRevLett.119.141101).

### Short time-slide comparison

Each panel automatically repeats the same sky, time and polarization search on 32 time slides of its off-source noise. For slide i from 0 through 31, let j = i mod 8 and k = floor(i/8). In network order choose centers indexed by j, (j+k+2) mod 8 and, for three sites, (j+[4,5,6,2][k]) mod 8. Center m is at (40m−140)/1024 seconds. Site centers differ by at least 78.125 ms, exceeding twice the longest network light travel time. Every slide uses the loudest score in the same search window. Pink bars indicate scores at or above the foreground peak.

If B slides meet or exceed the foreground peak, the displayed empirical tail rank is (B+1)/33. Zero exceedances gives **3.03%**, the resolution floor, not a measured chance of astrophysical origin. There are only two seconds of off-source data per detector. Overlapping windows, repeated samples and shared PSD estimates make slides dependent. Changing templates after seeing results adds further trials. This exploratory false-alarm estimate cannot support a discovery claim or a rate per year. See [Wąs et al. on background estimation by time slides](https://arxiv.org/abs/0906.2120).

### Automated injections and checks

The injection uses the full event network response before any detector is dropped. Each detector receives the same source with its own projected delay, phase, antenna factor and sensitivity. The workbench adds a scaled and delayed unit-template autocorrelation to each complex off-source filter series. By linearity this is equivalent to injecting the selected waveform before filtering with the fixed PSD. For a subset, expected SNR is the full target times the norm of the retained response components. A subset comparison therefore leaves common detector signals unchanged. The bubble templates are the simulator's prescribed pulses, not observed warp signals.

At target SNR 0, 4, 6, 8, 10, 14 and 20 the sweep uses the same deterministic approximately equal-area Fibonacci directions, varying phase and alternating circular handedness. Each trial shifts the common noise center among the eight positions above with no intersite slide. The geocenter injection is at zero relative to that center. The sweep uses the off-source central sidereal angle throughout. **Above cut** counts scores at least as high as the selected threshold. **Recovered** additionally requires a nonzero injection and a peak within five samples of zero (4.883 ms). **Within 20°** additionally requires angular error at most 20°. Zero-strength trials are background controls. These are illustrative criteria. Directional degeneracies can move the best geocenter time and cause recovery fractions to fluctuate. The same noise is reused and the injected templates are exactly known. The fractions are conditional on these settings, not independent population efficiencies.

Run `node network-test.cjs` for baseline timing, direct frequency-domain projection, noiseless recovery, detector subset, slide separation, reproducibility and validation checks. With Playwright and Chromium installed, run `node network-browser-test.cjs` for comparison independence, rotation, cancellation, exports, notebook replay and mobile layout. Set `EDGE` if needed. No extra data downloads are required.

### Example recovery run

Select **Add Virgo**, set trials per strength to 32 and leave minimum SNR at 6. The following counts are from the 448-search run with the default 60 solar-mass SXS template and circular model. The last two columns count recoveries also localized within 20°. The zero-strength controls had no threshold crossings in either panel. Counts include correlated noise reuse and should not be generalized to observatory performance.

| Full target SNR | H1/L1 recovered | H1/L1/V1 recovered | H1/L1 within 20° | H1/L1/V1 within 20° |
| --- | ---: | ---: | ---: | ---: |
| 4 | 1 | 1 | 0 | 0 |
| 6 | 4 | 13 | 0 | 8 |
| 8 | 12 | 23 | 4 | 15 |
| 10 | 16 | 26 | 8 | 21 |
| 14 | 19 | 28 | 13 | 25 |
| 20 | 22 | 31 | 16 | 31 |

## Matched filtering

Open **Matched filtering** in the main simulator or load `dist/index.html#matched-filter`. In **GW observations**, **Filter this pair** transfers both recording IDs and the 2D or 3D choice. Filtering uses dedicated two-second data and its own noise weighting, so that shortcut resets filter parameters and leaves the observation plots intact.

### Run an experiment

1. **GW150914 · H1 / L1** compares two measured event excerpts with the same black-hole template. Each panel can use any of the six [GWOSC recordings](#gw-observations). KAGRA is a background recording from a separate epoch. Choose **Reference** for the original interval, **Off-source noise** for data eight seconds earlier, or **Noise + injection** to add a prescribed signal to that earlier interval. The latter two choices use identical underlying noise for a given recording.
2. **Noise vs collapse** adds an illustrative 170 Hz scale bubble collapse to panel B with target SNR 12 at +48.83 ms. At this time the selected filter gives approximately 1.50 in the original Hanford noise and 12.27 with the injection. Try reducing **Target SNR** to zero. Both filter curves should coincide numerically. Increasing strength does not guarantee a larger score at every sample because noise and signal add with phase.
3. **Same injection, two filters** holds the signal and noise fixed. Compare a collapse template against the black-hole bank. Change **Search with** or the search slider without modifying **Inject**. Use **Match search to injection** to restore the matching template. **Copy A to B** makes a separate copy. Selecting injection mode initially matches the search to the injection. Subsequent edits to either waveform are independent.
4. In **2D template bank**, click a row to choose a filter and a time. Each of the nine rows represents one tested value. The colored trace is whitened data, gold is the fitted waveform, and the lower trace shows the selected SNR time series. A gray curve shows noise alone for an injection. The dashed gold line indicates nonzero injection time and the white line follows the shared probe.
5. In **3D response**, drag either plot or focus it and use arrow keys. Both rotate together. Teal is time and violet is the ordered template index, with dots at the increasing ends. Height and color represent SNR using each bank’s own maximum. Gold highlights the selected row. The surface connects discrete rows for display only. The sampled masses are slightly unevenly spaced. Compare the numerical scores across panels.
6. **Selected peak** is the highest score for the chosen row. **Best in bank** searches all nine rows. The **peak offset** is signed peak time minus the injection reference time. A noise peak or mismatched template can displace the maximum. **Noiseless overlap** gives the fraction of ideal signal SNR retained at the true injection time after phase adjustment. It compares waveform shapes even at zero strength. **At injection** compares the actual mixed and background scores at that sample.
7. **Record in notebook** stores settings alongside your hypothesis, results and limits. **Traces CSV** contains both whitened traces, fits, injection terms, GPS times, template settings, selected SNR and noise-only scores where applicable. **Export JSON** adds all nine filter curves per panel, complex peak components, recovery metrics, source identifiers, template checksum and replay settings. Use notebook JSON for import.

### Waveform provenance

The numerical-relativity bank uses the [SXS Collaboration](https://data.black-holes.org/waveforms/) simulation **SXS:BBH:0305**, as distributed in the [GWOSC GW150914 release](https://gwosc.org/events/GW150914/) and [tutorial](https://gwosc.org/s/events/GW150914/GW150914_tutorial.html). The [reference file](https://gwosc.org/s/events/GW150914/GW150914_4_NR_waveform.txt) has a 74.6 solar-mass detector-frame scale and an amplitude and phase adjusted for GW150914. The simulator evaluates this one projection at time t × 74.6/M using linear interpolation at 4096 Hz, with half-cosine tapers over the first 256 and last 32 original samples. The nine total masses are 50, 55, 60, 65, 70, 74.6, 80, 85 and 90 solar masses. Mass ratio and dimensionless spins stay fixed. These are nine time scalings of one simulation. The free amplitude and phase and the prior adjustment to this event limit independent inference. See the [SXS catalog paper](https://arxiv.org/abs/1904.04831).

The three bubble families reuse the plus-polarization functions in `dist/waves.js`. Their dimensionless time is u = f t with scale frequencies 80 through 320 Hz in 30 Hz steps. Formation is the prescribed quadrupole ramp, collapse is the damped burst with tail coefficient 0.35, and the cycle combines them. A cosine taper ends the response between u = 30 and 36. The scale frequency sets pulse duration and need not be the strongest frequency bin. Time zero denotes the pulse onset, or the SXS file’s time origin for a binary. These band-limited laboratory examples use arbitrary strength. [Clough, Dietrich and Khan](https://arxiv.org/abs/2406.02466) studied a specific collapse with numerical relativity. Their simulated radiation is distinct from these illustrative pulses. No distance, bubble size, stress tensor or observed warp signature follows from an injection.

### Filter definition and limits

The builder reuses the verified 4096 Hz files and DATA checks below. In each 32 s segment, reference and noise centers are the listed GPS sample and eight seconds earlier. Each two-second clip is demeaned and tapered over its outer 0.25 s on each end with the smooth polynomial 35u⁴ − 84u⁵ + 70u⁶ − 20u⁷. Its center becomes time zero. Only positive Fourier bins from 35 through 400 Hz are retained with Δf = 0.5 Hz. Data and templates use the same transform convention with the sample interval included.

Noise power S is the median of 21 one-sided Hann periodograms of two seconds each, starting at whole seconds 0–4, 10–12 and 18–30. These exclude both test intervals. The estimate divides by the independent exponential median expectation (sum of reciprocals 11 through 21). Overlapping windows, spectral lines and nonstationary noise limit this approximation. The browser stores √S and the complex data as float32 and computes in float64.

For Fourier data D and template H, form d = D/√S, h = (H/√S)/√(4Δf Σ |H|²/S). The two-phase filter is

```text
z(τ) = 4 Δf Σ d(f) conj(h(f)) exp(2π i f τ)
ρ(τ) = |z(τ)|
```

The inverse Fourier sum uses a 1024 Hz output grid over two seconds. Only the central 385 lags (±187.5 ms) are searched to reduce edge effects. The DFT remains periodic. Fits use the selected row’s peak complex z as a free scale and phase. Whitened traces use twice Δf times the real positive-frequency synthesis divided by √(731 Δf), in nominal stationary-noise standard deviations. The phase quadrature is a Fourier phase rotation of one projection. It does not reconstruct both physical polarizations.

An injection adds A hᵢ exp(−2π i f τᵢ) to d for unit-normalized template hᵢ. A is the ideal matching SNR and τᵢ ranges over ±125 ms. Adding after whitening is equivalent to adding the corresponding in-band Fourier strain with a fixed PSD. The original data, estimated spectrum and controls stay unchanged. The overlap is |4Δf Σ hᵢ conj(h)|. Changing detectors rescales physical amplitude to meet A independently. This is a single-detector exercise without antenna response, coherent network timing, vetoes, background trials or a false-alarm calibration. Scores are exploratory. A large maximum does not establish detection or measure a source mass. Compare the [PyCBC filtering example](https://pycbc.org/pycbc/latest/html/gw150914.html).

### Reproduce the matched filter

With the same Python environment as [the detector builder](#reproduce-the-detector-data), run `python research/build-filter.py --check`. It verifies the six HDF5 files and the pinned SXS reference SHA-256, then compares all regenerated values against `dist/filter-data.js`. An optional `--cache PATH` reuses the downloads. Omit `--check` to regenerate. Inputs come from GWOSC, LIGO, Virgo, KAGRA and the SXS Collaboration via GWOSC under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The transformations are described above. Follow [GWOSC acknowledgments](https://gwosc.org/acknowledgement/) and credit SXS when reusing these data.

Run `node matched-test.cjs` for NumPy reference peaks, direct Fourier sums, known complex amplitudes and time shifts, zero-strength controls, mismatch checks and snapshot validation. The default 74.6 solar-mass row gives nominal peaks of 20.06 (H1) and 14.69 (L1). With Playwright and Chromium installed, run `node matched-browser-test.cjs` to check rendering independence, orbit, exports, notebook validation, replay and mobile layout. Set `EDGE` to the browser executable if needed.

## GW observations

Open **GW observations** or `dist/index.html#gw-observations`. This workspace uses offline excerpts of calibrated detector strain, including noise. The separate **Gravitational waves** workspace produces illustrative synthetic signals. Neither workbench can establish the existence of a warp drive.

| Public recording | Instruments | Reference GPS time (s) | Use |
| --- | --- | --- | --- |
| [GW150914](https://gwosc.org/events/GW150914/) · [paper](https://doi.org/10.1103/PhysRevLett.116.061102) | LIGO Hanford H1 and Livingston L1 | 1126259462.40 | Compare the chirp and the sign of the detector responses |
| [GW170814](https://gwosc.org/events/GW170814/) · [paper](https://doi.org/10.1103/PhysRevLett.119.141101) | H1, L1 and Virgo V1 | 1186741861.53 | Select any two of the three noise-subtracted recordings |
| [O3GK](https://gwosc.org/O3/O3GK/) · [release DOI](https://doi.org/10.7935/38s2-7g84) | KAGRA K1 | 1270288912 | Explore background structure in a separate April 2020 interval. No merger is attributed to this segment. |

### Try a comparison

1. Start with GW150914 and **Whitened**. In the 2D spectrogram look for a bright ridge climbing in frequency near zero. Click either trace or map, or move **Time probe** to see both sample values and the strongest bin in each local spectrum. Try the 250 ms span, then 1 second. The reference is rounded to the nearest original sample. Each span places zero three quarters of the way across the chart.
2. Select **3D spectrum**. Drag either map or focus it and use the arrow keys. Both cameras rotate together. Teal and violet edges give time and frequency, with dots toward the increasing ends. The gold curve follows the closest displayed frame. The probe readout computes a separate window exactly at the selected sample. **Reset angle** restores the camera.
3. Try **GW170814** and switch just one detector. Each trace keeps its own vertical scale. Each spectrum uses its own maximum as 0 dB, with a floor of −36 dB. Compare numerical peak, RMS and bin amplitudes for magnitude. Equal color across panels indicates equal relative level only. **Filtered strain** retains dimensionless h. Whitening changes the relative amplitudes of frequencies and instruments.
4. Select KAGRA to study a different noise environment. Equal offsets represent different absolute GPS times across events. The lag scan runs only for distinct detectors recording the same event. **Swap A and B** reverses the comparison. **Reset comparison** restores defaults.
5. Use **Record in notebook** to capture the analysis with your notes. **Waveforms CSV** includes offset samples, relative milliseconds, GPS seconds, values, units and source URLs. **Export JSON** includes conditioned samples, spectra, summary statistics, correlation if available, source metadata, checksums and replay settings. Import notebook backups through the notebook dialog. Standalone analysis exports are for external processing.

### Processing and interpretation

The builder checks the original HDF5 files against published [GW150914](https://gwosc.org/GW150914data/md5.txt), [GW170814](https://dcc.ligo.org/public/0146/P1700341/001/md5.txt) and [O3GK](https://gwosc.org/archive/md5/O3GK_4KHZ_R1/strain-hdf.txt) MD5 lists, detector identity, sample interval, start time, finite samples and the DATA bit throughout each 32 s segment. For K1 the segment starts 512 s into the 4096 s file. These checks establish availability and file consistency. Instrumental lines and transients can remain.

At 4096 Hz the pipeline subtracts the mean, tapers the first and last second, then multiplies the Fourier coefficients by a real bandpass with half-cosine transitions at 35–45 and 370–400 Hz. Whitening divides the coefficients by the interpolated square root of median off-source periodogram power (26 Hann windows of 2 s, 50% overlap, excluding seconds 14–18). After inverse transformation, whitened data are divided by their standard deviation over seconds 2–14 and 18–30. The off-source normalization cancels constant periodogram factors. Both channels retain every fourth sample, aligned to the reference, and store 1.25 s as little-endian float32, including guards for full windows and shifts. Effective rate is 1024 Hz. GPS seconds equal `meta.start + meta.center/4096 + sample/1024`. The filters are noncausal. Do not infer precise onset times from these traces.

The browser computes a one-sided short-time Fourier transform with periodic Hann weights, 64 or 128 samples and an 8-sample hop. For each bin in 35–400 Hz, amplitude is twice the DFT magnitude divided by the sum of the weights. The display uses 20 log10 of the amplitude ratio. Bin spacing is 16 or 8 Hz. Longer windows trade timing detail for frequency resolution. RMS uses the displayed time samples. The peak is the largest absolute value, which can be noise.

The timing scan maximizes absolute Pearson correlation of A(t) and B(t + lag) over −30 through +30 samples, holding A’s displayed interval fixed and drawing B from its guards. Positive lag means B trails A. Default GW150914 gives −7 samples (−6.84 ms) and r ≈ −0.368. This descriptive statistic depends on the selected span and filtering. The search is unconstrained by detector separation, with no templates, antenna corrections, trials correction or significance estimate. It cannot establish a physical arrival time, source location or detection. See the [GWOSC analysis tutorial](https://gwosc.org/s/events/GW150914/GW150914_tutorial.html).

### Reproduce the detector data

The original data are provided by the Gravitational Wave Open Science Center (LIGO Scientific Collaboration, Virgo Collaboration and KAGRA Collaboration) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). This project excerpts, filters, whitens and resamples the recordings. See [GWOSC acknowledgment and funding guidance](https://gwosc.org/acknowledgement/), the [O1/O2 data paper](https://doi.org/10.1016/j.softx.2021.100658) and the [O3 data paper](https://doi.org/10.3847/1538-4365/acdc9f). Cite the applicable releases when using the data.

With Python 3.11+ and NumPy and h5py installed (tested with Python 3.14, NumPy 2.5.5 and h5py 3.16.0), run `python research/build-strain.py --check`. It downloads the six files and compares the rebuilt payload with `dist/strain-data.js`. Use `--cache PATH` for an existing directory outside the repository to retain and reuse downloads. Omit `--check` to regenerate. Numerical libraries may differ in last-bit rounding. For offline checks run `node strain-test.cjs` on Node 18+ and `node strain-browser-test.cjs` with Playwright and Chromium installed. Set `EDGE` to a browser executable if needed. The simulator itself requires none of these tools.

## EHT observations

Open **EHT observations** in the main simulator or load `dist/index.html#eht`. This workspace compares simple sky brightness models with calibrated interferometric measurements of M87*. The separate **Black holes** workspace calculates geometric capture boundaries. Those boundaries alone cannot predict telescope measurements.

### First study

1. Select **Ring vs Gaussian**. Both panels use April 5, 2017, high band. The compact flux is 0.34 Jy, the ring diameter is 42 microarcseconds (µas) and the Gaussian blur has full width at half maximum (FWHM) of 11 µas. These are adjustable starting values. No optimizer has fitted the measurements.
2. Click a point in the main 2D chart or either residual chart. The violet line marks the shared projected baseline. Each panel reports its nearest occupied radial bin. Check the drop and subsequent rise in correlated flux. The gold bars show the middle 50% of measured amplitudes within each bin. They measure scatter and are not uncertainty intervals on the median.
3. With these settings the radial RMS residuals are approximately 0.02691 Jy for the ring and 0.06566 Jy for the Gaussian. Change only one panel's parameters. The other panel keeps its data and settings. **Copy A to B** duplicates both the observation and model.
4. Open **Check both models across all eight datasets** to evaluate both parameter sets on each night and frequency without refitting. Select a row to load those observations on both sides. **April 5 vs 11** and **High vs low band** use the same default ring for two different observations. Compare sampling coverage before interpreting differences.
5. Select **3D visibility** and drag either panel or focus it and press the arrow keys. Both cameras rotate together. The horizontal axes u and v are projected baseline coordinates in billions of wavelengths (Gλ). Height is visibility amplitude in janskys (Jy). Gold markers are measured cell medians, the teal wire surface is the model and the violet circle traces the selected model baseline. The mesh is restricted to 1–8.5 Gλ. The two small sky previews are synthetic model brightness, 120 µas across with square-root contrast scaled to each peak. Neither view is a recovered image or a physical 3D reconstruction of the source.
6. Select **Record in notebook**. Save your hypothesis and the limits of the comparison. **Residuals CSV** exports both radial tables with parameters, counts, quartiles, predictions and signed residuals. **Export JSON** adds the source revision and file identifiers, u-v cell statistics, eight-dataset check, RMS, null positions and replay settings.

### Data provenance and reproduction

The offline bundle uses all eight M87 network-calibrated HOPS Stokes I CSV files from the [EHT Collaboration's 2019-D01-01 release](https://github.com/eventhorizontelescope/2019-D01-01/tree/27ae76aacb9067a83388395c3826012b97aac371). The observations cover April 5, 6, 10 and 11, 2017 at 227.0707 and 229.0707 GHz. Data are released under [ODC-PDDL 1.0](https://github.com/eventhorizontelescope/2019-D01-01/blob/27ae76aacb9067a83388395c3826012b97aac371/LICENSE.txt). Credit the [EHT Collaboration calibration paper](https://arxiv.org/abs/1906.11240) and the release when using these measurements. Each panel links to its original file.

The build script reads 51,119 rows and retains 45,623 at q = √(u² + v²) ≥ 1 Gλ, matching the compact-source demonstration. This deliberate cut excludes short spacings sensitive to more extended emission. The simulator ships aggregated summaries, not the original complex data. It bins retained samples by floor(5q) for the radial charts and by (floor(4u), floor(4v)) for the 3D plot, with baselines expressed in Gλ. Each occupied bin uses componentwise medians. Quartiles use linear interpolation at rank p(N−1) with zero-based ranks. Values are rounded to seven decimal places. No mirrored samples, interpolation across empty bins, phase information, debiasing, error weighting or polarization are added to the observations.

Run `node research/build-eht.cjs --check` with network access and Node 18+ to download the pinned tables, check each Git blob ID and compare the regenerated summaries with the shipped file. Omit `--check` to regenerate `dist/eht-data.js`. The simulator itself requires no network access. Run `node eht-test.cjs` for offline data counts, binning, sky integrals, Fourier projections, nulls, residuals and snapshot checks. With Playwright installed, `node eht-browser-test.cjs` exercises side-by-side independence, rotation, probe, exports, notebook replay, import, mobile layout and navigation. Set `EDGE` to an installed Chromium executable if needed.

### Visibility equations and interpretation

Let F be compact flux, d the ring diameter, σ = FWHM / √(8 ln 2), Q the projected baseline in wavelengths and k = 2πQ. Convert angles to radians. An infinitesimally thin circular ring convolved with a circular Gaussian has amplitude F |J₀(kd/2)| exp(−k²σ²/2). The Gaussian comparison has variance σ² + d²/8 per sky coordinate, giving amplitude F exp[−k²(σ² + d²/8)/2]. With equal input settings this matches the ring's flux and second angular moment. The Gaussian's equivalent diameter controls its width. It has no central hole. The ring's first visibility zero is at Q = 2.404825557696/(πd). The [interferometric ring analysis](https://arxiv.org/abs/1907.04329) motivates the Bessel transform. These toy models do not identify a photon ring.

The radial residual in each bin is median observed amplitude minus predicted amplitude at the median baseline. RMS is the square root of the mean squared residual across occupied bins, with equal weight per bin. The residual chart labels its vertical range independently. RMS is descriptive. It omits calibration correlations, thermal noise likelihoods, directional structure, source variability and selection effects. A smaller RMS cannot establish a particular black hole metric, wormhole or warp phenomenon. Quantitative inference would require instrument-aware predictions, uncertainties and additional observables such as closure phases.

## Spacetime media

Choose **Spacetime media** in the main simulator or open `dist/index.html#spacetime`. Select any two media independently or load one of six paired presets. The lab follows a one-dimensional electromagnetic wave through a prescribed material program. It uses a fixed laboratory frame. The modulation speed is the speed of a pattern. No bulk motion of matter is required by these equations.

### Read the displays

- **2D view** maps horizontal position x and upward time t. Click either map to select the same point on both sides. **3D view** turns the same data into two height surfaces. Drag either surface or focus it and use the arrow keys. **Reset angle** preserves the experiment. The third axis represents a field value, not a third spatial dimension.
- **Play** scans six time units in nine seconds. Scrub the slider to pause. The white line and lower trace show the current time slice. Click the lower trace or move **Probe position** to inspect another x. Gold dots mark the probe.
- **Displacement D** shows real electric displacement along a fixed polarization. Teal is positive and pink negative on the maps. To keep a common scale as the field grows, 3D height and the lower trace use D/(1 + |D|). Map brightness saturates at large magnitude. Readouts and exported samples retain unscaled values. **Index n** shows the imposed refractive index. Height is (n − 1.5)/0.6. Dashed horizontal lines mark switch times in 2D. Disable **Show boundaries** to hide overlays.
- Both sides start with a right-going unit-amplitude cosine of wavelength λ₀. Position is in λ₀, time in λ₀/c, speed in c and k = 2π. The initial index n₀ = 1.5 and relative impedance Z₀ = 1/n₀. The display spans −4 ≤ x ≤ 4 and 0 ≤ t ≤ 6. The incident wave continues beyond the displayed window. There are no reflecting end walls.
- **Export JSON** saves both parameter sets, camera, layer, selected time and position, 321 positions and 121 time rows per panel. Rows include D and index. Spatially uniform cases include complex amplitudes (dr, di, br, bi), forward and backward magnitudes, frequency and spatially averaged energy ratios. The file also includes exact switch schedules, Floquet results where applicable, and moving crossing offsets q and types. Recover each crossing position from x = q + u(t − 3).

### Time-varying electromagnetic media

**Time reflection** compares a dielectric index step with an impedance-matched step. **Uniform medium** is a reference without modulation. For relative permittivity ε and permeability μ, n = √(εμ) and Z = √(μ/ε). Ordinary switches hold μ = 1. The matched switch sets ε = n/Z₀ and μ = nZ₀. In the absence of impulsive sources, D and B are continuous at the time interface. Spatial homogeneity conserves k. The frequency magnitude changes by n₀/n. B is normalized to the incident D amplitude times the vacuum impedance.

For the complex coefficients of exp(ikx), each interval of duration Δt uses θ = kΔt/n and the following exact update. Both right-hand sides use the state at the interval start.

```text
D′ = D cos θ − i (B/Z) sin θ
B′ = B cos θ − i Z D sin θ
D± = (D ± B/Z)/2
```

With n changing from 1.5 to 2, both media give a frequency ratio of 0.75. The dielectric gives |D−| = 1/6 and the matched switch gives zero. The spatially averaged energy relative to launch is (n₀ Z)/(n Z₀) times (|D+|² + |D−|²). The external modulation can add or remove energy. The model omits the pump and switching hardware. See [Moussa et al. on temporal reflection and frequency translation](https://www.nature.com/articles/s41567-023-01975-y) and [the transfer matrix treatment](https://arxiv.org/abs/2503.15063).

**Slab interference** restores n₀ after a chosen duration. With high index 2, durations of 0.5 and 1 produce final backward magnitudes 7/24 and zero. Change the delay to test interference. At an exact switch the readout uses the new material state.

**Time crystal** repeats high and low intervals starting with a switch at t = 0. For period P, high fraction d and high index n₁, set α = kdP/n₁ and β = k(1−d)P/n₀. The half-trace of the one-period matrix is

```text
F = cos α cos β − (n₁/n₀ + n₀/n₁) sin α sin β / 2
```

At this incident k, |F| > 1 indicates a momentum gap with a growing eigenmode. The displayed amplitude growth rate is acosh(|F|)/P inside the gap and zero elsewhere. This infinite-periodic diagnostic differs from the finite-time field of the selected initial condition. Try the default periods of 1.25 and 0.875 with high fraction 0.57. See [Asgari et al., Photonic time crystals](https://arxiv.org/abs/2404.04899).

### Traveling spacetime metamaterials and optical horizons

**Moving grating**, **Front vs pulse** and **Optical horizons** prescribe n = n₀ + (n₁ − n₀) f(ξ) with ξ = x − u(t − 3). The grating uses f = (1 + cos(2πξ/spacing))/2, the front uses (1 + tanh(ξ/width))/2 and the pulse uses sech²(ξ/width). To isolate right-going propagation, all three keep Z = Z₀ and modulate both ε and μ. The one-dimensional Maxwell equations then reduce to

```text
∂t D + ∂x(D/n) = 0
dx/dt = 1/n
D(x,t) = J cos(2π x₀),    J = ∂x₀/∂x
```

Here x₀ is the start of the characteristic arriving at the probe. J gives the local wavenumber ratio. The frequency ratio is J n(x₀,0)/n(x,t). It compares phase derivatives along that characteristic, not spectral peaks measured by a detector. Backward tracing in elapsed time s integrates dξ/ds = u − 1/n and d log J/ds = (dn/dξ)/n². The solver uses fourth-order Runge–Kutta, a step of 0.05, a comoving mesh spaced by 1/80 and cubic interpolation. The probe separately traces its characteristic. The plots use a sampled mesh and can underresolve compressed fringes. The reported peak is the largest sampled |D|, with no claim of a continuous maximum.

A crossing occurs where 1/n − u changes sign. Solid gold tracks identify converging characteristics and dashed blue tracks identify diverging ones. Tangencies and uniform equality do not count. For n₀ = 1.5 and n₁ = 2 the pulse has two crossings for 0.5 < u < 2/3. Compare u = 0.42 with u = 0.58, then select **Index n** to locate the two edges. A crossing outside the visible slice is excluded from its count.

The traveling profiles are idealizations inspired by [luminal metamaterials](https://arxiv.org/abs/1907.08421) and [fiber-optical horizons](https://arxiv.org/abs/0711.4796). They neglect dispersion, absorption, nonlinear evolution of the pump and quantum fluctuations. An actual fiber can have distinct phase and group velocities. The simulator predicts classical wave behavior in a driven medium. It cannot establish a gravitational horizon, Hawking emission, a warp drive or faster-than-light communication.

Run `node spacetime-test.cjs` for switch continuity, matched response, time-slab cancellation, Floquet growth, crossing locations, comoving-frequency conservation and step refinement. With Playwright installed, run `node spacetime-browser-test.cjs` for presets, independent panels, linked rotation, time and position probes, mobile layout, export and workspace switching. Set `EDGE` to an installed Chromium executable if needed.

## Transformation optics

Select **Transformation optics** in the simulator or open `dist/index.html#optics`. Choose a medium in each panel. Presets set both media and the incident beam. The 17 launch labels b run from −1.28 to +1.28 in steps of 0.16. A parallel ray starts at (−3.2,b) with zero slope. A point-source ray starts at (−3.2,0) with slope b/3.2. In both cases b is the height at x = 0 without a device. Turn on **Vacuum reference** for dashed straight paths. Changing one medium preserves the other panel’s launch conditions, camera, and diagram scale.

- Use **Selected ray** to highlight a path in gold. The white markers follow the same fraction of each displayed geometric length. Play repeats every six seconds. Scrub to pause. Neither elapsed playback nor path length measures optical phase, travel time or a signal velocity.
- **3D view** sweeps the meridional paths into six planes about x using axial symmetry. Drag either plot or focus it and use the arrow keys to rotate both. **Reset angle** keeps the chosen media. The window is |x| ≤ 3.2 and transverse distance ≤ 2 in dimensionless units. All lengths stop at the first window exit. Angles are signed in the launch plane relative to +x. A side exit means the ray left the window, so the right-edge count is a geometric count, not transmitted power.
- Click a material profile or use **Material probe**. The gold dot on the axis and the vertical line on each chart sample the same x from 0 to 3.2 in steps of 0.01. The charts label their own vertical scales. Each readout gives either the signed isotropic index or the specified relative tensor components.
- **Export JSON** records the two parameter sets, launch geometry, probe and camera, all meridional coordinates, geometric lengths, exit data, material samples and numerical dispersion residuals where applicable. The file is generated locally.

### Optical warp analog

**Cloak vs warp** compares a spherical transformation medium with the stationary, boosted Tamm equivalent of an Alcubierre bubble. **Reverse warp** changes the sign of β relative to the incoming rays. **Switch coupling** holds the transverse tensor fixed while removing the magnetoelectric term in B. Only a coupling scale of 1 uses the full published model. Intermediate values are synthetic controls. The optical frame and x coordinate differ from the translating coordinates used in the main wind tunnel.

The implementation follows [Anderson, Mackay and Lakhtakia, equations 2, 7, 10, 11 and 18](https://arxiv.org/abs/1101.0044). It reuses the tunnel’s normalized tanh profile f with radius 1 and σ = 1/w. In the meridional plane, with the coupling slider η,

```text
r² = (1 − β²)x² + y²
D = 1 − β²(1 − f)²
a = (1 − β²)/D
G = η β f [1 + (1 − f)β²]/D
γ = diag(1,a,a)       Γ = (G,0,0)
2H = (kₓ − G)² + a kᵧ² − a² = 0
```

The normalized wavevector is initialized so that ∂H/∂k points along the requested launch direction. Hamilton’s equations use analytic derivatives and fourth-order Runge–Kutta with parameter step 0.012 to a maximum parameter of approximately 32. The exit is linearly interpolated. The maximum dispersion residual is the largest |2H| sampled across all 17 trajectories. It tests numerical consistency, not material realizability. At β = ±0.5, w = 0.2, η = 1 with parallel incidence, the b = 0.64 ray leaves at approximately −17.46° and +80.38° respectively. At β = 0 the medium becomes vacuum. The speed control stays in the subluminal range |β| ≤ 0.75. See also [Smolyaninov’s discussion of material limitations](https://arxiv.org/abs/1009.5663).

### Transformation media and graded-index optics

**Bend vs concentrate** uses a finite radial map in three spatial dimensions, following the [transformation-optics method of Schurig, Pendry and Smith](https://arxiv.org/abs/physics/0607205). A virtual sphere of radius d maps to a physical core of radius a inside outer radius R = 1.35. The large radius is a fraction of R and the small radius is a fraction of the large one. The cloak expands the core (a > d) and the concentrator compresses it (a < d). A ratio of 1 restores vacuum. For virtual radius ρ the physical radius is

```text
r = aρ/d                          for ρ ≤ d
r = a + (R − a)(ρ − d)/(R − d)    for d < ρ < R
r = ρ                             outside
```

The principal stretches are λᵣ = dr/dρ and λₜ = r/ρ. Relative ε and μ share radial component λᵣ/λₜ² and tangential components 1/λᵣ. The profile uses the outer-side limit at an interface. Transforming straight virtual paths gives the rays for the entire transformed medium, including the core. This regularized cloak avoids singular parameters. Rays can pass through the core, and inserting an arbitrary object there invalidates the prediction.

**Luneburg focus** compares vacuum with an isotropic sphere having n² = 2 − (r/R)² inside and n = 1 outside. The exact interior solution is x(t) = x(entry) cos t + R u sin t for the position vector and incident unit direction u. At t = π/2 parallel rays entering the aperture meet on the far surface. Here t is an auxiliary parameter. See [fabricated gradient-index lenses](https://www.nature.com/articles/s41377-020-00431-3).

### Electromagnetic metamaterials

**Negative refraction** uses a point source and two infinite plane-parallel slabs centered on x = 0. The internal energy-ray direction obeys sin θ₂ = sin θ₁/n for signed index n, taking the forward-going branch. The second interface restores the incident direction. For n = −1 and thickness 2.5, the external image is at x = 1.8. Try the parallel beam for a normal-incidence control. [Shelby, Smith and Schultz](https://pubmed.ncbi.nlm.nih.gov/11292865/) demonstrated negative refraction in a microwave metamaterial. The ideal slab represents a single-frequency geometric limit. It predicts neither subwavelength resolution nor the losses, bandwidth or impedance of a fabricated sample.

All comparisons assume geometric optics and omit diffraction, polarization-dependent reflection, absorption and material dispersion. The optical equivalence describes light trajectories and gives no gravitational source, propulsion or faster-than-light communication. For a tabletop electrical comparison see [Analog lab](#analog-lab).

Run `node optics-test.cjs` for map continuity, tensor limits, focus, signed refraction, warp gradients, residuals and step refinement. With Playwright installed, run `node optics-browser-test.cjs` for independent panels, synchronized rotation, playback, probing, export, workspace switching and mobile layout. Set `EDGE` to a Chromium executable if needed.

## Analog lab

Open **Analog lab** in the main simulator or load `dist/index.html#analog`. Select either model independently, or use the paired presets. Choose **3D view**, then drag either canvas or focus it and press the arrow keys. **Reset angle** restores both cameras. Play loops in six seconds. Drag the slider to pause and inspect a frame. Each replay represents 0.5 s of water motion or one drive cycle for a bottle or circuit. Equal replay fractions can represent different physical times.

These are **classical wave analogs**. The water experiment mimics the tipping of characteristic directions near a horizon. The bottle demonstrates a local resonator of the kind used in acoustic metamaterials. The electrical ladder models a one-dimensional metamaterial transmission line. None produces gravitational curvature, a warp bubble, negative mass or faster-than-light signaling. The predictions below are calculated examples. No hardware measurements are bundled.

### First experiment with off-the-shelf equipment

Choose **Bottle pitch**. Use a rigid narrow-neck bottle, graduated measuring cup, ruler and a phone running [phyphox Audio Spectrum](https://phyphox.org/wiki/index.php/Experiment%3A_Audio_Spectrum). Measure the air volume below the neck, the inner neck diameter and the straight neck length. Enter your own dimensions in each panel. Blow gently across the opening, then read the lowest strong resonance. Repeat at least three times. Add a measured volume of water, leave the neck clear and repeat.

With a 20 mm bore, 40 mm neck and total end correction of 1.5 radii, reducing the air volume from 500 to 250 mL raises the predicted pitch from 184.5 to 260.9 Hz. For neck radius r, area S = πr², air volume V and effective length ℓ = neck length + correction × r, the model uses f₀ = 343√(S/(Vℓ))/(2π) in SI units. The neck velocity amplitude relative to resonance is 1/√(1 + Q²(f/f₀ − f₀/f)²). Q controls damping. The 2D curve uses a logarithmic frequency axis, gold for the drive and a violet bar for instantaneous normalized velocity. The 3D plug motion is exaggerated. The lumped model assumes a wavelength much larger than the cavity. Neck geometry, wall compliance, temperature, microphone response and blowing technique can shift the observed peak. See [UNSW on Helmholtz resonance](https://phys.unsw.edu.au/jw/Helmholtz.html).

### Water waves and analog gravity

**Tray depth** uses a flat 1 m trough, ruler, paddle and slow-motion phone video. Use still water at 10 and 20 mm depths. Generate a small, broad pulse with the paddle across the width, film beside a scale and track a crest near the midpoint before wall reflections return. Divide signed displacement by elapsed time. Use the left-going wave in still water, giving predicted speeds of −0.313 and −0.443 m/s. Use wavelengths much greater than the water depth. Repeat at several amplitudes to check the small-wave approximation.

**Wave blocking** adds a recirculating teaching flume. Measure discharge with a graduated jug and timer, measure the inside width and sample depths along the channel. Keep powered electronics dry. The depth-transition preset assumes a linear depth between the inlet and outlet. It does not solve for a bed profile or predict how a particular pump, gate or hydraulic jump will set the depth. Use measured profiles to assess that approximation.

For discharge Q in m³/s, width b and depth h, the prescribed speed U = Q/(bh), long-wave speed c = √(gh), and Froude number Fr = U/c. The gold and teal trajectories solve dx/dt = U − c and U + c respectively with 200 midpoint steps over 0.5 s. The 2D plot shows distance horizontally and time upward. The two lanes in 3D separate the two branches visually. Gold can move to the right in the lab when Fr > 1. Violet marks an isolated crossing of the critical depth ((Q/b)²/g)^(1/3). The default 24 L/min, 100 mm wide, 24 to 8 mm profile gives x ≈ 0.764 m. Test the signed speed of the gold branch near x = 0.5 m. This kinematic analogy neglects dispersion, dissipation, transverse modes and surface tension. See [free surface flows in analog gravity](https://arxiv.org/abs/2408.15629) and the [analogue gravity review](https://link.springer.com/article/10.12942/lrr-2011-3).

### Electrical metamaterial experiment

For **Backward phase**, use a breadboard, eight 220 µH inductors, eight 10 nF capacitors, a 150 Ω resistor, a sine generator and a two-channel oscilloscope with high-impedance probes. Rebuild one line at a time or double the passive parts for two simultaneous circuits. Measure the component values if possible. Use frequencies below component self-resonances. With the source disconnected, repeat the chosen cell eight times.

```text
Ordinary line                 Left-handed line
in ── L ──●── next            in ── C ──●── next
          C                             L
          │                             │
common ───┴──────             common ───┴──────
```

Put the 150 Ω load from the final output node to common, in parallel with the last shunt. Use the same common return for generator and both probe grounds. Begin with a small sine signal around 0.2 V peak-to-peak at 107.5 kHz, zero DC offset. Measure the actual input node and output simultaneously. Divide the output peak-to-peak voltage by the input peak-to-peak voltage. Compare neighboring nodes for phase progression. Try **Stop band** and reduce the left-handed drive to 40 kHz. An output below the noise floor should be recorded separately as an upper limit. Winding resistance, component tolerances, parasitic capacitance and probe loading matter.

With exp(iωt), each cell has series impedance iX then shunt admittance iB. For the ordinary line (X,B) = (ωL,ωC). For the left-handed line (X,B) = (−1/(ωC),−1/(ωL)). The infinite periodic dispersion is cos k = 1 − XB/2. For energy toward the load, k is positive for the ordinary line and negative for the left-handed line in their pass bands. The ordinary upper edge is 1/(π√(LC)) and the left-handed lower edge is 1/(4π√(LC)). The finite lossless calculation starts at the resistive load and works back through each shunt and series element, then divides all phasors by the input voltage. Reflections affect the loaded phase and amplitude. Teal traces show instantaneous voltage and violet traces show the envelope normalized to each panel’s largest amplitude. The 3D vertical axis represents voltage. See [left-handed transmission lines and filters](https://www.ursi.org/proceedings/procGA02/papers/p2093.pdf).

### Keeping a bench record

Expand **Equipment & procedure** under either panel. Enter each measured result in the indicated unit and select **Record**. **Undo** removes the last reading for that panel and parameter set. Each set retains its own mean, sample standard deviation (two or more trials) and signed residual, mean minus prediction. The standard deviation describes repeatability and omits systematic uncertainty. Returning to identical settings restores the readings. **Reset comparison** keeps them. **Export JSON** saves current inputs, calculated paths, spectrum or complex node voltages, camera, replay fraction and all recorded settings. Data stays in memory until you reload or close the tab.

Run `node analog-test.cjs` for trajectory, resonance, pass-band, power and statistics checks. With Playwright available, `node analog-browser-test.cjs` checks linked views, presets, trial isolation, export, navigation and mobile layout. Set `EDGE` to an installed Chromium-based executable if needed.

## Quantum vacuum

Open **Quantum vacuum** or load `dist/index.html#quantum`. Choose any of seven models independently in A and B. The five example buttons reset both panels. **3D view** links camera angles. Drag either canvas or focus it and press the arrow keys. **Reset angle** preserves model parameters. **Export JSON** saves the inputs, orientation, SI results and any pulse grids. Each drawing has its own scale. Use the displayed numbers to compare magnitudes.

### Casimir effects

**Halve the gap** compares 100 nm with 50 nm. In the zero-temperature, infinite, perfectly conducting plate approximation, the electromagnetic energy density relative to empty Minkowski space is ρ = −π²ℏc/(720d⁴). The gap energy is ρAd for area A and gap d. The normal pressure is 3ρ, the tangential pressure is −ρ and the normal force is 3ρA. Halving d multiplies pressure magnitude by 16 and gap energy magnitude by 8. Changing A scales force and energy only. **Reverse the force** replaces one conductor with an ideal magnetic boundary in B, multiplying the density and stresses by −7/8. **Minkowski vacuum** sets the reference density to zero.

Arrows show attraction or repulsion. The plates are schematic, with logarithmic gap spacing and fixed drawn area. The idealization omits finite conductivity, edges, temperature, supports and the mass of the apparatus. A negative gap contribution does not establish negative total mass. See [Brown and Maclay](https://journals.aps.org/pr/abstract/10.1103/PhysRev.184.1272) and [mixed electromagnetic boundaries](https://arxiv.org/abs/1808.02205).

### Quantum energy inequalities

**Pulse limits** compares a single negative pulse with a compensated history. For u = t/τ the proposed density is

```text
ρ(t) = D [−exp(−u²) + (r/2)(exp(−(u−δ)²) + exp(−(u+δ)²))]
```

D sets the depth scale in J/m³. τ is the width in femtoseconds, δ the delay in widths, and r the combined positive area divided by the magnitude of the negative area. A single pulse has r = 0. At the default D = 0.01, τ = 1 fs and r = 1.5, change B’s delay from 1 to 2. The total time integral Dτ√π(r−1) stays positive and unchanged. The largest scanned ratio rises from about 0.036 to 1.26, excluding the second history under the assumptions below.

For an inertial observer of a free, minimally coupled massless scalar field in four-dimensional Minkowski spacetime without boundaries, [Fewster and Eveson, Eq. 5.5](https://arxiv.org/abs/gr-qc/9805024) give the bound used here. With seconds as the time unit,

```text
g²(t) = exp(−((t−t₀)/s)²)/(√π s)
∫ g²ρ dt ≥ −ℏ/(16π²c³) ∫ (g″)² dt = −3ℏ/(64π²c³s⁴)
```

The simulator convolves the Gaussians analytically. The ratio divides the negative part of the weighted mean by the magnitude of the bound. The 2D chart shows ρ/D in purple and the sampling weight rescaled to unit peak in teal. Click the map or move the center and window sliders. Orange indicates a ratio above 1, teal a negative mean within the bound, and navy a nonnegative mean. The 3D surface plots clipped log₁₀ ratio against center and log width, with the gold frame at ratio 1. The white marker shows the selected window. The scan samples 81 centers from −4τ through 4τ and 61 logarithmic widths from 0.1τ through 100τ. The exported grid retains the unclipped ratios.

One violation rules out the proposed history under this test. Passing a finite scan cannot prove a quantum state exists. The test does not apply directly to the electromagnetic boundary problem or the curved warp geometries. See [Fewster’s overview](https://arxiv.org/abs/math-ph/0501073).

### Negative-energy requirements

**Plates vs bubble** compares the 100 nm gap (−4.334 J/m³) with a 100 m Alcubierre radius, w/R = 0.2 and speed 0.1c (sampled minimum about −7.52 × 10³⁶ J/m³). **Warp walls** compares Alcubierre and Natário shifts. The 2D meridional slice marks R with a circle. The 3D shell samples the radius of the most negative density found. Brightness uses a square-root scale normalized independently in each panel.

The tunnel evaluates Eulerian density at unit radius and converts to J/m³ by multiplying by c⁴/(GR²) with R in metres. The signed integral uses flat spatial volume out to R + 8w, 320 radial midpoints and four Gauss–Legendre nodes on the reflected half interval of cos θ. The minimum search uses 13 angular samples on that interval. The slice integral is observer and slicing dependent. The formal equal-density gap extrapolates the ideal plate equation far beyond material validity. Even an exact match would leave momentum flow, all other stresses, stability and the dynamics of the source unresolved. See [Pfenning and Ford](https://arxiv.org/abs/gr-qc/9702026) for a different analysis using short sampling times in a warp geometry.

Run `node quantum-test.cjs` for scaling, quadrature, pulse timing and normalization checks. With Playwright installed, run `node quantum-browser-test.cjs` for the comparison controls, orbit, export, mobile layout and workspace navigation. Set `EDGE` to an installed Chromium-based browser executable if needed.

## Gravitational waves

Open **Gravitational waves** in the simulator or go to **dist/index.html#waves**. Each panel can show formation, collapse, the complete bubble cycle, a continuous plus, cross or circular wave, a smooth memory step or a zero signal. The panels share time, detector angle, displacement gain and camera orientation. Play advances the slowed clock in a loop. Scrub either chart or the common slider to pause at the same time on both sides.

**These are synthetic signals.** [Clough, Dietrich and Khan](https://arxiv.org/abs/2406.02466) evolved a particular unstable warp configuration with matter assumptions and extracted outgoing curvature. Their burst timescale and possible lower-frequency tail motivate the collapse illustration. No numerical-relativity waveform data were imported. This tool does not evolve matter, extract radiation from the simulated wall, infer distance, or estimate detectability. The formation pulse, tail weight, damping, polarization and amplitudes are modeling choices. A formation signature is particularly uncertain. A memory step is a separate example, without any claim that these bubbles produce permanent displacement.

### Experiments

- **Formation vs collapse** starts with R = 1 km in both panels. Compare the initial bipolar formation pulse with the damped collapse burst. Use **Show bubble wall** for a centered 2D density slice or rotatable 3D surface at r = R. Both signals must use bubble profiles. The wall builds or fades at fixed radius. A reference outline remains when the field is zero.
- **Plus vs cross** starts with detector arms at 0°. The cross response vanishes. Rotate to 45° to exchange the two responses. The bright ring represents local freely falling test masses. The arms represent an ideal short-arm detector at normal incidence. See [polarization geometry](https://dcc.ligo.org/public/0112/G1400227/001/DPG_Poster.pdf).
- **Bubble size** compares collapse at R = 1 and 2 km. The reference frequencies are 299.792458 and 149.896229 kHz. These are carrier scales, not guarantees about the largest Fourier bin. Vary tail weight to compare the slower component.
- **Full cycle vs memory** contrasts a transient with a persistent offset. Use **3D wave train** to see the response sampled down the propagation axis. Drag either plot or focus it and use arrow keys to rotate both views. The retarded phase travels toward +z. Rotation changes only the camera.

### Signals and units

Use u = (ct − z)/R and c = 299792.458 km/s. For nonbubble controls R denotes c times a chosen time scale. Time zero at the detector removes a common propagation delay. Define S(x) = 10x³ − 15x⁴ + 6x⁵ on [0,1], extended by 0 and 1. The dimensionless formation envelope is S(u/2), collapse is 1 − S(u/2) and the complete cycle is S(u/2)[1 − S((u − 4)/2)].

The plus-polarized formation strain shape is the normalized second derivative of the ramp, 6√3 x(1 − x)(1 − 2x) for x = u/2 in [0,1] and zero elsewhere. The collapse shape for u > 0 is

    S(u/0.35) [ exp(−u/2.5) sin(2πu) + tail S((u−1)/2) exp(−u/6) sin(πu/2) ].

The cycle adds formation and collapse delayed by four light-crossing times. Each shape is multiplied by the selected strain scale in units of 10⁻²¹. The circular control uses quadrature cosine and sine waves. The long-wavelength differential response is h₊ cos(2ψ) + h× sin(2ψ). For transverse position (x,y), first-order displacements are (h₊x + h×y, h×x − h₊y)/2. Display gain exaggerates displacements only. Each 3D ring illustrates the local transverse response at its own retarded time. The train is not a material surface.

### Independent source calculation

The [Alcubierre](https://arxiv.org/abs/gr-qc/0009013) axial shift uses the Metric Lab lifecycle in units of R with wall width R/2. At each time the tensor engine evaluates the metric at the transverse wall midpoint in coordinates following the center. It computes the Ricci scalar and Eulerian density G(n,n)/(8π) for the unit slice normal, scaled by 1/R². The wall rendering uses the analytic flat-slice constraint ρ = −(v F f′)²(y²+z²)/(32πr²), where F is the envelope and f the clamped radial profile. Magenta brightness uses log(1 + 10⁶|ρ|) with ρ in km⁻². Speed affects these local diagnostics, independent of the assumed strain. In particular, a zero-speed metric can still be compared with a nonzero synthetic detector template. Coordinate time on the wall and retarded time on the waveform are aligned for illustration.

**Export JSON** records both configurations, camera, detector angle, 1,024 samples per panel on [−2,24) km/c, and 513 one-sided amplitude bins. Samples include microseconds, strain coefficients in units of 10⁻²¹, bubble fraction and applicable wall quantities. The spectrum uses a periodic Hann window and coherent-gain normalization with single weighting at DC and Nyquist. Short transients near the record edges are attenuated. The display uses 20 log₁₀ of the amplitude relative to 10⁻²¹, clipped at −80 dB and shown through 1 MHz. This is not a noise spectral density.

Run **node wave-test.cjs** for timing, polarization, inverse-radius scaling, propagation, spectral normalization and wall density checks. **node wave-browser-test.cjs** exercises comparison, playback, linked rotation, source views, export, responsive layout and switching between workspaces.

## Wormholes

Open **Wormholes** in the simulator or visit **dist/index.html#wormholes**. The two panels share signed impact parameter b = L/E, with independent geometry and throat controls. Each 2D panel shows two ends of one geometry. Starting on the right edge of the near end, the gold ray either returns there or reaches the opposite end. The inner circles match at equal azimuth. Switch to **3D throat** and drag either plot or use arrow keys to orbit both transparent surfaces. **Export JSON** saves the geometry parameters, critical intervals, selected and neighboring trajectories, camera, endpoint classes and residuals. The path columns are signed radial coordinate x, dx/dλ, unwrapped azimuth in radians and coordinate time. Samples are decimated for plotting.

### Three reproducible comparisons

- **Rotation test** sets a = 1 and b = 1.15. Ellis returns the photon, while Teo at J/a² = −0.18 transmits it. Set b = −1.15 to make Teo return it too. Reverse J as well to recover transmission. The two-sided crossing interval is (−1, 1) for Ellis and approximately (−0.7353, 1.5588) for this rotating example. The positive boundary comes from a photon orbit outside the throat.
- **Throat shapes** compares the ordinary and quartic Ellis profiles at b = 0.97. Both have the same crossing threshold. Their different radial profiles change angular sweep and travel time. Approach b = 1 from either side to explore near-critical trajectories.
- **Clock delay** sends a radial photon through Ellis and Simpson–Visser at M/a = 0.3. With a = 1 the respective coordinate intervals are about 15.8745 and 21.0960 between R = 8 on opposite sides. Locally nonrotating throat clocks run at 1 and √0.4 per unit coordinate time. These are comparisons of prescribed spacetimes, not a time advantage over a known external route.

### Geometry and numerical method

For the equatorial line element ds² = −A dt² + B dx² + R²(dφ − ω dt)², set G = c = E = 1. Both endpoints are at areal radius 8, and x changes sign at the throat. Unless specified, A = B = 1 and ω = 0.

| Model and source | Coefficients |
|---|---|
| [Ellis–Bronnikov](https://arxiv.org/abs/1204.3710) | R² = a² + x² |
| [Generalized Ellis–Bronnikov](https://arxiv.org/abs/1910.08746) | R⁴ = a⁴ + x⁴ |
| [Rotating Teo](https://arxiv.org/abs/gr-qc/9803098) | R² = a² + x², B = 1 + a/R, ω = 2J/R³. The signed chart regularizes the equatorial radial coefficient dR²/(1 − a/R). See also [finite-distance lensing](https://arxiv.org/abs/1806.05360). |
| [Simpson–Visser](https://arxiv.org/abs/1812.07114) | R² = a² + x², A = 1 − 2M/R, B = 1/A. Only the traversable branch a > 2M is used. |

For affine parameter λ define V = [(1 − ωb)²/A − b²/R²]/B. Integrate x″ = (dV/dx)/2, t′ = (1 − ωb)/A and φ′ = b/R² + ωt′ starting with x′ = −√V. The maximum residual is |x′² − V| sampled during integration. RK4 uses step 0.012 and an affine budget of 60. The last step is interpolated at the endpoint. Reported Δφ is a finite signed sweep, not an asymptotic deflection. The embedding integrates dz/dx = √(B − (dR/dx)²) on a constant-time equatorial slice. Its height is not physical distance along a third travel direction.

An independent threshold check maximizes √A/R + sign(b)ω over R ≥ a. In these four cases the maximum occurs at the largest of a, 3M and √max(0, −6 sign(b)J), using zero for absent parameters. The reciprocal gives the magnitude of the critical impact for that sign. At the boundary numerical drift could produce a false exit. The solver flags critical orbits separately and withholds any conflicting classification. A residual above 10⁻⁵ or exhausted budget can leave a ray unresolved. No claim of stability, realizable stress-energy or three-dimensional off-equatorial propagation is implied.

Run **node wormhole-test.cjs** for finite-distance Ellis quadrature, radial travel, spin reflection, critical orbits and half-step convergence. **node wormhole-browser-test.cjs** checks both panels, camera controls, export and mobile layout with Playwright and Chromium or EDGE.

## Black holes

Choose **Black holes** in the main workspace or open **dist/index.html#black-holes**. Each panel can show Schwarzschild, Kerr, Reissner–Nordström or Kerr–Newman. Spin and charge are dimensionless. The controls cap the other parameter when necessary to keep a² + Q² < 1. Charged geometries are theoretical comparison cases. The weak-field observatory presets remain separate.

Start with the default α = −4, β = 0. A nonrotating hole captures the ray while the a = 0.9 Kerr ray escapes. Reverse the spin or move the common marker by clicking either 2D shadow. The teal boundary marks the capture threshold for a distant equatorial camera. It is not the event horizon or a synthetic telescope image. Choose **3D photon paths** and drag either panel or use the arrow keys. This rotates both plots, keeping the observer inclination fixed. The orange path follows the marker. Teal and violet paths sample nearby escaping and captured trajectories. The dashed stationary limit encloses the horizon outside the poles when a is nonzero.

### Geodesic calculation

Following the separated potentials in [Wang, Lee and Lin](https://arxiv.org/abs/2208.11906) and the screen conventions of [Kerr lensing](https://arxiv.org/abs/1910.12873), set G = c = M = E = 1. The length unit is GM/c². Write b = −α, η = β², K = (b − a)² + η, A = a² − b² − η and C = Q² K + a²η. For reciprocal radius u = 1/r and μ = cos θ, the squared Mino-time derivatives are

- (u′)² = 1 + A u² + 2K u³ − C u⁴
- (μ′)² = η + A μ² − a² μ⁴
- φ′ = b/(1 − μ²) + a[2u − (Q² + ab)u²]/[1 − 2u + (a² + Q²)u²].

The first exterior radial minimum determines whether an incoming photon turns around. Bisection along 256 screen directions locates the critical curve. The Schwarzschild shadow radius is √27, versus a horizon radius of 2. The outer horizon radius is r₊ = 1 + √(1 − a² − Q²), with angular velocity Ωₕ = a/(r₊² + a²). The stationary limit radius is 1 + √(1 − Q² − a²μ²).

The trajectory solver integrates the differentiated radial and polar equations with RK4, starting at infinity with u′ = 1 and μ′ = β. Mino-time steps are at most 0.002 and reduced for rapid azimuth changes. The plot shows r ≤ 14 in spherical display coordinates [r sin θ cos φ, r cos θ, r sin θ sin φ]. Integration stops at r₊ + 0.025, outward exit, an axis singularity, a potential residual above 10⁻⁴ or 16,000 steps. A trajectory near the critical curve may truncate before its analytic outcome. The residual is a numerical diagnostic, not a bound on position error. The coordinate drawing omits radiative transfer, accretion, plasma, disk illumination and horizon crossing.

**Export JSON** saves parameters, critical curves, selected and surrounding paths, stop reasons, camera and residuals. Run **node strong-field-test.cjs** for analytic radii, spin reflection and 120 ray classifications, and **node strong-browser-test.cjs** with Playwright for interaction checks.

## Virtual observatory

Select **Virtual observatory** above the main controls or open **dist/index.html#observatory**. The observatory and wind tunnel retain separate settings on the same page. Switch back with **Wind tunnel**. The observatory starts with a white dwarf analogue and a solar twin at the same distance. This is a controlled comparison, not a reconstruction of a particular observation.

- Choose lenses A and B independently. Under **Mass, radius & distance**, edit the mass in solar units, opaque radius in km and lens distance in AU. Editing creates a custom spherical lens. Place the shared source beyond both lenses. A dark foreground disk can hide one or both images.
- **2D sky** maps every observer pixel back to a deterministic synthetic star pattern and extended gold source. Both cameras use the same angular scale. **Source offset** and **Source radius** are fractions of the sky height with angular readouts. Changing the sky height rescales the pattern and the target. **Fit lenses** reframes both panels together. A single framing may not resolve widely different Einstein radii.
- **Einstein rings** centers the source. Move the offset through zero to see arcs split and merge. **Stellar microlensing** pairs a clear sky with a white dwarf. **Sun & Jupiter** places a solar mass at 5.5 pc and a Jupiter mass at 20,000 AU. **Planetary occultation** puts an Earth mass at 1 AU and a Jupiter mass at 5.2 AU. These are illustrative distances.
- In **3D light paths**, drag either panel or use arrow keys with a plot focused. The two cameras share orientation. **Reset angle** restores the initial view. The astronomical diagram plots angular source and image coordinates at equally spaced planes. Teal and violet denote positive and negative parity. The diagram exaggerates transverse angles and is not a physical length scale. It samples the center and 32 rim points, omitting blocked rays and clipping very distant image points. The 2D star background is not repeated in the path diagram.
- **Export JSON** saves the current measurement and model inputs, camera, derived lens quantities, and sampled bundles. The point limit at perfect alignment is represented by the string Infinity. This is a separate result export from the wind tunnel experiment importer.

### Astronomical assumptions and checks

For angular source separation β and Einstein angle E, E² = (4GM/c²)(1/Dₗ − 1/Dₛ). The point-lens mapping is β⃗ = θ⃗(1 − E²/|θ⃗|²). The two signed image positions satisfy θ² − βθ − E² = 0. For u = |β|/E, A = (u²+2)/(u√(u²+4)). Absolute point magnifications are (A+1)/2 and (A−1)/2. The centroid is their flux-weighted position minus β, retaining unblocked images only. The differential arrival time in seconds is (4GM/c³)[u√(u²+4)/2 + 2 asinh(u/2)]. These diagnostics use the target center. The display uses a finite disk with illustrative glow and is not photometrically calibrated. Point magnification can diverge while the disk image stays finite.

The mass models assume a static, spherical, weak-field thin lens in Euclidean space. Angular positions are in milliarcseconds (mas). The calculation uses c = 299792458 m/s, solar GM = 1.3271244 × 10²⁰ m³/s² and AU = 149597870700 m. Physical limb bending is 4GM/(Rc²), distinct from apparent image displacement. Amber hatching excludes impact parameters below 100 GM/c² outside opaque disks. This conservative cutoff is a numerical modeling choice and does not predict a black-hole shadow. The black-hole presets model distant, weak deflection only. There is no accretion flow, instrument response, lens light, quadrupole, spin, cosmological correction or wave diffraction.

[Microlensing theory](https://arxiv.org/abs/1207.3720) provides the analytic reference. [Gaia observations near Jupiter](https://arxiv.org/abs/2206.09886) and [Hubble observations of Stein 2051 B](https://science.nasa.gov/asset/hubble/white-dwarf-star-stein-2051-b/) are observational context. No telescope data are loaded or fitted. For the solar focal region see [wave-optical treatment](https://arxiv.org/abs/1703.05783).

### Warp optics

Choose **Warp optics** for a 40° field with Alcubierre and Natário, then replace one side with **Unlensed sky** or set its speed to zero. An astronomical mass lens requires a narrow field (at most 10,000,000 mas). Comparisons with a warp model use identical angular backgrounds but different physical distances, frames and propagation laws. Camera angles are local to an Eulerian observer at x = −6.2 ℓ. A static coordinate screen sits at x = +6.2 ℓ. This screen is a mathematical boundary condition. In particular, a fixed-coordinate emitter there need not be timelike at superluminal speeds. The source distance in pc does not apply to the warp screen.

For 193 radial directions the tunnel Hamiltonian is integrated backward in coordinate time with initial spatial momentum (−cos θ, −sin θ). The returned angle is atan2(y at screen, 12.4 ℓ). Interpolation uses axial symmetry. Amber flags unresolved trajectories or jumps over 0.12 radians between samples. Rays stop at 1200 steps, domain escape or absolute Hamiltonian drift above 0.001. Fine caustics can be missed. Axial travel time is a coordinate interval, not a distant observer's measured delay. The 3D fan uses selected geodesics rotated about the symmetry axis and the radius-R wireframe. Unlike astronomical diagrams these are spatial coordinates in ℓ. Exported warp scan angles are radians. The model does not calculate frequency transport, intensity redshift or physical telescope exposure.

Run **node lensing-test.cjs** for limb angles, solar focal scale, image positions, delay, visibility, inverse mapping, and warp-ray symmetry. Run **node observatory-test.cjs** with Playwright and Chromium or EDGE for browser interaction tests.

## Metric Lab

Open **Metric Lab** in the top navigation. Select a geometry, field and particle type. Choose **Calculate slice**. Click a point or use the x and y boxes to inspect the metric, curvature and local observer diagnostics. All ten presets are also available in both main wind tunnel selectors. The standalone editor retains its own draft and controls. The latter shows a 2D projection of 4D geodesics. The angular coordinates in some presets are dimensionless. Screen distances are coordinate differences.

Try the wormhole at x = y = 0. Its unit stationary clock coexists with negative radial null contraction. Then select the corridor and change t from −1 to 6. A negative g₁₁ in the interior changes which observers can be defined on constant-time slices. For the dynamic preset compare t = −3, 0 and 3 with paths off, then trace photons from t = −3. The paths encounter later geometry during their flight.

### Presets and scope

All components can be inspected and edited. Families and citations indicate the motivation for each chart. Parameter values are dimensionless examples in geometric units, not fitted physical sources.

| Geometry | What is calculated |
|---|---|
| [Lentz](https://arxiv.org/abs/2006.07125) | A gradient shift from an analytic Gaussian potential. This exercises the potential ansatz without solving the hyperbolic source equation or reproducing the soliton lattice. See the [energy-condition critique](https://arxiv.org/abs/2511.18251). |
| [Krasnikov tube](https://arxiv.org/abs/gr-qc/9702049) | Cylindrical corridor in Cartesian coordinates with a smooth finite front. The teaching switch changes k from 1 to −v. v = 1 at full activation is degenerate. |
| [Fuchs shell](https://arxiv.org/abs/2405.02709) | Prescribed mass, lapse and axial cross term. A simplified moving-shell ansatz without the published matter reconstruction or its claimed energy properties. |
| [Dynamic axial bubble](https://arxiv.org/abs/gr-qc/0009013) | Prescribed pulse translating at v. The center of the profile need not be a material trajectory. |
| [Kinnersley exterior](https://arxiv.org/abs/2606.22531) | Equation 2.1 with constant acceleration H and exponential mass loss. Use C > 0 and H ≥ 0 for the illustrative burn. No shell junction or interior. |
| [De Sitter](https://arxiv.org/abs/2502.13153) | Illustrative interpolation with expansion rate H. Outside the wall the expected scalar curvature is 12H². No claim about the published energy bounds. |
| [Black hole](https://arxiv.org/abs/2311.06757) | Local flow interpolation. Use C > 0. Outside the bubble the expected Kretschmann scalar is 48C²/d⁶ at coordinate distance d from the mass. Avoid d = 0. |
| [Morris–Thorne](https://doi.org/10.1119/1.15620) | Proper radial coordinate x and areal radius √(x²+R²). This is a two-ended shortcut geometry, with no formation dynamics. |
| [Conformal gravity](https://arxiv.org/abs/1208.3706) | Gaussian axial geometry with an experimental Bach tensor probe at two step sizes. No separate matter coupling or change to photon equations. |
| Minkowski | Cartesian vacuum reference and blank starting point for arbitrary metrics. |

### Tensor conventions and accuracy

Edit the upper triangle in order 00, 01, 02, 03, 11, 12, 13, 22, 23, 33. Cross terms appear twice in the line element. Use the radial parser syntax below plus t, x, y, z and H. Here r is always the Euclidean norm of the last three coordinate labels. Use x directly for the radial coordinate in the rocket and throat charts. Edits invalidate the last result. Restore preset or switch charts to discard edits. Save result JSON before leaving to retain the expressions, chart bounds, parameters, field samples, paths and most recent valid probe. The file is a research export and is separate from the wind tunnel experiment importer.

- The solver checks for one negative direction by symmetric elimination. The fixed-coordinate clock reads √(−g₀₀) where timelike. Eulerian density uses G(n,n)/(8π) for the unit normal n where constant-t slices are spacelike. The GR diagnostics include any background cosmological contribution on the matter side. Amber cells indicate missing or invalid values. Check a point directly for the relevant chart.
- The raster has 80 × 46 cell centers, top row first, x increasing fastest. The field is sampled at z = 0 only. Every trajectory starts at the displayed time at the left edge with local direction given by projecting +x into a stationary observer’s rest space. The massive launch speed is 0.6. Null tangents have unit initial observer frequency. RK4 uses affine steps of 0.04 for at most 420 samples. Paths store [t,x,y,z,dt/dλ,dx/dλ,dy/dλ,dz/dλ]. They stop at plot exit, an invalid chart, or absolute norm drift above 0.001. Null paths can have decreasing coordinate time. No causal ordering is inferred from a projection.
- Christoffel symbols use centered differences with h = 0.0005 for geodesics. Curvature uses h = 0.001 for both derivative levels with Rᵃ_bcd = ∂c Γᵃ_db − ∂d Γᵃ_cb + Γᵃ_ce Γᵉ_db − Γᵃ_de Γᵉ_cb. Compare the probe scalar at half step. The quadratic contractions use the inverse metric on every index. The Bach convention is B_ab = ∇ᶜ(∇_c P_ab − ∇_a P_cb) + Pᶜᵈ W_acbd, with Schouten P = (Ric − Rg/6)/2. Fourth derivatives are particularly sensitive to roundoff and require smooth inputs.
- In the stationary orthonormal frame the probe samples 26 normalized nonzero grid directions from {−1,0,1}³ and the same timelike boosts at speed 0.6 plus rest. Minima near zero require convergence checks. Finite sampling cannot certify an energy condition. The tidal matrices give the instantaneous geodesic deviation operator for initially stationary free fall and the transverse optical screen along local +x. They do not integrate beam expansion or shear.
- Use smooth, well-conditioned charts on a neighborhood of each sample. No adaptive error control, matter evolution, event-horizon finder or proof of physical realizability is supplied. Near singularities or transitions, reduce numerical steps in the source and compare before interpreting results. A fixed chart boundary may truncate a trajectory.

Run **node tensor-test.cjs** for analytic checks. The optional **node metric-browser-test.cjs** requires Playwright with Chromium or an EDGE environment variable pointing to the browser executable.

## Models and assumptions

- Minkowski control, Alcubierre bubble, divergence-free Natário bubble, Van Den Broeck conformal pocket, and an ultrastatic matter shell.
- Meridional heatmaps of Eulerian density, volume expansion, and bubble flow. The Alcubierre and Natário presets, static shell, and vacuum also have local NEC maps.
- Test photons evolved in the symmetry plane with a stationary null Hamiltonian and fourth-order Runge–Kutta. The interface reports normalized drift in the conserved Hamiltonian. A finite integration window can truncate plotted paths.
- In-app equations and a research library covering proposals beyond the implemented models, including the Fuchs constant-velocity shell and open-source Warp Factory and Warpax. The browser engine implements the displayed equations directly.

| Main-tunnel model | Interpretation |
| --- | --- |
| Minkowski control | Flat spacetime with straight null paths, zero stress–energy, and unit clock rate. |
| Alcubierre bubble | Axial shift with a smooth radial wall. The wall shows contraction and expansion and negative Eulerian energy density away from the axis. |
| Natário bubble | Divergence-free shift with zero expansion. The wall still has shear and negative Eulerian energy density. |
| Van Den Broeck pocket | A conformally enlarged interior with a moderate scale factor of four and a softened transition for visual inspection. |
| Ultrastatic comparison shell | An ultrastatic, curved-space comparison with positive wall density and radial tension. The Fuchs moving-shell proposal is covered in the research references. |

The main engine evaluates prescribed metrics and evolves test photons. The time-evolved collisionless matter runs appear separately in **Shell experiments**. The models are mathematical experiments. A propulsion system would require a realizable source, dynamical stability, and a demonstrated way to create and steer the geometry.

## Controls and readouts

| Control | What it changes |
| --- | --- |
| **Spacetime model** | Select a built-in metric or the last applied **Custom equation**. |
| **Bubble speed** | Sets the prescribed coordinate speed of a translating bubble, from 0 to 2 in units of light speed. |
| **Bubble radius** | Sets the coordinate reference radius, including the dashed circle in 2D and mesh in 3D. |
| **Wall scale** | Sets the profile transition scale. Its exact meaning depends on the metric or custom formula. |
| **Compactness 2M/R** | Sets the mass scale of the static matter shell. For custom equations it is available as `C`. |
| **Trace photon paths** | Computes and displays test-photon paths. |
| **Show coordinate grid** | Shows the grid in 2D and the coordinate axes in 3D. |
| **Pause / Resume** | Controls the moving markers on the computed paths. Metric controls continue to work while paused. |
| **Reset configuration** | Restores the default main-tunnel settings, including the 2D view and camera. The saved custom profile remains available. |

Geometric units set (G=c=1). Lengths use a fiducial unit **ℓ**, times use **ℓ/c** in SI units, and geometric energy density uses **ℓ⁻²**. The 2D plots sample the meridional plane at (z=0). In moving models, the coordinates follow the bubble and photon motion is shown relative to it.

| Field layer | Meaning |
| --- | --- |
| **Energy density** | Energy measured by the observers normal to the spatial slices. A negative value is evidence of weak-energy-condition violation for that observer. |
| **Expansion** | The local volume expansion or contraction of the normal observer congruence. |
| **Bubble flow (lab frame)** | Magnitude of the modeled bubble flow. Clock rate uses the motion relative to the normal observers instead. |
| **Clock rate** | Proper seconds per coordinate second for a clock held at a fixed model position. |
| **Local NEC** | Lowest sampled null contraction for the built-in Alcubierre and Natário bubbles. Flat space and the ultrastatic shell use their exact directional extrema. Available when every displayed model supports the map. |

Use the field legend for units and signs. For signed maps, purple indicates negative values and teal positive values. The 2D raster and legend use linear color intensity. The clock map uses a fixed range shared across all runs.

**Min. Eulerian density** is a sampled slice minimum. **Energy condition** gives the built-in condition result or a sampled result for custom profiles. An undetermined result leaves the condition open. **Ray integration** reports the largest absolute change in stationary photon Hamiltonian normalized by the larger of 1 or the initial Hamiltonian magnitude. Finite ray-integration time can truncate paths. The **Center clock** and the interior range are described under [Clock rates](#clock-rates).

## Comparison experiments

### Side-by-side Metric Lab charts

1. Under **Spacetime model**, scroll to **Metric Lab** and choose a geometry. Enable **Compare two models**. Both selectors include the ten presets, so either panel can use an original wind tunnel model or a Metric Lab chart.
2. Try **Formation and collapse** in both panels with time 0 in A and 3 in B. Confirm each numeric edit by pressing Enter or leaving the field. Each chart has its own parameters. Switching a chart resets its preset values. The original sliders affect only original wind tunnel models.
3. Choose **2D slice** or **3D view**. Drag either plot or focus it and use the arrow keys to rotate both. **Reset angle** restores the initial camera. Pause to compare the same animation phase.
4. Use **Clock rate** or **Energy density** for mixed comparisons. If every active panel uses Metric Lab, **Ricci scalar** and **Cross term g₀₁** are also available. Selecting a pair that cannot show the current layer switches to density. The rocket exterior uses null time slices, so Eulerian density is undefined. Choose the clock layer for that chart. Amber also flags invalid chart samples.
5. Use **Save experiment** to preserve both parameter sets, the selected field and camera. **Field CSV** contains z = 0 samples. **Photon CSV** includes every launch depth and actual coordinate times. Tensor chart coordinates can be angular. The model identifiers metric-0 to metric-9 follow the preset table above. The main selectors use the distributed preset equations. For arbitrary edited tensors, massive particles, the Bach probe and point convergence tests use the standalone Metric Lab.

The main tensor slice uses 80 × 48 cell centers. Cartesian bounds match the original tunnel. The rocket and throat keep their own radial and angular ranges. Rotatable tensor views sample three orthogonal coordinate sections at z = 0, y = 0 and the x midpoint. Dots encode the field, with opacity increasing with magnitude. The displayed box scales each coordinate range to fit. This is a chart visualization, not an isometric embedding or a spherical shell. The wormhole’s azimuth and rocket’s azimuth span ±π. The original models retain their radius-R mesh.

Nine photon launches start on z = 0 and three more at each of two off-plane depths (±28% of the half-depth). The latter appear in 3D. Integration uses the Metric Lab conventions above. Animation markers advance by integration sample, not by a shared physical clock. With tensor models present, the optional shared setting links color scales only. Observer definitions, launch conditions and coordinates may differ. In particular, the fixed-coordinate clock in a moving chart need not describe the same worldline as one in a stationary chart. Read the chart labels before comparing numbers.

Run **node metric-comparison-test.cjs** with the same Playwright setup described above to check all presets in pairs, linked rotation, independent parameters, mixed-model image stability, experiment reload and photon export.

### Original wind tunnel comparisons

Enable **Compare two models** and choose the comparison metric. Each panel has its own legend, photon launch direction and integration step by default. With the same field, sliders, camera and animation phase, changing the second model leaves the first image unchanged. Compare numeric legends before interpreting color intensity. Clock rates always use 0–1.

Enable **Share color scale and photon settings** for direct color comparisons. Both panels then use the largest absolute field magnitude and smaller time step. If either model requires right-side entry, both beams enter from the right. This can change the first image when the second model changes. Saved experiments record the mode and integration settings. Older two-model files reopen in shared mode.

Compare Alcubierre and Natário at the default settings in the Expansion layer, then switch to Energy density. Natário has zero expansion while its wall still has negative Eulerian density. The Local NEC layer is available in comparison mode when both metrics support it.

The numerical checks also compare a non-axial Minkowski trajectory with its exact straight line after 250 integration steps and evaluate the Alcubierre and Natário densities against independent closed-form values at the bubble equator. They verify that a superluminal Alcubierre run and the Minkowski control receive identical initial photon positions.

## Help and 3D view

Open **Help** for an overview of the simulator and its controls. In the main viewport, choose **3D view** and drag with a mouse or one finger, or focus a plot and use the arrow keys. **Reset angle** restores the initial camera. Comparison panels share the camera.

The mesh is a reference-radius surface colored by the selected field. The photon bundle rotates selected numerical meridional paths around the model's symmetry axis. The energy and integration readouts still summarize the original slice. Switch to **2D slice** to inspect the planar field.

## Clock rates

Choose **Clock rate** for a shared 0–1 map of proper seconds per coordinate second. In the presets, coordinate time is normalized to a distant lab. Custom profiles need an independent asymptotic check. The clocks are held at fixed spatial coordinates in each model, so in the translating metrics they travel with the bubble. The **Center clock** readout reports the central rate, and the layer adds the sampled range inside the reference radius. Amber marks motion that is null or spacelike, where a physical stationary clock cannot exist.

In the main tunnel the lapse is one. A clock held at fixed coordinates has rate $d\tau/dt=\sqrt{-g_{tt}}$ wherever its worldline is timelike. The built-in translating Alcubierre, Natário, and Van Den Broeck bubbles have rate **1** at the exact center, including at superluminal coordinate speeds. Wall and exterior rates depend on the position of the clock and the geometry. Stationary clocks in the Minkowski control and ultrastatic shell have rate **1** throughout. The range shown inside the reference radius comes from samples and the exact center. Very narrow features can lie between samples. In 3D the wire mesh samples the rate at the reference radius.

The separate **Shell experiments** display **Lapse deficit** as $1-N$, where $N$ is the lapse normalized at infinity. A 10.52% deficit means a cavity clock accumulates about 89.48 seconds for every 100 seconds at infinity in that static benchmark. In the evolving shell the readout uses the lapse on each time slice. Rotational studies show the background lapse, consistent with the first-order kinetic model. A rate map describes the stated observers and coordinate time convention.

## Custom equations

Choose **Edit equations** to copy the primary model or **Load comparison** to copy the second. Edit the formula and choose **Apply to primary (A)** or **Apply to comparison (B)**. Applying B enables comparison. Both slots share sliders and retain independent formulas in browser storage and experiment files. Older single-formula experiments initialize both slots from their saved equation.

Two simulator variations use the custom solver and its sampled diagnostics. **Alcubierre · Gaussian** uses `exp(-(r/R)^2)` with R the 1/e radius and no physical dependence on w (w still affects numerical steps). **Natário · compact wall** uses `1-smooth5((r-R+w/2)/w)` as the vector potential profile. Its first two derivatives match the constant regions at the edges. Compare expansion and density at the same R and speed. The linked papers describe the metric families. These profile choices are illustrative and do not establish physical feasibility.

| Metric family | Editable functions |
| --- | --- |
| Axial shift | Radial shift profile `f(r)` |
| Divergence-free shift | Radial vector potential profile `f(r)` |
| Conformal pocket | Shift profile `f(r)` and spatial conformal scale `B(r)` |
| Ultrastatic shell | Enclosed mass `m(r)` |

Try `exp(-(r/R)^2)` in the axial shift family for a Gaussian profile. Expressions use `r` (coordinate radius), `R` (radius slider), `w` (wall scale), `v` (speed), `C` (compactness), and `pi`. Expressions are parsed as math. Use explicit multiplication, parentheses, decimal or scientific notation, and the operators `+ - * / ^`. Supported functions are `sin`, `cos`, `tanh`, `exp`, `log`, `sqrt`, `abs`, `min`, `max`, `clamp(x, lo, hi)`, and `smooth5(x)` (a clamped quintic smoothstep). **Load family preset** restores the selected family's editable defaults. Invalid expressions leave the last applied formula active. The simulator checks the proposed field and selected photon paths before it saves a custom profile.

The editor supports radial functions within the four implemented metric families. Derivatives are estimated with finite differences. The engine checks sampled values and the required metric signature where it evaluates the geometry. Very narrow features can be under-resolved, and sampled diagnostics cannot certify energy conditions or physical realizability.

## Shell experiments

Choose a **Research model** and a **Field**. The equatorial slice shows the spatial pattern, the radial profile gives values versus areal radius, and the readout summarizes the selected experiment. Dashed circles indicate the reference wall boundaries for stationary runs or the sampled inner and outer particle radii for evolving runs.

| Research model | What to inspect | Scope and result |
| --- | --- | --- |
| **Static Einstein cluster** | Energy density, tangential pressure, and clock deficit | Idealized circular particle orbits support a static wall around a flat cavity. The cavity clock is 10.52% slower than a clock at infinity. |
| **Evolving Einstein–Vlasov shell** | Energy density, radial and tangential pressure, and clock deficit over time | Collisionless matter defines the self-gravitating shell. The equilibrated reference has a 15.95% cavity clock deficit. The ±2% radial perturbations rebounded and completed roughly one oscillation over 90 simulation time units. |
| **Localized rotational shift** | Azimuthal shift, signed momentum density, energy density, and clock deficit | A prescribed stationary perturbation of the Einstein-cluster geometry. The momentum density is a constraint diagnostic in the equatorial plane. |
| **Matter-sourced counterrotation** | Azimuthal shift, signed momentum density, and clock deficit | A first-order stationary shift sourced by a nonnegative kinetic distribution. The exterior angular momentum cancels at first order. The solution predicts a 2.27 ps peak guided-light round-trip difference at a 10 m midpoint radius. |

For time evolution, choose **2% compression**, **Unperturbed control**, or **2% expansion**, then select **Play** or scrub **Time**. The slice and profile use the fine run. The time chart overlays the fine curves (solid) and coarse curves (dashed) for all three initial conditions. Its radius is weighted by particle rest mass. **Max. ADM drift** reports the largest relative change in the run's total gravitational mass, a numerical conservation check. These are precomputed snapshots from a short spherical pilot. Long-term stability, nonspherical perturbations, and finite-amplitude counterrotation remain open.

### Reproduce the research

Use Python 3 and Node.js from the repository root. The programs use their standard libraries.

```sh
python3 -B research/cluster_shell.py
python3 -B research/check_stress.py
python3 -B research/vlasov_shell.py
python3 -B research/vlasov_dilation.py
python3 -B research/export_vlasov_profile.py > /tmp/warp-vlasov-equilibrium.json
node research/evolve_vlasov.cjs /tmp/warp-vlasov-equilibrium.json /tmp/warp-vlasov-evolution.json
python3 -B research/export_research_data.py /tmp/warp-vlasov-evolution.json dist/research-data.js
python3 -B research/vlasov_rotation.py dist/research-rotation.js
```

Use an existing temporary directory in place of `/tmp` on platforms where that path is unavailable. The export commands regenerate the browser data used by the offline player. The packaged data is sufficient for playback.

- [Source-first shell, mass bound, and prescribed rotation](research/positive_energy_shell.md)
- [Matter-sourced equilibrium and radial perturbation](research/vlasov_equilibrium.md)
- [Time evolution, numerical checks, and data regeneration](research/vlasov_evolution.md)
- [First-order matter-sourced counterrotation](research/vlasov_rotation.md)

## Numerical checks

Run `node verify.cjs` from this directory. Checks cover reference field signs, zero expansion, the flat control, and typical subluminal and superluminal photon integration cases, custom equation parsing and preset equivalence, 3D path sampling, and clock behavior at centers and null boundaries.

### Browser security and computation

Custom field and ray calculations and numerical checks use cancellable workers on HTTP(S). Opening the HTML directly uses a cooperative fallback that yields to the interface. Each asynchronous panel or numerical check has a 15-second time budget. A settings change supersedes the current plot computation. The active plot or numerical check can also be cancelled in the interface.

The page uses a document Content Security Policy to restrict executable resources to same-origin files and block network requests from its scripts. Experiment files are read locally and formulas are evaluated by the math parser. External research links open as normal navigation.

### Repository layout

- `dist/index.html` opens the simulator. `dist/app.js` manages the main tunnel, `dist/physics.js` implements the metrics and ray integration, `dist/equations.js` parses custom profiles, and `dist/view3d.js` draws the orbitable view.
- `dist/compute-core.js` supplies the numerical jobs. The worker and local-file fallback use the same calculation logic.
- `dist/research-view.js` renders the shell experiments using `dist/research-data.js` and `dist/research-rotation.js`.
- `research/` contains the solvers, data exporters, and derivations. `verify.cjs` exercises the main-tunnel numerical engine.

## Experiment tools

- **Save experiment / Open experiment** round-trip a versioned JSON file. It records both model choices, comparison state, sliders, custom formulas, selected field, clock observer convention, camera, grid, ray toggle, and numerical settings. Photon launch positions follow from the recorded radius, extent, and direction. Open the file in the same version of the simulator to restore the main tunnel. Imports validate exact field and family names, slider ranges, and the renderable results before replacing the current experiment. An opened profile stays in the current session. Use **Apply custom equation** to save it locally.
- **Field CSV** exports the selected meridional field with panel, model, coordinates, and value. A blank value means there is no fixed-coordinate clock at that sample. **Photon CSV** exports the computed slice paths with ray index, integration step, and coordinate time. Save the experiment JSON too if the CSV needs to be reproduced. Coordinates and times use geometric units.
- **Guided labs** loads one of three built-in configurations for straight null paths, Natário expansion, or comparing a bubble center clock with a matter-shell cavity clock. Predict the outcome before opening **Expected result**.
- **Numerical checks** compares minimum Eulerian density on grids with 200 and 400 columns and recomputes photon paths with half the coordinate time step. The report compares positions only at times present in both trajectories, and includes the finer run's normalized Hamiltonian drift. Agreement checks sensitivity to these particular settings.
- **Directional null energy** probes a point in the 2D slice. Use the axial and transverse sliders or click the **Local NEC** map. The amber cross marks the probe location. For Alcubierre and Natário the probe compares Eulerian density with the lowest contraction among 198 sampled directions and reports the corresponding unit vector in the local spatial frame. For the ultrastatic shell and flat control it evaluates $T_{ab}k^ak^b=\rho+p_r\cos^2\theta+p_t\sin^2\theta$ in the local orthonormal frame for 19 angles from radial to tangential at the selected radius. Spherical symmetry supplies the equivalent remaining directions. The shell probe includes custom shells. Moving custom metrics and the Van Den Broeck pocket retain their existing diagnostics.
- **Physical scale** rescales the Einstein-cluster, Einstein–Vlasov, or counterrotating benchmark at fixed compactness. Enter a midpoint radius in meters to see ADM mass and cavity clock lag. The counterrotating case also gives the asymmetric guided-light delay and the rotation rate of an ideal flat circular guide producing the same local Sagnac delay. This comparison uses the small-rotation limit and the guide's local clock.
- **Graded-index optics** solves the geometric-optics analog of the built-in static shell at the current radius, wall scale, and compactness. Its isotropic radius $q$ satisfies $d\ln q/dr=1/(r\sqrt{1-2m(r)/r})$ and is normalized at infinity. The effective index is $n(q)=r/q$ for the unit-lapse shell. Teal traces solve the gradient-index ray equations, dashed gray traces show the uniform control, and the purple curve shows $n(x)$ through the center. The optical model preserves spatial ray paths in isotropic coordinates. It models material refraction and supplies no gravitational source. [Optical geometry background](https://arxiv.org/abs/1010.3416)

## Independent solver benchmarks

In **Experiment tools**, download the Alcubierre or Natário experiment and reopen it with **Open experiment**. The fixtures use the same built-in profiles, speed (0.65 c), radius (2.1 ℓ), and wall scale (0.37 ℓ). The companion CSVs compare the actual browser engine to [Warpax](https://github.com/anindex/warpax) on two nested grids and include the reference orthonormal stress tensor. The directional NEC implementation also replays the reference stress tensors and verifies all ten independent components. The grids in the CSVs are independent benchmark domains. Reopening the experiment restores the standard viewport and numerical settings.

[Comparison method, results, and how to regenerate the datasets](research/benchmark_warpax.md) · [Benchmark files](dist/benchmarks)

## Model references

Open **Model equations and sources** in the simulator for annotated references for each selected model. Comparison mode displays sources for both models.

| Model | Theory and follow-up |
| --- | --- |
| Minkowski control | [Einstein’s special relativity paper](https://physics.umd.edu/courses/Phys371/AnlageFall19/Einstein_1905_relativity.pdf) · [Cambridge notes on Minkowski spacetime and geodesics](https://www.damtp.cam.ac.uk/user/tong/gr/grhtml/S1.html) |
| Alcubierre bubble | [Original metric](https://arxiv.org/abs/gr-qc/0009013) · [Energy conditions](https://arxiv.org/abs/gr-qc/0406083) · [Semiclassical stability](https://arxiv.org/abs/0904.0141) |
| Natário bubble | [Zero-expansion construction](https://arxiv.org/abs/gr-qc/0110086) · [Null energy condition](https://arxiv.org/abs/2105.03079) · [Negative-energy bound, preprint](https://arxiv.org/abs/2609.36211) |
| Van Den Broeck pocket | [Original pocket geometry](https://arxiv.org/abs/gr-qc/9905084) · [Companion discussion](https://arxiv.org/abs/gr-qc/9906050) · [Observer-robust energy checks, preprint](https://arxiv.org/abs/2602.18023) |
| Ultrastatic comparison shell | [Spherical metric and stress–energy, Section III](https://epizodyspace.ru/bibl/inostr-yazyki/ajph/1988/morris_thorne.pdf) · [Subluminal shell theory](https://arxiv.org/abs/2102.06824) · [Related moving-shell proposal](https://arxiv.org/abs/2405.02709) |

### Second-order counterrotation response

In **Shell experiments**, choose **Second order · Fixed particle rest mass** or **Second order · Fixed central cutoff parameter**. Both cases share a scale for **Lapse-deficit change** and **Enclosed mass change**. These are spherical-average corrections to the reference Einstein–Vlasov shell at bias amplitude 0.02. The two constraints give opposite signs for the small center-clock correction. The quadrupole response remains open.

Run `python3 -B research/vlasov_second_order.py dist/research-second-order.js` to reproduce the calculation and regenerate its display data. [Equations, checks, and results](research/vlasov_second_order.md)

## Interpreting the reviewed diagnostics

The main ultrastatic comparison shell has unit cavity clock rate and radial tension extending to infinity. The Einstein cluster in Shell experiments has a vacuum exterior and a cavity clock rate of about 0.895. In rotating research views the lapse gives the rate for observers normal to the slice. A clock held off axis also depends on the azimuthal shift. The lab flow on the main map differs from the comoving ADM shift, whose vector is the bubble translation velocity minus the lab flow.

Each main panel integrates the coordinate ball from zero to the selected reference radius on one constant-time slice. Proper volume uses the spatial metric determinant. Its radial multiplier relative to flat volume is B³ for the conformal pocket, (1−2m/r)⁻¹ᐟ² for the shell and one for flat spatial slices. The energy pair integrates the positive and signed negative portions of the Eulerian density separately with that same proper-volume measure. The midpoint quadrature uses 96 radial shells and 24 angular bins in the cosine of polar angle, with exact flat radial cell volumes. Narrow custom structure can require independent refinement. Compare matched proper interior volumes and account for any material outside the integration sphere before drawing energy comparisons. These slice-dependent integrals do not measure ADM mass or propulsion power.

Ray readouts count domain exits, exhausted step budgets and small-displacement stops. A time-limited path may end before it reaches the wall. Research maps label the spherical projection and shade radii beyond their sampled support gray. The custom-shell solver samples the central limit of m/r³ and uses a radial derivative stencil that stays on the positive-radius side. Sampled regularity checks cannot prove the behavior of arbitrary expressions between samples.

For quantum restrictions on sustained negative energy, see [Pfenning and Ford](https://arxiv.org/abs/gr-qc/9702026). For causal access to a superluminal wall and a two-tube closed-timelike-curve construction, see [Everett and Roman](https://arxiv.org/abs/gr-qc/9702049). These questions require additional spacetime or quantum assumptions beyond a stationary photon trajectory.

GitHub Actions runs the browser-engine regression suite and eight standard-library Python research checks on pushes and pull requests. The Node suite compares the current solver against the packaged Warpax reference grids.

For the built-in moving NEC models, the point probe also locally refines the lowest sampled direction on the unit sphere. This can find a lower null contraction between sampled directions. A nonnegative local result cannot certify the NEC globally. The map and sampled violation counts retain the original 198 directions.

The optical regression compares 474 positions at matched coordinate times between a graded-index ray and an areal-coordinate spacetime ray. The maximum allowed separation is 0.00005 ℓ. The static-shell regression compares the outer radius, ADM mass, particle rest mass and cavity clock deficit to the independently integrated review values, with an absolute tolerance of 2 × 10⁻⁸ in the respective geometric units. These tolerances apply to the reference configuration.

The [second-order shell refinement study](research/vlasov_second_order.md#numerical-results) varies radial and momentum resolution separately. The automated check reruns all four combinations and compares their mass and cavity-clock corrections. A [separate background check](research/vlasov_second_order.md#static-background-sensitivity) repeats the first- and second-order calculations with independently refined static-shell settings. The [finite-bias matter check](research/vlasov_second_order.md#finite-bias-matter-check-across-the-wall) tests three local source terms at five interior radii and reports where cancellation limits the comparison. The [inner-support calculation](research/vlasov_rotation.md#where-the-inner-kinetic-support-begins) gives the latitude-dependent particle threshold on the frozen cavity geometry. The [cavity rest-mass study](research/vlasov_rotation.md#particle-rest-mass-inside-the-original-cavity) integrates the permitted orbits and checks the small-bias scaling against a closed-form coefficient. Its [angular-distribution check](research/vlasov_rotation.md#angular-distribution-inside-the-original-cavity) measures the mass fraction within 30° of the equator and compares it with the small-bias prediction. The [signed particle angular momentum](research/vlasov_rotation.md#signed-particle-angular-momentum-in-the-inner-layer) measures the preferred orbital direction of that population and tests how it changes when the bias reverses.

The [quadrupolar orbit test](research/vlasov_second_order.md#orbit-test-of-the-angular-cutoff) follows an inclined particle across the original angular-momentum cutoff. It measures the transport error that would result from reusing the spherical distribution on a deformed metric. The [eccentric-orbit transport test](research/vlasov_second_order.md#carrying-the-cutoff-along-eccentric-orbits) compares instantaneous and transported occupancy labels against the launch data.

### Reproducible parameter sweeps

Open **Experiment tools → Parameter sweep**. For a first experiment, leave the main tunnel at speed 0.65 and radius 2.1, select **Wall thickness**, and run the sweep. The plot compares the Alcubierre and Natário presets at seven matched slider settings. Switching the plotted observable reuses the completed results. Select a plotted point or table button to open the corresponding pair in the main tunnel with the recorded settings. The other sweep axes are speed and coordinate radius.

The minimum is measured on cell centers of the visible meridional slice. The signed energies integrate Eulerian density over the proper volume inside the reference radius. Dashed and solid traces use 200 and 400 slice columns respectively and 96 × 24 or 192 × 48 radial/angular integration cells. The table flags differences above 5% relative to the fine result; this is a sensitivity indicator, not a convergence certificate. Coincident traces or zero positive energy are expected for some observables. At equal coordinate radius these two flat-spatial-slice presets also have equal proper ball volume.

**Save sweep bundle** downloads one JSON file with settings, numerical-source fingerprint, domain, units, observer, both grids, all 84 numerical values, a CSV string and a standalone SVG figure. Extract the latter two fields with a JSON reader if separate files are needed. On a second device, use **Open and verify bundle** in the parameter sweep panel. It recalculates the seven points and checks every saved numerical value using absolute tolerance 10⁻¹² plus relative tolerance 10⁻⁸. It redraws the figure from the verified values. The sweep uses the two built-in presets and evaluates fields only; photon trajectories and custom profiles remain available through the main experiment tools.
