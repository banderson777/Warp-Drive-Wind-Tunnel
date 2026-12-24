'use strict';
const assert=require('node:assert/strict');
const M=require('./dist/afs-mission'),L=require('./dist/lunar'),G=require('./dist/gravity');
const near=(a,b,tol)=>assert.ok(Number.isFinite(a)&&Math.abs(a-b)<=tol,a+' vs '+b+' tolerance '+tol);
const p=M.defaults,mu=G.models.moon.gm;
const circular={...p,count:1,planes:1,tides:false,harmonics:false,ecc:0,lat:0,lon:0,inc:0};
const prop=M.propagate(circular),s=prop.states[0],F=prop.advance(0),a=L.R+p.alt;
const T=2*Math.PI*Math.sqrt(a**3/mu);
const uplink=M.link(circular,F,s,1,0);
near(uplink.shapiro_ns,2*mu*1e18/L.C**3*Math.log(a/L.R),1e-12);
// The emitter was slightly west of zenith when the signal left it.
const angle=2*Math.PI/T*uplink.range_km*1000/L.C;
const projected=1000*a*L.R*Math.sin(angle)/uplink.range_km;
const rate=projected*(L.W-2*Math.PI/T)/(1-2*Math.PI/T*projected/L.C);
near(uplink.doppler_hz,-L.FC*rate/L.C,1e-9);
prop.advance(T);
near(s[0],a,.0001);near(s[1],0,.0005);
near(s[6],T*mu*(1/L.R-1/a)*1e15/L.C**2,1e-5);
near(s[7],T*(F.v**2-1e6*mu/a)*5e8/L.C**2,1e-5);
// Independent degree-2 potential and tides in the Moon-fixed frame.
for(const t of [0,900,86400,27*86400]){
 const env=L.environment(p.utc+t*1000),f=M.ground(p)(M.field(p)(t));
 near(f.tidal,L.tide(L.site({...p,degree:64}),env),1e-10);
 const z=L.site({lat:23,lon:29,height:p.alt,degree:2}),[x,y,w]=z.u.map(u=>u*z.radius);
 const pos=[x*f.c-y*f.s,x*f.s+y*f.c,w,0,0,0],acc=[];
 near(M.derivative(pos,f,acc),z.phi+L.tide(z,env),1e-7);
 for(let k=0;k<3;k++){
  const at=dx=>M.derivative(pos.map((v,j)=>v+(j===k?dx:0)),f,[]);
  near((at(-.01)-at(.01))/.02,acc[k+3]*1e6,1e-6);
 }
}
const day={...p,hours:24},u=M.run(day),v=M.run(day,()=>{},.5);
for(const k of ['range_km','gravity_ns','motion_ns'])near(u.rows.at(-1)[k],v.rows.at(-1)[k],.0001);
assert.ok(new Set(u.rows.map(r=>r.visible)).size>3);
assert.ok(u.rows.some(r=>r.position_m>1)&&u.rows.some(r=>r.phase==='holdover'&&!r.tracked&&r.position_m===0));
assert.ok(u.rows.some(r=>r.doppler_hz<0)&&u.rows.some(r=>r.doppler_hz>0));
const off=M.run({...day,outage:0,gravity:false,motion:false,path:false});
assert.ok(off.summary.rms_position_m>0);
for(const r of off.rows){
 assert.equal(r.position_m,r.no_corrections_m);assert.equal(r.time_error_ns,r.no_corrections_ns);
 if(r.position_m!==null)assert.equal(r.all_corrections_m,0);
}
for(const role of ['receiver','shared']){
 const r=M.run({...p,role,hours:1,loss:0}).rows.at(-1);
 near(r.position_m,0,1e-7);near(r.time_error_ns,r.clock_input_ns*(role==='shared'?-1:1),1e-6);
}
const lost=M.run({...p,count:3,planes:3,hours:.5});
assert.equal(lost.summary.longest_gap_s,1800);assert.equal(lost.summary.rms_position_m,null);
assert.ok(lost.rows.every(r=>r.position_m===null&&r.time_error_ns===null));
assert.ok(M.run({...p,hours:1,unhealthy:1}).rows.every(r=>!r.tracked));
const r={...p,jitter:0,rate:1,aging:0,loss:0,repeat:2,outage:1,recovery:3600};
near(M.clock(r,7200).clock_input_ns,3600/Math.E,1e-7);
const record={label:'Rb / A',source:'csv',dt:1,n:301,start:100,end:200,relock:230,trace:[[0,0],[99,0],[199,200],[300,0]]};
const rec={...p,hours:300/3600,record,step:1},trace=M.run(rec);
near(trace.rows[149].clock_input_ns,100,1e-9);assert.equal(trace.summary.holdover_s,100);
assert.equal(trace.rows[230].phase,'relocked');
for(const bad of [{...rec,hours:1},{...p,ecc:.7,alt:500},{...p,utc:NaN},{...p,hours:720},{...p,repeat:4},{...p,prn:25}])assert.throws(()=>M.run(bad));
const month=M.run({...p,hours:720,step:300,outage:12,repeat:24});
assert.equal(month.summary.holdover_s,30*12*3600);
assert.equal(month.rows.at(-1).time_s,720*3600);
assert.ok(month.rows.every(r=>Number.isFinite(r.gravity_ns)&&Number.isFinite(r.motion_ns)));
console.log('Lunar potential, acceleration, tides, orbit, time shifts, Doppler, link loss, corrections, trace limits and 30-day holdover passed.',month.summary.coverage_pct);
