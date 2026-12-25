# Can combined tracking make AFS accurate to a meter or centimeter?

[Open the tracking comparison](https://gravitational-research-platform.ben-anderson534104.chatgpt.site/?lab=flight&source=corrections&v=83#afs-tx) · [All 189 results](afs-ranging-week.csv) · [Reproduction script](afs-ranging-week.cjs)

## Seven daily replays

With corrections issued every 300 seconds, combined tracking moved the precision concept across the meter threshold on all seven days. The experimental concept crossed the centimeter threshold. **Neither result establishes flight performance.** The baseline missed even the meter goal with perfect orbit knowledge, since the same clock and receiver errors remained.

Daily ranges below use eight paired trials per UTC day from April 1 through 7, 2012. Orbit RMS is per axis across spacecraft, trials and tracking epochs after the filter update. Position P95 is the nearest-rank 95th percentile of 3D receiver errors at valid fixes. The final column includes missed fixes in its denominator.

| Design | Orbit RMS before → after | 3D P95 without tracking | 3D P95 with all three | Share within target with all three |
|---|---:|---:|---:|---:|
| Baseline | 3.94–4.09 → 0.60–0.73 m | 14.65–16.22 m | 4.61–5.03 m | 13.19–16.96% within 1 m |
| Precision | 34.4–35.8 → 6.40–7.34 cm | 1.29–1.42 m | 36.6–38.4 cm | 99.89–99.97% within 1 m |
| Experimental | 3.94–4.09 → 0.584–0.605 mm | 15.71–17.16 mm | 7.17–7.61 mm | 96.84–97.23% within 1 cm |

Inter-satellite ranges provided most of the precision design's benefit. They yielded 39.0–41.4 cm P95 alone. Adding laser ranging reduced that to 36.6–38.4 cm. Ground radio provided little additional improvement after those two in this geometry. Ground radio and laser alone, together, still missed the meter criterion on all seven days for this design. In the experimental design either the assumed crosslinks alone or the hypothetical lunar laser anchors alone met the centimeter criterion each day. A successful three-source run does not imply all three are necessary.

The perfect-orbit experiment removes the instantaneous orbit contribution from the receiver solution while holding all other disturbances fixed. The baseline still produced 3.63–4.16 m P95. Improving its tracking in isolation cannot resolve the remaining clock and receiver limitations in this test. Compare rows **within** a design to isolate tracking. The starting orbit knowledge, oscillator and receiver also change between designs.

## Inputs

| Parameter | Baseline | Precision | Experimental |
|---|---:|---:|---:|
| Prior orbit σ per axis | 4 m | 350 mm | 4 mm |
| Ground radio range σ | 1 m | 1 m | 1 m |
| Inter-satellite range σ | 100 mm | 20 mm | 0.5 mm |
| Laser range σ | 25 mm | 25 mm | 1 mm |
| Laser stations | Earth | Earth | Six hypothetical lunar anchors |
| Return probability per visible laser opportunity | 35% | 35% | 80% |
| Tracking cadence | 120 s | 120 s | 60 s |
| Synchronization σ | 3,335.64 ps | 100 ps | 1 ps |
| Zenith receiver σ | 100 mm | 30 mm | 0.5 mm |

Range errors are one-way equivalents with a separate constant Gaussian bias per link and trial at 10% of the stated standard deviation. This stress test leaves the biases unestimated. [JPL telemetry ranging](https://ipnpr.jpl.nasa.gov/progress_report/42-203/203C.pdf#page=6) motivates the meter-scale radio input. [Grasse observations of LRO](https://doi.org/10.1186/s40623-020-01243-w) reported centimeter scatter after detrending four successful passes. This does not demonstrate continuous coverage or absolute accuracy at that level. [LRO orbit determination](https://ntrs.nasa.gov/api/citations/20180007208/downloads/20180007208.pdf#page=23) illustrates station and transponder bias calibration. [GRAIL tracking](https://pmc.ncbi.nlm.nih.gov/articles/PMC4459205/) includes precise relative range-rate data. Its range-rate accuracy cannot be used directly as an absolute range precision. Crosslink precision, lunar anchors, return rates and design improvements here are assumptions.

The [AFS error study](afs-noise.md) supplies the clock, receiver and delivery settings for the corresponding profiles, with the starting orbit errors overridden as shown above. The [relativistic reference](continuous-afs.md) supplies the orbit geometry, clock and propagation corrections. All designs use the same station at 89.5° S, 35° E, 5° mask, 24 simulated relays, 10 s sampling, phase and rate prediction, 12 s mean latency with 3 s jitter, 1% loss, 3,600 s expiry and seed 1701. The three archived spacecraft are LRO and GRAIL A/B. They did not transmit AFS. All additional tracking measurements are simulated.

## Estimator and controls

1. Each satellite has a three-component inertial position error following the existing stationary Gauss–Markov prior. For elapsed time Δt and correlation time τ of five hours, propagate the filtered mean by a = exp(−Δt/τ) and covariance by a²P + (1−a²)σ²I. The filter starts at zero mean with the prior covariance. This estimates errors about the trajectories. It does not reconstruct position and velocity from raw tracking.
2. Range innovations are linearized along the current sightline. Ground and laser rows contain the spacecraft sightline. Each inter-satellite row has opposite signs for its two spacecraft. The latter constrains differences and has zero response to a common translation. Each scalar update uses the full joint covariance, including cross-spacecraft terms. Trial gains are shared because the geometry, range precision and return opportunities are common.
3. Place three idealized rotating radio stations at latitudes 35°, −35° and 40°, initially spaced by 120° in longitude. Earth direction and distance follow the mission epoch. The Earth spin axis is approximated as parallel to lunar north. Earth lasers share the stations. Lunar laser anchors lie on the six signed body axes. A 10° station mask and lunar occultation restrict observations. Crosslinks connect spacecraft index offsets 1, 4 and 7 when the segment clears the lunar sphere. The model permits simultaneous service of all visible links. Station scheduling, atmosphere, terrain, attitude, velocity errors, tracking light time and data processing delay are omitted.
4. At a valid AFS sample, use the latest tracking solution at or before the **issue** of the newest delivered message. Predict that solution forward to the receiver epoch. Subtract its line-of-sight contribution from the paired pseudoranges and solve east, north, up and receiver clock using the same geometry. Orbit RMS at tracking time and navigation error after delivery measure different things. No changes are made to the gravitational model or clock corrections between network combinations.
5. Require at least 95% of all scheduled samples within the target, and separately 95% of reference samples with an archived link. Missing fixes are misses. With no archived coverage the target cannot pass. These correlated trial fractions are an engineering screen. They do not certify availability, independent gravity detection or hardware accuracy.

## Reproduce

Run `node research/afs-ranging-week.cjs > results.csv` at the repository root. A single optional argument selects `baseline`, `precision` or `frontier` (experimental). Run `node afs-ranging-test.cjs` for the common-mode, geometry, causal delivery and outage checks. The network mask uses ground = 1, inter-satellite = 2 and laser = 4. Zero is the untracked control and 8 the perfect-orbit comparison.

The laboratory exports network comparisons, orbit RMS histories and paired first-trial fixes as CSV. Full JSON also retains settings and per-trial rates. Notebook and sharing use replayable parameters. Earlier studies without tracking settings retain their original behavior.
