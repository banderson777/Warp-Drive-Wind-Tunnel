# Checking lunar gravity with LRO tracking

[Open the validation laboratory](https://gravitational-research-platform.ben-anderson534104.chatgpt.site/?lab=flight&source=lrocheck&v=85#afs-tx) · [Tracking results](lro-summary.csv) · [AFS sensitivity](lro-stress.csv)

## What the observations support

On 2 April 2012 the Dongara radio station and Yarragadee laser station tracked LRO during three overlapping windows. We compare the later observations in each window with predictions calibrated on earlier measurements. The two instruments favor an orbit propagated with lunar gravity harmonics over a spherical Moon in all three windows. The tests share an initial state from a reconstructed orbit that may incorporate these observations. They therefore provide a check against withheld measurements within our analysis, with no guarantee of independence from NASA's orbit fit.

| Held-out channel | Bins | Spherical Moon RMS | GRGM1200A through degree 180 RMS | Reconstructed SPICE RMS |
| --- | ---: | ---: | ---: | ---: |
| Radio | 129 | 374.39 m | 7.861 m | 5.322 m |
| Laser | 178 | 194.92 m | 2.445 m | 3.516 m |
| Laser minus radio | 109 | 1.694 m | 1.343 m | 1.337 m |

Each column includes its own fit on the calibration subset. The metric is range-equivalent scatter about these predictions. It does not measure absolute orbit accuracy. A low residual can also reflect cancellation of errors. In particular, the paired channel reuses both instruments.

Holding the reconstructed trajectory fixed, including lunar gravitational clock rate changes paired RMS from 1.625 m to 1.337 m. After projecting out clock offset, frequency and an unknown coefficient of the modeled kinetic contribution, the predicted lunar signature has RMS 15.81 mm (about 53 ps) and the remaining residual has RMS 917 mm. The records cannot independently establish a gravitational redshift detection. Samples share systematic errors and time correlations. RMS ratios are not statistical significances.

## Reproduce the analysis

From the repository root, Node can run the entire default comparison on the bundled reductions offline. Supply an existing output directory.

```sh
node lro-validation-test.cjs
node research/lro-compare.cjs .
```

The four CSV files contain counts, individual reduced bins, held-out metrics and sensitivity results. Pass 0 pools all selected test bins, weighted equally by bin. Blank cells mean unavailable or inapplicable. The app also exports JSON with input settings, file URLs and SHA-256 digests, trajectories, summary, residuals and all navigation comparisons. Notebook replay retains the settings and seed.

To rebuild the reductions, install NumPy and SpiceyPy in a Python environment. Use a separate cache folder. The fetch step downloads 32 tracking files and four kernels, reusing files already present. Compare the generated source hashes with the distributed manifest in [lro-rss-data.js](../dist/lro-rss-data.js) before interpreting differences.

```sh
python research/lro-tracking.py CACHE --fetch
node research/lro-tracking.cjs CACHE
node lro-validation-test.cjs
node research/lro-compare.cjs .
```

## From tracking records to observables

1. The [PDS tracking collection](https://pds.nasa.gov/ds-view/pds/viewProfile.jsp?dsid=LRO-L-RSS-1-TRACKING-V1.0) provides [radio and laser tracking](https://pds-geosciences.wustl.edu/missions/lro/rss.htm). Use the 29 UTDF files listed in [the ingestion script](lro-tracking.py), day 093, pad 103. Decode 75-byte records following [the interface specification, table 4-24](https://pds-geosciences.wustl.edu/lro/lro-l-rss-1-tracking-v1/lrors_0001/document/lrogs_ext_icd.pdf). Check the record, station and range flags. Of 1,410 records, 910 supply usable two-way delays in increments of 1/256 ns. Halve the observed minus calculated round-trip time and multiply by c.
2. Use all 12,834 type 10 records in the three station 7090 full-rate files. The ground epoch is UTC and the spacecraft receive epoch uses LRO mission elapsed time. Follow the [LOLA timing description](https://pgda.gsfc.nasa.gov/products/55). The observed time difference includes a large arbitrary clock offset. Subtract the computed flight time with the varying TDB minus UTC term and convert to meters. The resulting laser observed_m is a clock-bearing excess and cannot serve as an absolute distance.
3. Use the [LRO reconstructed SPK](https://naif.jpl.nasa.gov/pub/naif/pds/data/lro-l-spice-6-v1.0/lrosp_1000/data/spk/lrorg_2012076_2012169_v01.lbl), DE440s, Earth orientation and leap seconds. Rotate fixed [radio](https://pds-geosciences.wustl.edu/lro/lro-l-rss-1-tracking-v1/lrors_0001/document/lrors_arch_sis.pdf) and [laser](https://ilrs.dgfi.tum.de/network/stations/active/YARL_station_info.html) coordinates into J2000. Iterate each leg four times in barycentric coordinates, including leading solar, terrestrial and lunar Shapiro delays and an approximate 2.3 m zenith atmosphere mapped by inverse sine of elevation with a denominator floor of 0.1. Station motion beyond Earth rotation, local meteorology, dispersive delay, antenna offsets, hardware and transponder calibration can leave substantial residuals.
4. Take componentwise medians within 15 s bins at the spacecraft event. Times are elapsed TDB seconds from UTC midnight, plotted as approximate UTC. Require at least five laser records by default. Pair within a bin only. Subtract the radio excess from the laser excess to suppress common range error. Differences in time and viewing direction remain.
5. [Propagate](lro-tracking.cjs) the same Moon-centered initial state per pass with a 5 s RK4 step, once with the monopole and once with [GRGM1200A](https://pgda.gsfc.nasa.gov/products/50) through degree 180. Include the same differential Earth and Sun tides in both. Interpolate displacement from SPICE and project on the laser line of sight or the mean of the two radio legs. These first-order corrections use the reference light paths. No later orbit states are assimilated into either propagation.
6. For the laser clock integrate the leading proper-time rate relative to barycentric time along the reconstructed trajectory. In range units the integrand is (negative lunar potential energy per mass plus negative Earth and Sun potentials minus half the squared barycentric speed) divided by c. Constant time-scale rate differences are absorbed by the clock fit. This differs from the lunar surface reference used in the AFS simulation. The dynamics comparison keeps the same clock correction. The clock comparison varies only the lunar term.
7. [Fit](../dist/lro-validation.js) the earliest 60% of each pass and channel, rounding down. Radio fits an offset. Laser and paired channels fit an offset and linear drift, optionally curvature. Use the remaining bins to score all models. The conditional test includes integrated kinetic time as an extra nuisance regressor for both signal and residual. Changing the split or fit after viewing results is exploratory.

## How the AFS test works

The receiver at 15° N, 35° E was selected to include LRO visibility in two passes. This location does not represent global coverage. The [spacecraft ranging model](afs-space.md) uses LRO and GRAIL ephemerides plus 24 simulated relays. The default experiment uses eight seeded trials, 120 s updates, a 5° mask, 5 mm optical crosslink noise, 4 mm independent and 1 mm common orbit uncertainty per axis, 1 ps synchronization uncertainty and 0.5 mm zenith tracking noise. The custom spacecraft-only row excludes Earth and lunar surface ranging.

* Over the full day, 80.43% of scheduled fixes fell within 1 cm. Valid 3D P95 was 15.40 mm. This misses the target of at least 95% within 1 cm.
* In 44 of 109 paired test bins, LRO was visible with solvable geometry. Over those 352 trial observations, nominal 3D P95 was 12.18 mm. Adding the signed paired SPICE residual as a hypothetical LRO pseudorange error increased it to 0.934 m.
* The second experiment repeats the perturbation on every visible link separately. It weights epochs by visible link count. Both tests apply the position rows of the geometry pseudoinverse at the nearest 10 s epoch, holding the simulated tracking filter, clock and error realization fixed. Percentages include unavailable updates as misses within eligible geometry.

The LRO observations include Earth path and instrument errors that need not occur on an AFS link. The injection is a sensitivity experiment, not an estimate of actual AFS performance. A flight claim would require independently calibrated clocks, independent orbit truth, station and propagation calibration, and contemporaneous AFS observations with known receiver coordinates.
