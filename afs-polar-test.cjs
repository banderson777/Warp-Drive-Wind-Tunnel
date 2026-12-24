'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs');
const P=require('./dist/afs-polar'),T=require('./dist/afs-terrain'),R=require('./dist/afs-routes');
const S=require('./dist/afs-spice'),M=require('./dist/afs-mission');
const index=require('./dist/afs-polar-index');
assert.equal(index.length,40);
for(const a of [{lat:-83,lon:0,span:960},{lat:-89,lon:199,span:960},{lat:-89,lon:22,span:12000}])assert.throws(()=>P.check(a));
for(const [,lat,lon] of P.places){
 const area={lat,lon,span:960},g=P.describe(area);
 const p=g.locate(0,0);
 const q=g.locate(.001,0),u=require('./dist/lunar').unitSite;
 const d=1737400*Math.hypot(...u(p.lat,p.lon).map((v,i)=>v-u(q.lat,q.lon)[i]));
 assert.ok(Math.abs(d-1)<.005);
 const [[a,b],[c,d2]]=g.axes(0,0);
 assert.ok(a*d2-b*c>=.99999&&a*d2-b*c<1.01);
}
(async()=>{
 const srv=(await import('./dist/server/index.js')).default;
 const api=(path,method='GET')=>srv.fetch(new Request('https://test.invalid/polar-data/'+path,{method}),{});
 for(const path of ['dem/9999/1','dem/84/2','dem/42/6','dem/42/extra','image/892S0450/999/0/1','image/892S0450/0/0/11','image/892S9999/0/1/1','image/892S0450/0/177/2'])assert.equal((await api(path)).status,404);
 assert.equal((await api('dem/0/1','POST')).status,404);
 if(!process.argv[2])return console.log('Polar axes, bounds and archive allowlist passed. Add a cache directory or --live for archive checks.');
 const get=process.argv[2]==='--live'?api:async path=>{
  const file=k=>fs.readFileSync(process.argv[2]+'/test-'+k.replaceAll('/','-'));
  if(path.startsWith('image/'))return new Response(file(path));
  const [,start,count]=path.split('/'),parts=Array.from({length:+count},(_,i)=>file('dem/'+(+start+i)));
  const bytes=Buffer.concat(parts.flatMap((part,i)=>i?[Buffer.alloc(8),part]:[part]));
  return new Response(bytes,{headers:{'X-Grid-Lengths':parts.map(a=>a.length).join(',')}});
 };
 const area={lat:-90,lon:0,span:960};
 const raw=await P.load(area,()=>{},get);
 assert.equal(raw.sources.length,5);
 assert.ok(Math.abs(raw.heights[608*1217+608]-1288.609375)<.01);
 assert.equal(raw.pixels.length,970**2);
 assert.match(raw.area.digest,/^[a-f0-9]{64}$/);
 const grid=T.install(raw),v=P.preset(raw.area);
 const cells=R.hazards(grid,0,v.plan),r=P.example(grid,cells);
 assert.ok(r&&cells.length===9409);
 v.sites=[r];
 const p={...M.defaults,surface:v,orbitSource:'spice-fleet',fleet:['capstone','orion1','p1','p2'],hours:14,step:60,count:16,lat:0,lon:0,utc:Date.UTC(2022,10,25),mask:2,loss:0,outage:12,clock:'cesium',rate:.0015,aging:.00005,jitter:.25,recovery:120};
 const d=await S.load(p,M.schedule(p)),result=M.run(p,()=>{},1,d),route=result.summary.surface.routes[0];
 assert.equal(route.selected.excluded_cells,0);assert.ok(route.selected.minimum_pct>=v.plan.power.reserve);
 assert.ok(route.waypoints.every(w=>Number.isFinite(w.latitude_deg)&&Number.isFinite(w.charge_pct)));
 const masked=T.install({...raw,pixels:new Uint8Array(raw.pixels.length)});
 assert.equal(P.example(masked,R.hazards(masked,0,v.plan)),null);
 if(process.argv[2]!=='--live'){
  await assert.rejects(P.load({...area,digest:'0'.repeat(64)},()=>{},get),/changed/);
  for(const [i,[,lat,lon]] of P.places.entries()){
   const a=await P.load({lat,lon,span:960},()=>{},get),g=T.install(a);
   assert.ok(g.polar.detection.missing_count<9409);
   const gridCells=R.hazards(g,0,v.plan),rover=P.example(g,gridCells);
   if(rover)assert.ok(R.model(g).search(rover,gridCells,()=>0,1.75*T.distance(rover)));
   console.log(i,P.places[i][0],a.area.digest.slice(0,8),rover?'connected':'excluded');
  }
 }
 console.log('Mosaic, elevations, reserve, route and missing data passed',route.selected);
})().catch(e=>{console.error(e);process.exitCode=1;});
