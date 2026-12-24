'use strict';
const assert=require('node:assert/strict'),L=require('./dist/lunar');
const near=(x,y,e=1e-8)=>assert.ok(Math.abs(x-y)<=e,x+' vs '+y);
const end=s=>L.run(s).rows.at(-1);
for(const s of [...Object.keys(L.panels).map(k=>L.defaults(k)),...Object.keys(L.scenarios).map(L.preset)]){
 const out=L.run(s);
 assert.equal(out.rows.length,s.panel==='validation'?33:97);
 JSON.stringify(out,(key,value)=>{if(typeof value==='number')assert.ok(Number.isFinite(value),key);return value;});
 assert.deepEqual(L.run(JSON.parse(JSON.stringify(s))).rows,out.rows);
}
const a={...L.defaults(),tides:false};
near(end(a).delta_ns,.1906684684);
near(end(a).range_m,end(a).delta_ns*L.C*1e-9);
const same={...a,lonB:a.lon};
near(end(same).delta_ns,0);
near(end({...same,heightB:26}).delta_ns,1.518,.002);
const osc={...same,panel:'clock',noise:0,frequency:1,bias:2};
near(end(osc).clock_ns,88.4);
near(end({...osc,sync:24}).clock_ns,0);
near(L.run(osc).stability[0].overlapping_allan_deviation,0,1e-23);
assert.ok(L.run({...osc,sync:.25,noise:1}).stability[0].overlapping_allan_deviation>0);
const link={...L.defaults('transfer'),periodic:false};
near(end(link).TCL_minus_TT_us,58.7378);
near(end(link).residual_ns,1.5,1e-5);
near(end({...link,turn:0,asym:0}).residual_ns,0,1e-5);
const inter={...L.preset('interop'),sigma:0,bias:123};
assert.ok(L.run(inter).stats.rms_m>1);
const clean=L.run({...inter,sys:true});
near(clean.stats.rms_m,0);near(clean.rows[12].clock_ns,123);
const bad=L.preset('failure');
assert.ok(L.run(bad).stats.rms_m>L.run({...bad,gravity:true}).stats.rms_m);
const masked=L.run({...bad,mask:85});
assert.equal(masked.stats.rms_m,null);near(masked.stats.coverage_pct,0);
const opt=L.run(L.preset('optimize')).candidates;
assert.equal(opt.length,12);assert.ok(opt.every((x,i)=>!i||x.coverage_pct<=opt[i-1].coverage_pct));
const landing=L.preset('landing');near(end(landing).height_km,0);
near(L.run(landing).rows[0].height_km,15);
// LSIS Vol A v1 PRN 1, published first and last 24 chips.
for(const [component,n,first,last] of [['I',2046,0x5d6430,0xcf00ce],['Q',10230,0x17d437,0x40f7e2]]){
 const bits=L.code(component);assert.equal(bits.length,n);
 assert.equal(parseInt(bits.slice(0,24).join(''),2),first);assert.equal(parseInt(bits.slice(-24).join(''),2),last);
 const s={...L.preset('mascon'),component,cn0:65},v=L.run(s);
 assert.equal(v.peak.delay_chips,s.chip);assert.equal(v.peak.doppler_Hz,s.residualHz);
 if(component==='I')assert.equal(v.peak.symbol,s.symbol);
 assert.ok(v.rows.at(-1).orbit_m>1);assert.ok(end({...s,perturb:false}).orbit_m<.001);
 for(const row of v.rows)near(row.residual_m,row.pseudorange_m-row.reference_range_m,1e-6);
}
const v={...same,panel:'validation',samples:L.parse('elapsed_s,observed_ns,sigma_ns\n0,1,1\n1800,3,1')};
const test=L.run(v);near(test.bias_ns,2);near(test.bias_se_ns,Math.SQRT1_2);near(test.reduced_chi2,2);
for(const rows of ['1,1,0','0,1,1\n0,2,1','1,1,NaN','1,,2'])assert.throws(()=>L.parse('elapsed_s,observed_ns,sigma_ns\n'+rows));
assert.throws(()=>L.run({...v,days:.01}));assert.throws(()=>L.run({...v,degree:1000}));
console.log('Lunar models, timing, LSIS primary codes, navigation and validation checks passed.');
