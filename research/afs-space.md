# Centimeter lunar navigation without surface laser stations

[Open the technology comparison](https://gravitational-research-platform.ben-anderson534104.chatgpt.site/?lab=flight&source=space&v=84#afs-tx) · [Daily CSV](afs-space-week.csv) · [Reproduce the experiment](afs-space-week.cjs)

## Finding

Neither the 50 mm Ka-band radio case nor the 20 mm optical code case passed the centimeter criterion on any of the seven replay days. **5 mm was the coarsest absolute optical range precision tested that passed all seven days using spacecraft alone at 120 s clock updates.** This is a target for further study. The experiment does not establish a hardware capability, a sharp threshold or an operational navigation guarantee.

Daily results for spacecraft-only ranging at 120 s updates, with pass counts for both schedules and network choices, are below. Each day has eight paired noise trials. A pass requires a 3D fix within 1 cm on at least 95% of scheduled samples, and separately on at least 95% of the reference samples with an archived spacecraft in the fix. Missing fixes count against success. Position P95 uses valid fixes only.

| Assumed absolute range σ | Daily 3D P95, spacecraft only at 120 s | Daily share within 1 cm | Spacecraft days passing at 120 s / 300 s | Earth-assisted days passing at 120 s / 300 s |
|---|---:|---:|---:|---:|
| Ka radio, 50 mm | 13.06–14.52 mm | 86.31–89.55% | 0 / 0 | 0 / 0 |
| Optical code, 20 mm | 11.76–12.51 mm | 90.30–91.86% | 0 / 0 | 0 / 0 |
| Optical, 5 mm | 9.22–9.62 mm | 95.60–96.25% | 7 / 0 | 7 / 0 |
| Optical, 1 mm | 7.95–8.47 mm | 97.23–97.96% | 7 / 4 | 7 / 5 |
| Custom optical, 0.5 mm | 7.83–8.31 mm | 97.42–98.21% | 7 / 6 | 7 / 6 |
| Optical, 0.1 mm | 7.72–8.17 mm | 97.64–98.36% | 7 / 6 | 7 / 7 |

At 120 s the untracked control yielded only 79.92–84.27% within 1 cm. Removing orbit errors entirely yielded 99.92–99.96%. At 300 s no spacecraft-only technology passed every day. The largest improvement from faster updates reflects an interaction between relativity prediction, clock drift and the age of orbit information. The paired schedules change all three, so the difference cannot be attributed to gravity alone.

## Technology evidence

* [Analysis of BDS inter-satellite link ranging performance](https://www.sciencedirect.com/science/article/abs/pii/S0273117724001662) reports better than 5 cm ranging in Earth orbit. We use a 50 mm measurement scale for a radio comparison.
* [Experimental end-to-end demonstration of intersatellite absolute ranging for LISA](https://doi.org/10.1103/PhysRevApplied.22.054020) reports a 2.0–8.1 cm result for one laboratory processing scheme after calibration and ambiguity resolution. The 20 mm simulation takes the favorable endpoint.
* [Absolute ranging over 113 km with nanometer precision](https://doi.org/10.1093/nsr/nwaf352) motivates exploration of two-way dual-comb designs. A terrestrial experiment cannot certify a moving lunar constellation over thousands of kilometers. The millimeter and submillimeter cases are engineering assumptions.
* These studies report different metrics. Treating them as Gaussian one-way-equivalent range scales is a sensitivity test. No interferometric range change, fractional frequency stability or range-rate precision has been substituted for absolute range accuracy.

## Network model

The simulation reuses [the joint orbit filter](afs-ranging.md) and [the receiver and clock model](afs-noise.md). Spacecraft-only rows use only inter-satellite observations. Earth-assisted rows add simulated radio and laser measurements from Earth. No lunar surface laser measurement enters either set. A lunar surface receiver remains the navigation user. The standard comparison remains available for reproducing earlier lunar-anchor scenarios.

* The experiment uses archived LRO and GRAIL A/B orbits plus 24 simulated transmitters. Clock updates carry phase and frequency at 120 or 300 s. Tracking occurs every 60 s. Geometry is sampled every 10 s over each April 1–7, 2012 UTC day. The station is at 89.5° S, 35° E, with a 5° mask. Default seed 1701, eight trials per day, 12 s mean delivery delay, 3 s jitter, 1% message loss and 3,600 s expiry are shared across the designs.
* This is the experimental starting design. It assumes a 4 mm per-axis independent orbit prior, a 1 mm per-axis common translation, 1 ps clock synchronization, 10⁻¹⁴ white frequency Allan deviation at 1 s, 0.5 mm zenith tracking error and 0.2 mm multipath. Neither orbit prior is established by this study. The baseline and precision buttons allow less optimistic inputs.
* The common translation is a stochastic offset shared by every satellite relative to the lunar frame. It has the same five-hour correlation time as the independent errors. The filter adds the corresponding cross-spacecraft covariance at initialization and propagation. Relative ranges alone cannot observe this translation. Spacecraft-only results depend on prior absolute frame knowledge. Earth support adds absolute sightlines with 1 m radio, 25 mm laser and 35% laser return probability.
* Ka-band ranges use all unobstructed candidate pairs. Optical ranging allows four terminals per satellite, 15,000 km reach, 60 s acquisition and 90% return probability. Existing locks get priority over shorter new pairs. Either end can run out of terminals. Occultation breaks lock. A missing optical observation while pointed leaves lock intact. The same optical schedule is used for all optical cases.
* Crosslink noise is paired across designs. Each link also has a persistent Gaussian range bias at 10% of its nominal scale and an independent 0.25 mm calibration floor. Biases are unestimated. The model assumes resolved ranges and neglects cycle slips, finite processing costs, detailed optical power budgets, pointing jitter and time-varying terminal calibration. Trials share geometry and an optical pass schedule. Daily percentages are conditional samples, not confidence limits or redshift detections.

## Public LRO data and gravitational effects

The [NASA PDS product record](https://naif.jpl.nasa.gov/pub/naif/pds/data/lro-l-spice-6-v1.0/lrosp_1000/data/spk/lrorg_2012076_2012169_v01.lbl) identifies the [LRO orbit kernel](https://naif.jpl.nasa.gov/pub/naif/pds/data/lro-l-spice-6-v1.0/lrosp_1000/data/spk/lrorg_2012076_2012169_v01.bsp) produced by GSFC. It covers March 16 through June 17, 2012. The pinned experiment uses seven days of 30-second CSPICE states, interpolated to the integration grid. The wider flight-data laboratory can retrieve other archived LRO orbits.

The LRO gravity CSV reports altitude, potential at LRO and the station, the gravitational and velocity contributions to relative clock time, and the change in the gravity term between GRGM1200A through degree 180 and a spherical Moon. The same path, station rotation, tidal environment and transmission-time adjustment are used for both models. Peak absolute daily differences ranged from 287 to 361 ps. The April 1 result of 287.14 ps corresponds to 86.08 mm of one-way light travel. This is a model sensitivity, not a measured clock offset or a 3D positioning error. No flight AFS observations enter this test.

## Verification and export

Run `node research/afs-space-week.cjs > daily.csv` for both update schedules or append 120 or 300 before redirection to select one. The CSV contains 196 results, including both controls. Run `node afs-space-test.cjs` to check the no-lunar constraint, optical acquisition, terminal conflicts, matched designs, common translation and gravity data.

Technology CSV includes observation counts by source. LRO gravity CSV retains per-epoch signed terms. Full JSON includes the inputs, orbit source, technology sweep, individual trial rates and prior laboratory outputs. Saved studies pin the comparison mode and inputs.
