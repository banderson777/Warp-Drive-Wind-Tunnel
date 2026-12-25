'use strict';
const AFSCorrections=(()=>{
 const node=typeof module==='object',C=299792458,ps=C*1e-12;
 const reality=()=>node?require('./afs-reality'):AFSReality;
 const ranging=()=>node?require('./afs-ranging'):AFSRanging;
 const defaults={revision:1,day:1,hours:24,step:10,lat:-89.5,lon:35,mask:5,count:24,field:'grgm1200a',
  phase_ps:0,rate_e15:0,orbit_mm:0,interval:300,order:1};
 const intervals=[10,20,30,40,50,60,90,120,130,140,150,160,170,180,240,300,450,600,900,1200,1300,1400,1500,1600,1700,1800,2700,3600,5400,7200,10800,21600];
 const methods=['Phase only','Phase + rate','Phase + rate + drift'];
 function validate(p){
  const inRange=(k,a,b)=>Number.isFinite(p[k])&&p[k]>=a&&p[k]<=b;
  if(!p||Object.keys(p).some(k=>k!=='noise'&&k!=='tracking'&&k!=='space'&&k!=='validation'&&!Object.hasOwn(defaults,k))||p.revision!==1||!Number.isInteger(p.day)||!inRange('day',1,7)||
     ![6,12,24].includes(p.hours)||![5,10].includes(p.step)||p.hours*3600/p.step>12000||
     !inRange('lat',-90,90)||!inRange('lon',-180,180)||!inRange('mask',0,90)||![12,24,36].includes(p.count)||
     !['grgm1200a','grgm900c','sphere'].includes(p.field)||!inRange('phase_ps',0,1e6)||!inRange('rate_e15',0,1e6)||
     !inRange('orbit_mm',0,1e6)||!intervals.includes(p.interval)||![0,1,2].includes(p.order))
   throw Error('Check correction inputs. Use 6 or 12 hours for a 5-second integration step.');
  if(p.noise!==undefined)reality().validate(p.noise);
  if(p.tracking!==undefined){
   if(!p.noise)throw Error('Ranging requires navigation error simulation.');
   ranging().validate(p.tracking);
  }
  if(p.space!==undefined){
   if(p.tracking?.laser!=='earth')throw Error('Space ranging comparisons exclude lunar laser stations.');
   (node?require('./afs-space'):AFSSpace).validate(p.space);
  }
  if(p.validation!==undefined){
   if(!p.space||p.day!==2||p.hours!==24||p.step!==10)throw Error('LRO validation needs the April 2 UTC replay with spacecraft comparison enabled.');
   (node?require('./lro-validation'):LROValidation).validate(p.validation);
  }
  return p;
 }
 // Add this signed offset to the transmitting clock. Coefficients are in ps, ps/s and ps/s².
 function correct(k,age,order){
  return -(k.phase+(order?k.rate*age:0)+(order===2?.5*k.drift*age*age:0));
 }
 const peak=a=>a.reduce((m,x)=>Math.max(m,Math.abs(x)),0);
 function p95(a){
  if(!a.length)return null;
  const s=a.slice().sort((x,y)=>x-y);
  return s[Math.ceil(.95*s.length)-1];
 }
 function scenario(order,interval){
  return {order,interval,positions:[],hybrid:[],clocks:[],bounds:[],archive:[],archBound:0,
   margin:[Infinity,Infinity],freq:[Infinity,Infinity]};
 }
 const targets=[1,.01];
 const feasible=x=>x>=0?x:null;
 function summarize(s,config){
  const ok=s.hybrid.length>0;
  return {method:methods[s.order]||'Uncorrected',order:s.order,interval_s:s.interval,
   archive_peak_m:peak(s.archive),archive_bound_m:s.archBound,
   fix_p95_m:p95(s.positions),hybrid_p95_m:p95(s.hybrid),clock_p95_ps:p95(s.clocks),
   fix_peak_m:s.positions.length?peak(s.positions):null,fix_bound_m:s.bounds.length?peak(s.bounds):null,
   ...Object.fromEntries(targets.flatMap((goal,i)=>{
    const tag=i?'cm':'m',m=s.margin[i];
    return [[tag+'_pass',ok&&m>=0],[tag+'_max_phase_ps',ok?feasible(config.phase_ps+m/ps):null],
     [tag+'_max_los_mm',ok?feasible(config.orbit_mm+m*1000):null],[tag+'_max_rate_e15',ok?feasible(config.rate_e15+s.freq[i]):null]];
   }))};
 }
 async function run(config,notify=()=>{},compare){
  validate(config);
  const M=node?require('./afs-mission'):AFSMission,L=node?require('./lunar'):Lunar;
  const S=node?require('./afs-spice'):AFSSpice,R=node?require('./afs-reference'):AFSReference;
  const {day,hours,lat,lon,count,mask,step,field,order,interval}=config;
  const p=M.validate({...M.defaults,utc:Date.UTC(2012,3,day),hours,lat,lon,mask,count,step,
   orbitSource:'spice-all',spiceCache:'week',fieldModel:'grgm1200a',outage:0});
  const epochs=Array.from({length:hours*3600/step+1},(_,i)=>i*step);
  const data=await S.load(p,epochs),prop=M.propagate(p,1,data);
  const other={...p,harmonics:field!=='sphere',fieldModel:field==='sphere'?'legacy':field};
  const fieldAt=M.field(other),station=M.ground(other);
  const names=data.meta.targets.map(x=>x.name),n=names.length;
  const sphere={...p,harmonics:false,fieldModel:'legacy'};
  const sphericalField=M.field(sphere),sphericalSite=M.ground(sphere);
  let lastRate=0,sphericalPhase=0;
  const lroSeries=[];
  const geometry=[];
  const history=Array.from({length:n+count},()=>[]),traces=names.map(()=>[]),timeline=[];
  const cases=[scenario(-1,0),...methods.flatMap((_,j)=>intervals.map(dt=>scenario(j,dt)))];
  const selected=cases.find(s=>s.order===order&&s.interval===interval);
  let fixes=0,hybrid=0;
  for(const [i,t] of epochs.entries()){
   if(!(i%240))notify(Math.round(i*(config.noise?65:100)/epochs.length));
   const F=prop.advance(t),alt=field===p.fieldModel?null:station(fieldAt(t));
   const links=[...F.spice,...prop.states].map((y,j)=>{
    const archive=j<n,l=M.link(p,F,y,j+1,0,archive);
    const delay=l.range_km*1000/C;
    const rate=(l.gravity_rate_ns_day+l.motion_rate_ns_day)*1000/86400;
    const phase=(y[6]+y[7])*1000,truth=phase-rate*delay;
    let diff=0;
    if(alt){
     const d=[];M.derivative(y,alt,d,archive);
     diff=1000*(d[6]+d[7])-rate;
    }
    const prev=history[j][i-1],modelRate=rate+diff;
    const mismatch=i?prev.mismatch+.5*step*(prev.diff+diff):0;
    history[j].push({phase:phase+mismatch,rate:modelRate,drift:i?(modelRate-prev.rate)/step:0,diff,mismatch});
    return {...l,j,delay,truth};
   });
   // Hold the reconstructed LRO trajectory and tidal forcing fixed while changing the lunar potential.
   const lro=links[0],k0=[];
   M.derivative(F.spice[0],sphericalSite(sphericalField(t)),k0,true);
   if(i)sphericalPhase+=(lastRate+k0[6])*step/2;
   lastRate=k0[6];
   const point=sphericalPhase-lro.delay*k0[6];
   lroSeries.push({utc:new Date(p.utc+t*1000).toISOString(),time_s:t,altitude_km:lro.altitude_km,
    potential_J_kg:lro.potential_J_kg,station_J_kg:F.phi,gravity_ns:lro.gravity_ns,kinetic_ns:lro.motion_ns,
    spherical_gravity_ns:point,field_difference_ps:1000*(lro.gravity_ns-point),above_mask:lro.used});
   const visible=links.filter(l=>l.used),archived=visible.filter(l=>l.j<n).length;
   const fit=L.solve(visible,false,true),valid=fit&&fit.pdop<=100;
   const gain=valid?fit.columns.reduce((v,a)=>v+Math.hypot(a[0],a[1],a[2]),0):null;
   if(valid){fixes++;if(archived)hybrid++;}
   if(config.noise)geometry.push({valid:!!valid,archived,links:valid?visible.map((l,q)=>({
    j:l.j,truth:l.truth,delay:l.delay,col:fit.columns[q],sine:-l.h[2],
    u:F.u.map((v,d)=>-l.h[0]*F.east[d]-l.h[1]*F.north[d]-l.h[2]*v)
   })):[]});
   if(config.tracking&&t%config.tracking.spacing===0)geometry[i].ranges=ranging().frame(config,t,F,[...F.spice,...prop.states],L);
   const firstAge=i?0:Math.max(...links.map(l=>l.delay));
   const row={utc:new Date(p.utc+1000*t).toISOString(),time_s:t,links:visible.length,archive_links:archived,
    pdop:valid?fit.pdop:null,position_gain:gain};
   for(const s of cases){
    // Use the expiring message at each boundary, just before its replacement.
    const age=i&&s.interval?(t-step)%s.interval+step:0,start=i-age/step;
    const maxAge=age||firstAge;
    const uncertainty=ps*config.phase_ps+config.orbit_mm/1000+C*config.rate_e15*1e-15*maxAge;
    let worst=0,x=0,y=0,z=0,b=0,v=0;
    for(const l of links){
     const j=l.j;
     if(j>=n&&!(valid&&l.used))continue;
     const knot=history[j][start],dt=age-l.delay;
     const applied=s.order<0?0:correct(knot,dt,s.order);
     const residual=l.truth+applied;
     // Pseudorange contains minus the transmitter clock. Correct path delay separately.
     const range=s.order<0?l.raw_m:-ps*residual;
     if(j<n){
      worst=Math.max(worst,Math.abs(s.order<0?ps*l.truth:range));
      if(s===selected)traces[j].push({utc:row.utc,spacecraft:names[j],time_s:t,visible:l.used,
       elevation_deg:l.el,altitude_km:l.altitude_km,light_time_s:l.delay,gravity_ps:1000*l.gravity_ns,
       motion_ps:1000*l.motion_ns,shapiro_ps:l.shapiro_ns==null?null:1000*l.shapiro_ns,
       reference_s:t-age,phase_ps:knot.phase,rate_ps_s:knot.rate,drift_ps_s2:knot.drift,
       correction_ps:applied,residual_ps:residual,clock_range_m:range});
     }
     if(valid&&l.used){
      const a=fit.columns[v++];x+=a[0]*range;y+=a[1]*range;z+=a[2]*range;b+=a[3]*range;
     }
    }
    s.archive.push(worst);
    s.archBound=Math.max(s.archBound,worst+uncertainty);
    const pos=valid?Math.hypot(x,y,z):null,bound=valid?pos+gain*uncertainty:null;
    if(valid){
     s.positions.push(pos);s.clocks.push(Math.abs(b)/ps);s.bounds.push(bound);
     if(archived)s.hybrid.push(pos);
    }
    if(s.order>=0)for(let k=0;k<2;k++){
     const margin=Math.min(targets[k]-worst,valid?(targets[k]-pos)/gain:Infinity)-uncertainty;
     s.margin[k]=Math.min(s.margin[k],margin);
     s.freq[k]=Math.min(s.freq[k],margin/(C*1e-15*maxAge));
    }
    if(s===selected)Object.assign(row,{age_s:age,archive_peak_m:worst,position_m:pos,position_bound_m:bound,
     east_m:valid?x:null,north_m:valid?y:null,up_m:valid?z:null,receiver_ps:valid?b/ps:null});
    if(s.order<0)row.uncorrected_m=pos;
   }
   timeline.push(row);
  }
  const sweep=cases.slice(1).map(s=>summarize(s,config));
  const guidance=methods.flatMap((method,j)=>targets.map((target_m,i)=>{
   const best=sweep.filter(r=>r.order===j&&r[i?'cm_pass':'m_pass']).at(-1);
   return {method,target_m,interval_s:best?.interval_s??null,update_Hz:best?1/best.interval_s:null,
    peak_bound_m:best?Math.max(best.archive_bound_m,best.fix_bound_m):null,
    max_phase_ps:best?.[i?'cm_max_phase_ps':'m_max_phase_ps']??null,
    max_los_mm:best?.[i?'cm_max_los_mm':'m_max_los_mm']??null,
    max_rate_e15:best?.[i?'cm_max_rate_e15':'m_max_rate_e15']??null};
  }));
  const simulate=noise=>reality().analyze({...config,noise},geometry,history,correct,f=>notify(65+Math.round(35*f)));
  const experiment=config.noise?simulate(config.noise):null;
  if(experiment&&compare)compare(simulate);
  return {format:'afs-corrections-1',...(experiment?{experiment}:{}),config,ephemeris:data.meta,lro:{kernel:data.meta.files.find(url=>url.includes('lrorg_')),
    series:lroSeries,peak_difference_ps:peak(lroSeries.map(a=>a.field_difference_ps))},gravity:Object.fromEntries(Object.entries(R.sources()).filter(([url])=>url.includes('shadr'))),
   relays:{count,planes:p.planes,alt_km:p.alt,ecc:p.ecc,inc_deg:p.inc},epochs:epochs.length,fixes,hybrid,
   raw:{archive_peak_m:peak(cases[0].archive),fix_p95_m:p95(cases[0].positions)},guidance,sweep,timeline,traces};
 }
 return {defaults,intervals,methods,run,validate,correct};
})();
if(typeof module==='object')module.exports=AFSCorrections;
