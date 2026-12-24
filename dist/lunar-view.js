'use strict';
const LunarView=(()=>{
 const L=Lunar,P=LunarPlot,$=id=>document.getElementById('lun-'+id),fmt=P.fmt;
 const add=(parent,tag,t='')=>{const n=document.createElement(tag);n.textContent=t;parent.append(n);return n;};
 const tabs={atlas:'Time atlas',clock:'Atomic clocks',signal:'AFS signal',nav:'Navigation',transfer:'Time transfer',validation:'Validation'};
 const papers=[
 ['LunaNet AFS · Volume A v1','https://www.nasa.gov/wp-content/uploads/2025/02/lunanet-signal-in-space-recommended-standard-augmented-forward-signal-vol-a.pdf','See §§2.2–2.3 and appendices C and D for timing errors and primary codes.'],
 ['LANS interoperability demonstration','https://ntrs.nasa.gov/citations/20250009447','Reference clocks, multi-provider ranging and lunar positioning. Compare §5.2 with this simplified solver.'],
 ['Lunar time in general relativity','https://arxiv.org/abs/2407.04862','Coordinate transformations and the periodic terms in Table 2.'],
 ['Lunar Reference Timescale','https://arxiv.org/abs/2507.21597','Compare a clock on the lunar surface with a reference timescale.'],
 ['High-precision relativistic timescales for cislunar navigation','https://arxiv.org/abs/2507.22145','Requirements for high-precision timing between reference frames.'],
 ['Estimating clock rates on the Moon','https://doi.org/10.3847/1538-3881/ad643a','Relativistic comparison of lunar and terrestrial clocks.'],
 ['GRAIL · GRGM900C','https://doi.org/10.1002/2014GL060027','The full lunar gravity solution extends to degree 900. This lab retains degrees 2–64.'],
 ['AFS performance assessment','https://ntrs.nasa.gov/citations/20260003089','Data and pilot components, spreading code performance and design development.'],
 ['GRAIL science data timing','https://pds-geosciences.wustl.edu/grail/grail-l-lgrs-2-edr-v1/grail_0001/document/grail_timing.pdf','Mission clock calibration and measurement timing.'],
 ['LunaNet Interoperability Specification v5','https://www.nasa.gov/wp-content/uploads/2025/02/lunanet-interoperability-specification-v5-baseline.pdf','Signal architecture, navigation service and provider interfaces.'],
 ['NIST · Coordinate time on the Moon','https://www.nist.gov/publications/relativistic-framework-establish-coordinate-time-moon-and-beyond','Reference systems for lunar timekeeping.'],
 ['NASA · Lunar tidal response','https://pgda.gsfc.nasa.gov/products/96','Measured lunar deformation. Direct external tides in this lab omit the elastic response.']
 ];
 const descriptions={
  atlas:'Compare four clocks across the Moon. Click the map to place the comparison site, then change the displayed quantity.',
  clock:'Test a free-running clock against station A. Change its stability, aging or synchronization interval.',
  signal:'Track one simulated pass. Inspect Doppler and delay, then search a noisy 2 ms primary-code epoch for the correlation peak.',
  nav:'Estimate position, velocity and time from synthetic ranges and range rates. Compare corrected and uncorrected fixes.',
  transfer:'Compare a lunar clock with Terrestrial Time and estimate its offset using two-way Earth–Moon timing.',
  validation:'Import clock differences and uncertainties. Compare measurements with the selected prediction at matching elapsed times.'
 };
 const purpose={landing:'Descend to the lunar south pole. The uneven, synthetic horizon rises as the lander approaches the surface.',
  mascon:'Fly across Mare Crisium. Compare the perturbed path with a spherical orbit, then enable the orbit correction.',
  regional:'Compare stations for a week with daily synchronization. Set the interval to zero to test holdover.',
  interop:'Compare five hypothetical links from three providers. Enable system-time corrections to remove their offsets.',
  failure:'Gravity corrections start disabled. Restore them to isolate the timing and positioning effect.',
  optimize:'Compare 12 arrangements over the same time span. Rank by fix availability, then mean position dilution.'};
 const notes={
  atlas:'At each station we integrate (Φ − v²/2) / c² relative to A by the trapezoidal rule. Here Φ is negative. The map uses A’s height everywhere. It shows the instantaneous rate at the selected epoch, or its constant-rate projection over the chosen duration. The station chart integrates changing rates and uses each station’s own height. Holdover is the time to reach the chosen timing tolerance at constant rate. Map colors saturate at the 2nd and 98th percentiles.',
  clock:'The comparison clock adds an initial phase offset, constant frequency bias, linear aging and seeded white frequency noise to the predicted proper-time difference. Noise is the fractional Allan deviation at one second. Phase resets at each synchronization, while frequency bias and aging continue. The stability table uses overlapping two-sample Allan deviation on frequency samples, excluding phase jumps. White FM is an idealization. No vendor clock is calibrated here.',
  signal:'The orbiter passes approximately eastward near station A at mid-pass in the spherical reference orbit. A fourth-order Runge–Kutta integration optionally includes the gradient of the rotating GRGM900C field. Orbital error is relative to a matched spherical path. Clock drift integrates gravitational and speed terms separately. SISE proxy combines the 3D orbit error and transmission timing error in quadrature. The residual compares the measured pseudorange to the spherical range prediction, or to the integrated range with orbit correction enabled. Travel time is instantaneous range divided by c. No light-time iteration, refraction or relativistic path delay is applied.',
  nav:'The constellation uses synthetic circular orbits in multiple planes or a cluster over the south pole. Altitudes vary by ±9% among three provider labels. No actual mission ephemerides are implied. Range bias is receiver clock minus transmitter clock times c, plus residual orbit projection and seeded noise. Relativity uses a constant rate per link at each sampled height. The orbit-error injection is a 3 m radial sinusoid. Range-rate noise scales as range noise divided by 60 seconds. A linearized equal-weight solver fits east, north, up and clock bias, and separately velocity and clock drift. At least four independent visible links are required. PDOP measures geometry amplification. No terrain database or dynamic filter is applied.',
  transfer:'All differences start at the selected epoch. We use mean rates TT − TCG = −60.2147 µs/day and TCL − TCG = −1.4769 µs/day plus eight optional periodic terms (Table 2, Lunar Time in General Relativity). We add the local proper-time rate to TCL. Two-way offset is half the forward minus reverse timestamp differences after turnaround removal. The path model freezes center-to-center separation at each epoch and splits the imposed asymmetry evenly. UTC labels the start only. These elapsed-time estimates omit station motion on the light path, leap-second conversion, full ephemeris integrals and operational LRT realization.',
  validation:'The model is linearly interpolated between 97 samples. For resetting clocks use sample-aligned measurements around discontinuities. Residual = observation − prediction. We report the unweighted RMS, weighted bias using 1/σ², its uncertainty for independent errors and reduced χ² after fitting one bias. A single measurement has no residual degrees of freedom. Synthetic observations include a 0.12 ns bias and 0.18 ns Gaussian noise.'
 };
 const fields={
  days:'Duration · Earth days',degree:'Harmonic degree',tolerance:'Maximum drift · ns',tides:'Earth and Sun tides',frequency:'Frequency bias · 10⁻¹²',aging:'Aging · 10⁻¹²/day',noise:'White FM at 1 s · 10⁻¹²',bias:'Clock offset · ns',sync:'Resync every h · 0 off',seed:'Noise seed',
  orbit:'Orbit altitude · km',minutes:'Pass length · min',cn0:'C/N₀ · dB-Hz',tx:'Transmitter bias · ns',group:'Group delay · ns',residualHz:'Residual Doppler · Hz',chip:'Injected delay · chips',symbol:'AFS-I data bit',count:'Number of nodes',alt:'Mean altitude · km',tilt:'Inclination · degrees',mask:'Elevation mask · °',navHours:'Duration · hours',sigma:'Range noise σ · m',usa:'NASA offset · ns',esa:'ESA offset · ns',jaxa:'JAXA offset · ns',descent:'Starting height · km',terrain:'Horizon relief · °',phase:'Phase angle · °',asym:'Path asymmetry · ns',turn:'Turnaround · ms',
  gravity:'Correct gravity',motion:'Correct clock motion',ephemeris:'Correct orbit error',sys:'Correct provider offsets',perturb:'Include lunar harmonics in orbit',periodic:'Include periodic terms',
  layer:'Map layer',component:'Channel',layout:'Configuration',compare:'Prediction',target:'Comparison site'
 };
 const choices={layer:P.layers,component:{I:'AFS-I · data',Q:'AFS-Q · pilot'},layout:{walker:'Distributed planes',polar:'South polar cluster'},compare:{regional:'Station minus A · ns',clock:'Simulated clock · ns',transfer:'Lunar minus TT · ns'},target:{1:'B',2:'C',3:'D'}};
 const series={
  atlas:[['Relative clock offset · ns','B_ns','C_ns','D_ns'],['Selected clock rate · ns/day','rate_ns_day'],['Equivalent range · m','range_m'],['Tidal potential difference · J/kg','tidal_phi_difference_J_kg']],
  clock:[['Clock offset · ns','clock_ns','delta_ns'],['Fractional frequency','fractional_frequency'],['Noise uncertainty · ns','noise_sigma_ns']],
  signal:[['Range residual · m','residual_m'],['Clock terms · ns','gravity_ns','motion_ns','clock_ns'],['Orbit departure · m','orbit_m','los_orbit_m'],['Doppler · Hz','doppler_Hz'],['Clock frequency shift · Hz','relativistic_Hz'],['Propagation time · ms','geometric_delay_ms'],['SISE proxy · m','SISE_pos_m'],['Elevation · °','elevation_deg']],
  nav:[['3D error · m','position_m','corrected_m','uncorrected_m'],['Visible nodes','visible'],['Dilution of precision','pdop','tdop'],['Clock estimate · ns','clock_ns'],['Velocity error · m/s','velocity_m_s'],['ENU error · m','east_m','north_m','up_m'],['Clock drift · ns/s','drift_ns_s']],
  transfer:[['Time from TT · µs','lunar_minus_TT_us','TCL_minus_TT_us'],['Clock minus TCL · µs','proper_minus_TCL_us'],['Periodic contribution · µs','periodic_us'],['One-way delay · s','one_way_s'],['Round trip · s','round_trip_s'],['Two-way residual · ns','residual_ns']],
  validation:[['Residual · ns','residual_ns'],['Observation and prediction · ns','observed_ns','model_ns'],['Standardized residual','z']]
 };
 let s=L.defaults(),out=null,metric=[],frameJob=0,timer=0,invalid=false,chartIndex=0,previousKey='',savedSamples=[];
 const iso=ms=>new Date(ms).toISOString().slice(0,19),txt=(k,v)=>$(k).textContent=v;
 const files=['csv','extra','json','save','share'];
 function stop(){clearTimeout(timer);timer=0;txt('play','Play');}
 function warn(message=''){
  invalid=!!message;txt('error',message);for(const k of files)$(k).disabled=invalid;
  if(invalid){stop();txt('status','Showing the previous valid run. Fix the highlighted inputs before saving.');}
  else txt('status','');
 }
 function section(title,keys,open=true){
  const box=add($('settings'),'details');box.open=open;add(box,'summary',title);
  const grid=add(box,'div');grid.className='lun-grid';
  for(const key of keys){
    const label=add(grid,'label',fields[key]||({lat:'Lat · °N',lon:'Lon · °E',height:'Height · km'})[key.replace(/[BCD]$/,'')]||'Start · UTC');
    const input=add(label,choices[key]?'select':'input');input.id='lun-'+key;
    if(choices[key]){
      for(const [v,t] of Object.entries(choices[key]))input.add(new Option(t,v));
      label.className='wide';
    }else if(typeof s[key]==='boolean'){
      input.type='checkbox';input.checked=s[key];label.className='wide check';label.prepend(input);
    }else if(key==='ms'){
      input.type='datetime-local';input.min='1900-01-01T00:00';input.max='2100-12-31T23:59:59';input.step=1;label.className='wide';
    }else{
      const [min,max,n]=L.limits[key];input.type='number';input.min=min;input.max=max;input.step=n||'any';input.title=min+' to '+max;
    }
    input.required=input.type!=='checkbox';input.value=key==='ms'?iso(s.ms):s[key];
    input.oninput=()=>{
      stop();
      const next={...s};
      for(const el of $('settings').querySelectorAll('input,select')){
        const k=el.id.slice(4);
        if(!el.validity.valid)return warn('Check '+(fields[k]||k)+' '+el.validationMessage);
        next[k]=k==='ms'?Date.parse(el.value+'Z'):el.type==='checkbox'?el.checked:el.type==='number'||k==='target'?Number(el.value):el.value;
      }
      try{L.validate(next);s=next;warn();if(key==='compare')setup();else if(['layout','component'].includes(key))controls();schedule();}
      catch(e){warn(e.message);}
    };
  }
 }
 function controls(){
  $('settings').replaceChildren();const p=s.panel;
  const is=k=>p===k||p==='validation'&&s.compare===k;
  if(p==='validation')section('Reference model',['compare']);
  if(p==='nav'){
    section('Constellation',['layout','count','alt',...(s.layout==='walker'?['tilt']:[]),'phase','mask','navHours',...(s.scenario==='landing'?['descent','terrain']:[])]);
    section('Apply corrections',['gravity','motion','ephemeris','sys']);
    section('Timing and noise',['usa','esa','jaxa','bias','sigma','seed']);
  }else if(p==='signal'){
    section('Signal and pass',['component','orbit','minutes','mask','degree','perturb']);
    section('Apply corrections',['gravity','motion','ephemeris']);
    section('Acquisition',['cn0','chip','residualHz','tx','group','seed',...(s.component==='I'?['symbol']:[])]);
  }else{
    section('Timing model',['ms','days','degree',...(p==='atlas'?['layer','tolerance']:[]),...(!is('transfer')?['target']:[]),'tides']);
    if(is('clock'))section('Oscillator',['bias','frequency','aging','noise','sync','seed']);
    if(is('transfer'))section('Time link',['bias','asym','turn','periodic']);
  }
  section('Station A',['lat','lon','height']);
  if(!['signal','nav'].includes(p)&&!is('transfer'))for(const k of ['B','C','D'])section('Station '+k,['lat'+k,'lon'+k,'height'+k],s.target===L.sites.indexOf(k));
  $('imports').hidden=p!=='validation';txt('source',s.samples.length?s.samples.length+' measured rows. Included in saved and shared copies.':'Using generated data.');
 }
 function setup(){
  const p=s.panel;
  for(const k in tabs)$(k).setAttribute('aria-pressed',p===k);
  $('scenario').value=s.scenario;
  txt('purpose',s.scenario==='custom'?descriptions[p]:purpose[s.scenario]);
  byId('rf-pass').hidden=p!=='signal';txt('title',L.panels[p]);txt('type',p==='validation'&&s.samples.length?'Imported data':'Model study');
  $('series').replaceChildren();series[p].forEach(([name],i)=>$('series').add(new Option(name,i)));
  chartIndex=series[p][s.plot]?s.plot:0;$('series').value=chartIndex;controls();$('maparea').hidden=!['atlas','signal','nav'].includes(p);$('player').hidden=p==='validation';
  txt('extra',({atlas:'Map CSV',clock:'Stability CSV',signal:'Baseband CSV',nav:'Link CSV',transfer:'',validation:''})[p]);
  $('extra').hidden=['transfer','validation'].includes(p);
  const box=$('notes');box.replaceChildren();
  for(const note of [notes[p],...(p==='validation'?[notes[s.compare==='regional'?'atlas':s.compare]]:[]),
    ...(['signal','nav'].includes(p)?['These are research approximations. The provider labels, orbit arrangements and clock errors are synthetic. The UTC epoch is not used for these relative tracks. No operational LRT conversion or compliance test is implied.']:[]),
    ...(p==='signal'?['LSIS Volume A v1 defines a 2492.028 MHz carrier. AFS-I uses 1.023 Mchip/s with a 500 symbol/s data channel and AFS-Q uses 5.115 Mchip/s. We generate PRN 1 with the published primary-code parameters, including the provisional Q assignment. After coarse tracking removes predicted delay, whole-chip residuals and Doppler, we inject a code offset plus the fractional residual and search ±16 chips and ±2 kHz in 250 Hz steps. One complex sample per chip, rectangular-chip averaging and white Gaussian noise are assumed. The strongest bin can be wrong. AFS-I carries one test bit. No tiered pilot, message decoding or RF front end is modeled.']:[]),
    'Stations use planetocentric latitude, east longitude and height above the 1,738 km reference sphere. Negative potential includes GRGM900C through the chosen degree. Rotation uses 27.32166 days. No measured terrain is included. In the time labs the external tide is the degree-two differential potential of Earth and Sun from Astronomy Engine in an approximate lunar body frame. Elastic response, clock transport and higher-order terms are omitted.']){
      add(box,'p',note);
  }
 }
 function table(title,head,rows,action){
  const section=add($('tables'),'section');add(section,'h4',title);
  const div=add(section,'div'),t=add(div,'table'),tr=add(t,'tr');
  for(const h of head)add(tr,'th',h);
  rows.forEach((row,i)=>{
    const line=add(t,'tr');for(const v of row)add(line,'td',typeof v==='number'?fmt(v,6):v??'—');
    if(action)add(add(line,'td'),'button','Use').onclick=()=>action(i);
  });
 }
 function report(){
  const p=s.panel,last=out.rows.at(-1),now=out.rows[s.frame]||last,f=(x,u,n=5)=>x==null?'No fix':fmt(x,n)+' '+u;
  let guide='',current='';
  $('tables').replaceChildren();$('map').setAttribute('aria-label',L.panels[p]);
  if(p==='atlas'||p==='clock'){
    const n=L.sites[s.target],limit=Math.abs(last.rate_ns_day);
    metric=p==='atlas'?[['Clock '+n+' − A',f(last.delta_ns,'ns')],['One-way equivalent',f(last.range_m,'m')],['Holdover at end rate',limit<1e-11?'Unbounded':f(24*s.tolerance/limit,'h')]]:
    [['Final clock offset',f(last.clock_ns,'ns')],['White FM uncertainty',f(last.noise_sigma_ns,'ns')],['Resyncs',last.resets]];
    if(p==='atlas')guide='Select a point to move '+n+'. West is left, north is up. The map uses A’s height ('+s.height+' km). The time series uses the four individual heights.';
    else{
      guide='Clock '+n+' relative to A. Set resync to 0 for continuous holdover. Offsets reset at synchronization, frequency errors continue.';
      table('Frequency stability',['Averaging time · s','Allan deviation','White FM model'],out.stability.map(z=>Object.values(z)));
    }
    current='At this sample · '+n+' − A '+f(now.delta_ns,'ns')+' · '+f(now.rate_ns_day,'ns/day')+' · '+(p==='atlas'?'External ΔΦ '+f(now.tidal_phi_difference_J_kg,'J/kg'):'Oscillator reading '+f(now.clock_ns,'ns'));
    table('Station comparison at end of run',['Site','°N','°E','Height · km','Static Φ · J/kg','g · m/s²','Offset · ns'],out.stations.map((a,i)=>[L.sites[i],a.lat,a.lon,a.height,fmt(a.phi,10),a.g,i?last[L.sites[i]+'_ns']:0]));
  }else if(p==='nav'){
    const z=out.stats;metric=[['Fix availability',f(z.coverage_pct,'%')],['Position RMS',f(z.rms_m,'m')],['Mean PDOP',z.mean_pdop==null?'No fix':fmt(z.mean_pdop)]];
    guide='Synthetic sky at station A. Zenith is centered. The dashed red line marks the horizon mask. Gray links are excluded. Gaps indicate no independent four-link solution.';
    current=now.visible+' visible · '+f(now.height_km,'km height')+(now.position_m==null?' · No fix. Lower the mask or add nodes.':' · 3D '+f(now.position_m,'m')+' · Velocity '+f(now.velocity_m_s,'m/s')+' · Clock '+f(now.clock_ns,'ns')+' · PDOP '+fmt(now.pdop));
    if(out.candidates.length)table('Candidate configurations · highest availability first',['Layout','Tilt °','Phase °','Fix %','PDOP','RMS · m','Apply'],out.candidates.map(c=>[c.layout,c.layout==='polar'?'—':c.tilt,c.phase,c.coverage_pct,c.mean_pdop,c.rms_m]),i=>{
      const {layout,tilt,phase}=out.candidates[i];restore({...s,layout,tilt,phase});
    });
    table('Links at selected time',['Node','Provider','Az °','El °','Range · m','Clock · ns','Bias · m','Used'],out.sky.map(v=>[v.id,v.provider,v.az_deg,v.elevation_deg,v.range_m,v.clock_residual_ns,v.bias_m,v.visible?'Yes':'No']));
  }else if(p==='signal'){
    const pk=out.peak;metric=[['Range residual',f(now.residual_m,'m')],['Clock offset',f(now.clock_ns,'ns')],['SISE proxy',f(now.SISE_pos_m,'m')]];
    guide='AFS-'+s.component+' · PRN 1 · 2 ms baseband search after coarse tracking. White outline marks the strongest cell. '+(now.visible?'Above the elevation mask.':'Below the mask. The bench signal remains available for testing.');
    current='Peak '+pk.delay_chips+' chips at '+pk.doppler_Hz+' Hz · '+fmt(out.chipRate/1e6,5)+' Mchip/s'+(s.component==='I'?' · Recovered bit '+pk.symbol:' · Pilot')+' · '+fmt(now.elevation_deg)+'° elevation';
    table('Modeled link · 2492.028 MHz',['Delay · ms','Doppler · Hz','Relativistic · Hz','Orbit error · m','Code shift · chips'],[[now.geometric_delay_ms,now.doppler_Hz,now.relativistic_Hz,now.orbit_m,now.code_shift_chips]]);
  }else if(p==='transfer'){
    metric=[['Final clock − TT',f(last.lunar_minus_TT_us,'µs',8)],['TCL − TT',f(last.TCL_minus_TT_us,'µs',8)],['Two-way error',f(last.residual_ns,'ns')]];
    guide='Elapsed-time model from the UTC start. TCL is Lunar Coordinate Time and TT is Terrestrial Time. The two-way estimate assumes equal forward and reverse delays.';
    current='One way '+f(now.one_way_s,'s',7)+' · Round trip '+f(now.round_trip_s,'s',7)+' · Estimated offset '+f(now.two_way_offset_us,'µs',9);
    table('Selected epoch',['TCL − TCG · µs','Periodic · µs','Proper − TCL · µs','Clock − TT · µs'],[[now.TCL_minus_TCG_us,now.periodic_us,now.proper_minus_TCL_us,now.lunar_minus_TT_us]]);
  }else{
    metric=[['Weighted bias',f(out.bias_ns,'ns')],['Residual RMS',f(out.rmse_ns,'ns')],['Reduced χ²',fmt(out.reduced_chi2)]];
    guide=(out.demo?'Generated test data. Import a CSV to analyze observations.':'Imported measurements. Data are included in exports and saved snapshots.')+' Reference · '+choices.compare[s.compare];
    current=out.rows.length+' rows · Bias standard error '+f(out.bias_se_ns,'ns')+' · '+out.rows.filter(v=>Math.abs(v.z)>3).length+' residuals above 3σ in magnitude.';
    table('Largest absolute standardized residuals',['Time · s','Observed · ns','Predicted · ns','Residual · ns','σ · ns','z'],out.rows.slice().sort((a,b)=>Math.abs(b.z)-Math.abs(a.z)).slice(0,10).map(v=>[v.time_s,v.observed_ns,v.model_ns,v.residual_ns,v.sigma_ns,v.z]));
  }
  txt('guide',guide);txt('current',current);
  $('metrics').replaceChildren();for(const [k,v] of metric)add(add($('metrics'),'div',k),'strong',v);
  $('frame').value=s.frame;txt('instant',fmt(now.time_s,7)+' s');$('frame').setAttribute('aria-valuetext',fmt(now.time_s,7)+' seconds');
 }
 function plots(){
  if(!$('maparea').hidden){
    const vals=({atlas:P.atlas,nav:P.sky,signal:P.acquisition})[s.panel]($('map'),s,out);
    $('scale').className=s.panel==='nav'?'sky':'';
    $('scale').replaceChildren();for(const t of vals)add($('scale'),'span',t);
  }
  const [title,...keys]=series[s.panel][chartIndex];txt('axis',title);
  P.chart($('chart'),out.rows,keys,s.panel==='validation'?-1:s.frame,s.panel==='validation');
  const names={position_m:'Selected settings',corrected_m:'All corrections',uncorrected_m:'Corrections off',clock_ns:'Clock',delta_ns:'Ideal difference',B_ns:'B − A',C_ns:'C − A',D_ns:'D − A'};
  $('legend').replaceChildren();
  keys.forEach((k,i)=>{const n=add($('legend'),'span',names[k]||k.replaceAll('_',' '));n.className='color'+i;});
 }
 function render(){
  frameJob=0;if($('lab').hidden||invalid)return;
  try{
    const key=JSON.stringify({...s,frame:['signal','nav'].includes(s.panel)?s.frame:0});
    if(previousKey!==key){out=L.run(s);previousKey=key;}
    report();plots();
  }catch(e){warn(e.message);}
 }
 function schedule(){if(!frameJob&&!$('lab').hidden)frameJob=requestAnimationFrame(render);}
 function restore(run){
  L.validate(run);stop();s=structuredClone(run);if(s.panel==='validation')savedSamples=s.samples;
  warn();setup();schedule();
 }
 function fresh(){
  if(invalid)throw Error('Check the current inputs first.');
  if(frameJob){cancelAnimationFrame(frameJob);render();}
  if(invalid||!out)throw Error('Recalculate before recording.');
 }
 function snapshot(){fresh();return structuredClone(s);}
 function record(){fresh();return [L.panels[s.panel],s.scenario==='custom'?'Custom study':L.scenarios[s.scenario][0],...metric.map(([k,v])=>k+' '+v)].join(' · ');}
 function step(i){s.frame=i;schedule();}
 function tick(){
  if(document.hidden||$('lab').hidden||invalid||s.frame>=96)return stop();
  step(s.frame+1);timer=setTimeout(tick,s.panel==='signal'?250:140);
 }
 for(const [k,t] of Object.entries(tabs)){
  const button=add($('tabs'),'button',t);button.id='lun-'+k;
  button.onclick=()=>{
    if(k===s.panel)return;
    const next={...s,panel:k,plot:0,scenario:'custom',samples:k==='validation'?savedSamples:[]};
    if(k==='validation'&&savedSamples.length)next.days=Math.max(next.days,savedSamples.at(-1)[0]/L.D);
    restore(next);
  };
 }
 for(const [k,[title]] of Object.entries(L.scenarios))$('scenario').add(new Option(title,k));
 $('scenario').onchange=()=>{
   const k=$('scenario').value;
   if(s.panel==='validation'&&s.samples.length&&k!=='custom'&&!confirm('Leave the imported measurements? Save or export them first to retain them after a reload.')){$('scenario').value=s.scenario;return;}
   restore(k==='custom'?{...s,scenario:'custom'}:L.preset(k));
 };
 $('reset').onclick=()=>restore(s.scenario==='custom'?{...L.defaults(s.panel),samples:s.samples,days:s.samples.length?Math.max(1,s.samples.at(-1)[0]/L.D):1}:L.preset(s.scenario));
 $('play').onclick=()=>{if(timer)return stop();if(invalid)return;if(s.frame===96)s.frame=0;txt('play','Pause');tick();};
 $('frame').oninput=()=>{stop();step(+$('frame').value);};
 $('series').onchange=()=>{s.plot=chartIndex=+$('series').value;schedule();};
 $('map').onclick=e=>{
   if(s.panel!=='atlas'||invalid)return;
   const rect=$('map').getBoundingClientRect(),k=L.sites[s.target];
   restore({...s,['lat'+k]:+((.5-(e.clientY-rect.top)/rect.height)*180).toFixed(3),['lon'+k]:+(((e.clientX-rect.left)/rect.width-.5)*360).toFixed(3)});
 };
 $('chart').onclick=e=>{
   if(s.panel==='validation')return;stop();step(Math.min(96,Math.max(0,Math.round(96*(e.offsetX-78)/($('chart').clientWidth-105)))));
 };
 $('link').onclick=()=>{
   const g=GravityView.snapshot();restore({...L.defaults(),...(g.body==='moon'?{lat:g.lat,lon:g.lon,height:g.height,degree:g.degree}:{})});
   $('mode').click();$('lab').scrollIntoView();
 };
 $('mode').addEventListener('click',schedule);
 new ResizeObserver(schedule).observe($('trend'));
 new MutationObserver(()=>{if($('lab').hidden)stop();}).observe($('lab'),{attributes:true,attributeFilter:['hidden']});
 byId('rn-open').addEventListener('click',stop);
 $('save').onclick=()=>{stop();byId('rn-open').click();};
 $('share').onclick=()=>{
   stop();fresh();
   if(Accounts.data&&Accounts.share){
     Accounts.share({title:L.panels[s.panel]+' · '+(s.scenario==='custom'?'Custom study':L.scenarios[s.scenario][0]),mode:'lun-mode',date:new Date().toISOString(),run:snapshot(),result:record(),notes:'',source:'',question:''});
   }else txt('status','Sign in to share with a research user ID. To keep this guest run, export Full results JSON first. A colleague can open it with Open results.');
 };
 const save=(name,text,type='text/csv')=>EHTView.download('lunar-'+s.panel+'-'+name,text,type);
 function csv(rows){const keys=Object.keys(rows[0]);return [keys.join(','),...rows.map(row=>keys.map(k=>row[k]??'').join(','))].join('\r\n');}
 $('csv').onclick=()=>{stop();fresh();save('series.csv',csv(out.rows));};
 $('extra').onclick=()=>{
   stop();fresh();
   if(s.panel==='atlas')save(s.layer+'.csv',csv(P.atlasRows()).replace('east_deg,value','east_deg,'+({rate:'rate_ns_day',drift:'drift_ns',range:'range_m',gravity:'g_m_s2',potential:'delta_phi_J_kg',tide:'tide_J_kg',sync:'hours'})[s.layer]));
   if(s.panel==='clock')save('stability.csv',csv(out.stability));
   if(s.panel==='signal')save('baseband.csv',csv(out.samples));
   if(s.panel==='nav')save('links.csv',csv(out.sky.map(({h,...l})=>l)));
 };
 $('json').onclick=()=>{
   stop();fresh();
   const report={format:'lunar-study-1',settings:snapshot(),summary:record(),model:Array.from($('notes').children,n=>n.textContent).join('\n'),results:out,papers};
   if(s.panel==='atlas')report.map={layer:P.layers[s.layer],grid:'360 × 181, 1 degree, north to south, west to east starting at −180°. Null means unlimited.',values:P.atlasRows().map(v=>typeof v.value==='number'?v.value:null)};
   save('results.json',JSON.stringify(report,null,2),'application/json');
 };
 $('load').onclick=()=>$('result-file').click();
 $('result-file').onchange=async e=>{
   const f=e.target.files[0];e.target.value='';if(!f)return;
   try{
     if(f.size>10000000)throw Error('Choose a results file below 10 MB.');
     const report=JSON.parse(await f.text());
     if(report.format!=='lunar-study-1')throw Error('Choose a lunar study JSON file.');
     L.validate(report.settings);restore(report.settings);txt('status','Settings restored. The lab recalculates results locally.');
   }catch(e){txt('status','Could not open results. '+e.message);}
 };
 $('file').onchange=async e=>{
   const f=e.target.files[0];e.target.value='';if(!f)return;
   try{
     if(f.size>150000)throw Error('Choose a CSV smaller than 150 KB.');
     const samples=L.parse(await f.text());
     if(s.panel!=='validation')return;
     restore({...s,days:Math.max(s.days,samples.at(-1)[0]/L.D),samples});
   }catch(e){txt('source','File rejected. '+e.message+' Previous data retained.');}
 };
 $('clear').onclick=()=>restore({...s,samples:[]});
 $('sample').onclick=()=>save('example.csv',csv(L.comparison({...s,samples:[]}).rows.map(({time_s,observed_ns,sigma_ns})=>({elapsed_s:time_s,observed_ns,sigma_ns}))));
 for(const [name,url,note] of papers){
   const box=add($('papers'),'article'),a=add(box,'a',name);a.href=url;a.target='_blank';a.rel='noopener';
   add(box,'p',note);add(box,'button','Cite in notebook').onclick=()=>{stop();ResearchNotebook.cite(name+' · '+url);};
 }
 restore(s);
 if(location.hash==='#lunar-pnt')$('lab').scrollIntoView();
 return {snapshot,restore,record};
})();
