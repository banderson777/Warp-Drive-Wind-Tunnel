# Warp Drive Wind Tunnel

An interactive browser laboratory for prescribed general-relativistic metrics. Open `dist/index.html` in a modern browser. The simulator runs locally without a build or package installation.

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

## Research notebook

Open **Research notebook** from the simulator workspace bar. Enter a title, question or hypothesis, results and limitations, and references. **Save new entry** records a timestamp and the active workspace. The notebook preserves prior entries when you revise a hypothesis. Expand a saved title to review its contents or remove it. You can undo the most recent removal in the current tab.

- **EHT observations** records both datasets, source revision, model parameters, probe position, view and camera. **Replay & open** recalculates the comparison from the bundled release and copies the text into the draft. The notebook displays an RMS summary computed from the recorded settings. Keep the separate comparison JSON when you need the numerical results as originally exported.
- **GW observations** records both detector IDs, data revision, conditioning choice, span, spectral window, probe sample, view and camera. Entries show probe amplitudes, strongest local frequency bins and eligible lag comparisons. Replay recomputes the plots and statistics from the bundled data. Export the analysis JSON for a separate numerical record.
- **Matched filtering** saves both recordings, reference or noise mode, injected waveform, timing and strength, search families and template choices, probe, view, camera and analysis revision. A saved entry shows the selected peaks and, for injections, the noise-only peaks and overlap. Replay recomputes from the matching bundled revision. Save the analysis JSON separately to preserve numerical outputs.
- **Wind tunnel** records the existing version 1 experiment snapshot including the two models, numerical settings, custom profiles, field and view. Replay uses the same validation and computation as **Open experiment**. Replaying a custom equation is session-local.
- **Detector network** captures the two search configurations, injected direction, camera, probe, threshold and trial count. Entries include recorded peaks, directions, slide counts and any completed recovery counts. Replay recomputes the maps and reruns a requested sweep, including one in progress when saved. A saved summary is a historical record. Use the JSON analysis export for complete numerical results.
- **Other simulator workspaces** support notes and a shortcut to the named workspace. Their individual data exports remain separate. Use the references field to identify those files. The notebook records the active workspace, so identify any separate Metric Lab or Shell experiment explicitly in the notes.

Entries use browser local storage for the current origin. There is no account synchronization or server upload. Opening a local file and opening the hosted simulator can use different storage. Private browsing, blocked storage, site-data clearing or switching devices can remove access. If storage fails, a warning indicates session-only operation. Export before leaving. Unsaved drafts are lost on reload.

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
