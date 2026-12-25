# AFS navigation under clock, orbit, receiver and delivery errors

[Run the laboratory](https://gravitational-research-platform.ben-anderson534104.chatgpt.site/?lab=flight&source=corrections&v=82#afs-tx) · [Daily results CSV](afs-noise-week.csv) · [Relativistic reference model](continuous-afs.md)

## What passed?

The baseline missed both targets, even with messages issued every 10 seconds. Better orbit and clock knowledge and lower receiver noise made meter-level performance feasible in this simulation. Centimeter performance required much more ambitious assumptions in the tested profiles. The test does not show that flight equipment can supply these inputs.

Each day from April 1 through 7, 2012 was replayed with eight seeded trials. These are the ranges of daily values for phase and frequency corrections every **300 seconds**.

| Profile | P95 3D error | Scheduled samples within 1 m | Within 1 cm | Longest tested interval passing every day for 1 m / 1 cm |
|---|---:|---:|---:|---|
| LANS-scale baseline | 14.65–16.22 m | 0.56–1.01% | 0% | Neither |
| Precision concept | 31.3–33.8 cm | 99.93–99.98% | 0.038–0.059% | 1,800 s / none |
| Submillimeter concept | 6.95–7.45 mm | 99.94–99.98% | 96.88–97.34% | 1,800 s / 300 s |

For the submillimeter concept, moving from 300 to 600 seconds reduced centimeter success to 86.25–87.19%. Shortening to 160 seconds raised it to 99.61–99.78%. Individual fixes can still miss. On April 1 the 300-second case peaked at 64 mm. Instant, lossless delivery reduced its P95 from 7.12 to 6.47 mm. For the same day, baseline orbit error alone contributed 14.43 m at P95, while residual relativity contributed 6.32 mm. Solving the orbit problem dominates improving the baseline.

## Assumptions

| Per transmitter or link | Baseline | Precision | Submillimeter |
|---|---:|---:|---:|
| Orbit σ per inertial axis | 4 m | 50 mm | 0.5 mm |
| Clock synchronization σ | 3,335.64 ps | 100 ps | 1 ps |
| White frequency Allan deviation at 1 s | 5 × 10⁻¹² | 10⁻¹² | 10⁻¹⁴ |
| Random walk σ of fractional frequency change over 1 s | 10⁻¹⁴ | 10⁻¹⁵ | 10⁻¹⁷ |
| Zenith range tracking σ | 100 mm | 30 mm | 0.5 mm |
| Multipath σ | 20 mm | 10 mm | 0.2 mm |

[The LANS demonstration study, Table 2](https://ntrs.nasa.gov/api/citations/20250009447/downloads/LANS_Demo_ION_Paper_v1_3.pdf#page=12) motivates the baseline position and clock scales and five-hour correlation. Its position scale is applied to each axis here to yield a 4 m instantaneous line-of-sight standard deviation. [Stewart, slide 6](https://ioag.org/Cislunar%20PNT%20Workshop/6.%20Lunar%20PNT%20User%2C%20Test%20Equipment%20%26%20Technologies/06_Stewart_ICG_IOAG_IM_AFS_RX_Vienna_Feb2025.pdf#page=6) motivates the baseline receiver noise scale. These are simulation parameters and receiver design goals. Noise spectra, oscillator settings, multipath, delivery and the two precision concepts are illustrative. Neither the numerical conversion to these inputs nor the results represent an agency requirement.

* The reference uses archived LRO and GRAIL A/B states, GRGM1200A, and 24 simulated relays at a station at 89.5° S, 35° E with a 5° mask. There were no AFS transmissions by the three archived spacecraft. The selected clock polynomial is evaluated at transmit time using the newest delivered reference epoch. Path delay is corrected separately.
* Independent Gaussian first-order Markov processes model three inertial orbit components and a synchronization residual. Each component starts at stationarity with correlation factor exp(−Δt/τ). The time-varying line of sight projects the orbit perturbation into range. This is a first-order broadcast range error, without repropagating the true orbit or rerunning visibility on noisy positions.
* Integrated white frequency noise has time deviation σ(1 s)√Δt in seconds for Δt in seconds. The random-walk frequency increment scales as √Δt. Integrated frequency uses the mean endpoint rate plus an independent Gaussian bridge term with variance q²Δt³/12 where q is the one-second walk scale. At issue, offset and random-walk rate are assumed estimated with a remaining correlated synchronization error. Noise is sampled at receiver epochs, ignoring the small light-time difference in the stochastic terms. The deterministic relativistic polynomial order is independent of this clock steering model.
* Receiver noise is independent between links, with standard deviation divided by max(0.25, sin elevation) plus a separate 60-second correlated multipath term. Position and receiver clock are solved jointly. Each component's P95 comes from projecting that component separately through the same geometry. Their norms cannot be added to recover total 3D error.
* One synchronized message batch has a mean delay of 12 s with 3 s Gaussian jitter floored at zero, 1% loss probability and a 3,600 s validity limit from issue. The first sample strictly after arrival can use the message. A late older message cannot displace a newer one. The 10 s grid quantizes delays. Use the 5 s option over shorter runs for sensitivity checks. The instant comparison removes delay, jitter and loss with the same noise paths and expiration. Different upload paths per satellite, oscillator failures, phase ambiguity resolution, RF outages and terrain are outside this model.
* A target passes if at least 95% of all scheduled trial samples and 95% of reference epochs with an archived spacecraft in the fix yield 3D error within tolerance. The second group must be nonempty. Missing fixes, startup and expired messages count as misses. P95 is nearest rank among available fixes. This service criterion differs from the separate deterministic peak bounds. The epochs are correlated. These fractions do not give a confidence level, a rare-event guarantee or a measurement of gravitational redshift.

## Reproduction

Run `node research/afs-noise-week.cjs > daily.csv` in the repository root. Day and trial index vary the seed, starting from 1701. Noise is paired across profiles and update rates. Each day starts fresh and includes both endpoints. The CSV contains 231 rows covering three profiles, seven days and eleven schedules. Component and instant-delivery columns are populated for the selected 300 s schedule. The lab also includes a user-selected interval when it is outside the standard list.

Run `node afs-reality-test.cjs` for zero-noise agreement, deterministic replay, delivery order, expiry, loss and threshold checks. The notebook stores configuration for replay. The full JSON includes inputs, trial summaries, the first trial timeline, the paired instant comparison, model metadata and the original reference results. Earlier notebooks without noise settings reopen in reference-only mode.
