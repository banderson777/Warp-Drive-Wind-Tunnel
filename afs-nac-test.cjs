'use strict';
const assert=require('node:assert/strict'),L=require('./dist/lunar');
const T=require('./dist/afs-terrain'),E=require('./dist/afs-traverse'),P=require('./dist/afs-routes'),M=require('./dist/afs-mission'),S=require('./dist/afs-spice');
const v=E.example(),grid=T.model(v),p={...M.defaults,orbitSource:'spice-fleet',fleet:['capstone','orion1','p1','p2'],surface:v,hours:6,count:16,step:60,utc:Date.UTC(2022,11,1,8),mask:2,rate:.0015,aging:.00005,jitter:.25,loss:0,outage:12,lat:0,lon:0};
assert.equal(grid.step,.002);
for(const [i,r] of v.sites.entries()){
 const f=E.detect(grid,i),q=grid.locate(r,0);
 assert.equal(f.pixels.length,388**2);assert.ok(grid.tile(i).every(h=>h<-1900&&h>-2000));
 assert.ok(f.features.some(a=>a.depth_m>.5)&&f.features.some(a=>a.shadow_px>=5));
 const cells=P.hazards(grid,i,v.plan);
 assert.ok(cells.some(a=>a.feature==='Crater candidate')&&cells.some(a=>a.feature==='Boulder candidate'));
 assert.ok(P.hazards(grid,i,{...v.plan,clearance:5}).filter(a=>a.blocked).length>cells.filter(a=>a.blocked).length);
 const model=E.powerModel(p,grid,r),sun=model.light(q,0),u=L.unitSite(q.lat,q.lon);
 const direction=L.environment(p.utc)[1].unit;
 assert.ok(Math.abs(sun.sun_el_deg-Math.asin(direction.reduce((s,x,i)=>s+x*u[i],0))*180/Math.PI)<.15);
 assert.ok(model.light(q,21600).sun_el_deg>sun.sun_el_deg+2);
 const noSun=E.powerModel({...p,surface:{...v,plan:{...v.plan,power:{...v.plan.power,solar:0,drive:0}}}},grid,r);
 const a=noSun.evaluate([[r.x,r.y,0],[r.endX,r.endY,grid.distance(r)]],[0,60,3600]).stats;
 assert.equal(a.solar_wh,0);assert.ok(Math.abs(a.used_wh-12)<1e-8);
 assert.ok(Math.abs(a.final_pct-100*(324-12)/360)<1e-7);
}
assert.throws(()=>M.validate({...p,step:120}));
for(const patch of [{capacity:-1},{initial:1},{solar:NaN},{reserve:95}]){
 const bad=structuredClone(p);Object.assign(bad.surface.plan.power,patch);assert.throws(()=>M.validate(bad));
}
(async()=>{
 const ts=M.schedule(p),d=await S.load(p,ts),out=M.run(p,()=>{},1,d);
 const route=out.summary.surface.routes[0];
 assert.ok(route.selected.minimum_pct>=v.plan.power.reserve&&route.selected.excluded_cells===0);
 assert.ok(route.selected.daylight_pct>0&&route.selected.daylight_pct<100);
 assert.ok(route.waypoints.every(a=>Number.isFinite(a.battery_wh)));
 assert.ok(out.rows.every(a=>a.rx0_charge_pct>=15&&a.rx0_charge_pct<=100&&a.rx0_panel_w>=0&&a.rx0_panel_w<=v.plan.power.solar));
 assert.equal(out.rows.at(-1).rx0_charge_pct,route.selected.final_pct);
 const bad=structuredClone(p);bad.surface.plan.power.capacity=12;
 assert.throws(()=>M.run(bad,()=>{},1,d),/below the battery reserve/);
 console.log('NAC feature screening, margins, solar angles, battery balance, shadows, AFS replay and infeasible reserve passed.');
})().catch(e=>{console.error(e);process.exitCode=1;});
