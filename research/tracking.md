# Testing velocity calibration with GRAIL tracking

## What the archive can establish

The [JPL product specification](https://pds-geosciences.wustl.edu/grail/grail-l-lgrs-2-edr-v1/grail_0001/document/dpsis.pdf#page=16) and [processing description](https://pds-geosciences.wustl.edu/grail/grail-l-lgrs-2-edr-v1/grail_0001/document/atbd.pdf#page=25) describe how Doppler and inter-spacecraft ranging enter orbit determination. GNV1B provides the geometry and velocity templates in this analysis. Shared tracking inputs rule out treating agreement with GNV1B as independent validation. No one-to-one identification of which particular samples the JPL solution accepted is assumed.

The experiment uses the existing 197-date survey of paired records in the primary and extended science phases. The 838 non-overlapping windows contain 280,096 one-minute epochs. A gap in the tracking data stays in the denominator. The analysis excludes dates outside this survey and makes no claim about days with no eligible clock records.

| Observed coverage | Mission | Primary | Extended |
|---|---:|---:|---:|
| Survey intervals | 838 | 382 | 456 |
| At least one simultaneous epoch | 457 | 209 | 248 |
| Both fits available | 439 | 202 | 237 |
| Both squared gains within 5% | 418 | 191 | 227 |

## Constructing the observables

1. The [source manifest](tracking-sources.json) lists the URLs, SHA-256 hashes and counts. The [DSN TDM archive](https://pds-geosciences.wustl.edu/grail/grail-l-rss-2-edr-v1/grail_0201/tdm/) search includes the previous day for passes across midnight. It found 1,194 files. Eight ten-second products were excluded. The remaining 1,186 files contain 16,121,864 one-second frequency records before matching. The [Level 1B archive](https://pds-geosciences.wustl.edu/grail/grail-l-lgrs-3-cdr-v1/grail_0101/level_1b/) provides 197 KBR1C files and the 394 GNV1B files verified against the survey.
2. Convert TDB epochs to UTC. Approximate each receive time by adding the geometric light time, using the lunar principal axes, Astronomy Engine lunar position and Earth rotation, and [NAIF station coordinates](https://naif.jpl.nasa.gov/pub/naif/generic_kernels/fk/stations/earth_topo_260814.tf) rounded to kilometres. Ignore station displacement and higher-order light-time terms. Linearly interpolate consecutive one-second samples. For each epoch use the first available A/B pair at the same DSS station in filename order. Multiple simultaneous stations do not add independent samples here.
3. The differential Doppler observable in m/s is c times the difference of the received A and B offsets divided by their respective reference frequencies (8,451,600,000 and 8,451,800,000 Hz). Require a finite bracket, a first endpoint within 5,500 m/s of nominal and a step of at most 4 m/s. Compare to the difference of the two spacecraft velocities projected toward the receiver. Common motion largely cancels. Station and lunar motion at different sight lines, media effects, oscillator variations, light-time errors and unmodeled frequency shifts can still affect the result.
4. Use quality-clean records, adding the KBR1C light-time and antenna rate corrections. Screen raw absolute rates above 50 m/s and changes above 0.2 m/s², excluding two neighboring samples on each side of a trigger. This excludes 90 more records. These engineering screens suppress spikes without consulting the orbit residuals. Use the existing four-point interpolation inside continuous arcs and compare with the projection of B minus A velocity along the A-to-B direction. The exported mean absolute residual is in µm/s.
5. Fit Doppler on joint epochs and range rate on valid KBR epochs in the same window. Break at gaps and pass changes. For each continuous run of at least ten samples remove a constant and linear drift from both the prediction x and observation y. Estimate the gain by dividing the pooled sum of x times y by the pooled sum of x squared. Require usable fits and at least the selected number of fit samples per observable. In the common multiplicative velocity model only, a gain b implies a squared-speed scale b². Both gains must be positive and both squares must agree with unity to the chosen tolerance. The tolerance is a sensitivity control. Passing this check supplies neither a standard error nor a bias bound.

## Why an independent estimate is missing

Let uA and uB point toward the station and n from A to B. Even with perfect station and clock corrections the three instantaneous rows [uA,0], [0,uB], [−n,n] constrain at most three of six velocity components. Project the gradient [−vA,vB] of the differential kinetic term onto the complement of their row space. A perturbation along this residual changes the kinetic term to first order while preserving the three rate observations at that epoch. The CSV reports the mean residual norm divided by the full gradient norm over joint epochs, calculated as an average of per-epoch ratios. The mission mean is about 2.49%. This is a geometric sensitivity, independent of the measured rate noise. It cannot be read as a 2.49% uncertainty. The calculation allows both individual Dopplers, even though the gain fit uses their difference.

A time-dependent force model can constrain velocities across gaps. A stronger test would fit new trajectories from disjoint tracking arcs, propagate the clock, force and orbit cross-covariances into the differential kinetic template, model DSN light time and frequency standards, and validate bias and coverage on observations withheld from orbit determination. Include S-band two-way tracking and multiple stations in that study. The present result applies to this same-station X-band and Ka-band protocol.

## Conditional optical experiment

The [clock and orbit optimizer](../README.md) selects the full-availability design and supplies the same validation draws to each comparison. At defaults, both gains pass in 418 intervals. For these only, assume an external measurement of the velocity coefficient with 5% standard uncertainty and a 1% bias bound. Use the free velocity fit everywhere else. The calibration parameters are scenarios, never derived from the observed gains. The optical observations are synthetic.

| Simulated 5σ detections | Mission | Primary | Extended |
|---|---:|---:|---:|
| Free fit throughout | 40.02% | 0.09% | 73.46% |
| Assumed calibration on qualifying intervals | 68.77% | 50.00% | 84.50% |
| Guaranteed detection on any overlap | 71.68% | 54.71% | 85.89% |
| Assumed calibration in every interval | 99.72% | 99.48% | 99.93% |

The perfect-overlap comparison keeps all free-fit outcomes in uncovered intervals. It bounds this fallback rule on these draws. It places no ceiling on a future dynamical reconstruction. The default conditional case has 1,788 protected scores of at least 5σ, 1,458 at or above the 95% power target of 6.645σ and 1,729 noisy crossings among 2,514 trials. The conditional crossing lower bound is 65.36%. The reliability rule requires the lower bounds for power-target attainment and noisy crossings to reach the chosen goal overall and in each phase. Bounds use the existing one-sided Chernoff calculation with 0.05/36 per endpoint for a fixed scenario. They quantify simulation noise, without accounting for repeated user tuning, flight systematics or physical validity of the assumptions. A 5σ threshold here is local to a fit. These trials cannot measure a 5σ false alarm probability.

## Reproduction with Node 24

Run from the project root. The offline checks use the included derived records.

1. Run `node tracking-test.cjs`. For the full forecast place the [verified survey.gz](https://gravitational-research-platform.ben-anderson534104.chatgpt.site/grail-data/2f63f33b2e688664822c46eb0da9bd0fa9fc6a5c5d6e3b4ae2ad0fef00a6eb1e) in DATA_DIR and run `node tracking-test.cjs DATA_DIR`. Set TRACKING_EXAMPLE to a file prefix to export the complete study and both CSVs.
2. For a raw rebuild also populate DATA_DIR with the orbit files via `node grail-fetch.cjs DATA_DIR`. Use a fresh folder with enough space for several GB. Run `node research/fetch-tracking.cjs DATA_DIR` and `node research/build-tracking.cjs DATA_DIR`. The scripts cache the directory listing and files. Check the rebuilt manifest and derived data against the committed copies before accepting a change. The browser verifies the canonical JSON digest and survey ID.
3. Run `node server/build.mjs`, `node server/check.mjs` and `node verify.cjs`. The browser regression `node tracking-browser.cjs` uses Playwright with EDGE and RFURL. It tests the guest notebook, exports, responsive layout, changes to the thresholds and return to the prior study.
