'use strict';
const AFSTraverse=(()=>{
 const node=typeof module==='object',rad=Math.PI/180;
 const data=()=>node?require('./afs-nac-data'):AFSNacData;
 const memo=new Map();
 const bounds={capacity:[1,500000],initial:[1,100],reserve:[1,99],base:[0,10000],drive:[0,10000],solar:[0,20000]};
 const defaults={capacity:360,initial:90,reserve:15,base:12,drive:32,solar:180};
 function validate(plan,nac){
  if(nac&&(!plan||!plan.power||!Number.isInteger(plan.clearance)||plan.clearance<0||plan.clearance>6))
   throw Error('Close-up planning requires power settings and 0–6 m clearance.');
  if(plan?.power!==undefined){
   const a=plan.power;
   if(!a||Object.entries(bounds).some(([k,[min,max]])=>!Number.isFinite(a[k])||a[k]<min||a[k]>max)||a.initial<=a.reserve)
    throw Error('Check battery, panel and load settings. Initial charge must exceed reserve.');
  }
 }
 function detect(T,region){
  if(T.polar)return T.polar.detection;
  if(memo.has(region))return memo.get(region);
  const raw=atob(data().regions[region].pixels),pixels=Uint8Array.from(raw,c=>c.charCodeAt(0));
  const h=T.tile(region),N=T.size,features=[],w=388,ordered=pixels.slice().sort();
  const val=q=>ordered[Math.floor(q*ordered.length)],median=val(.5);
  // Compact bright islands next to very dark pixels. Bright ejecta can mimic rocks.
  const bright=Math.max(val(.96),median*1.30),dark=Math.min(val(.1),median*.73);
  const seen=new Uint8Array(pixels.length);
  for(let i=0;i<pixels.length;i++){
   if(pixels[i]<bright||seen[i])continue;
   const group=[i];seen[i]=1;
   let sx=0,sy=0;
   for(const k of group){
    const x=k%w,y=Math.floor(k/w);sx+=x;sy+=y;
    for(const d of [-w,w,-1,1]){
     const j=k+d;
     if(Math.abs(j%w-x)<=1&&pixels[j]>=bright&&!seen[j]){seen[j]=1;group.push(j);}
    }
   }
   const count=group.length;
   if(count<3||count>34)continue;
   const x=sx/count,y=sy/count;
   if(x<7||y<7||x>=w-7||y>=w-7||group.some(j=>Math.hypot(j%w-x,Math.floor(j/w)-y)>3.6))continue;
   let shade=0;
   for(let b=-6;b<=6;b++)for(let a=-6;a<=6;a++)
    if(a*a+b*b<=36&&pixels[(Math.round(y)+b)*w+Math.round(x)+a]<=dark)shade++;
   if(shade>=5)features.push({kind:'Boulder candidate',east_m:(x-193.5)*.5,north_m:(193.5-y)*.5,radius_m:Math.max(1,Math.sqrt(count/Math.PI)*.5),bright_px:count,shadow_px:shade,depth_m:null});
  }
  // Local minima with a higher rim in at least 7 of 8 directions on the stereo DEM.
  const basins=[];
  for(let y=48;y<=144;y++)for(let x=48;x<=144;x++){
   const k=y*N+x,dirs=[1,-1,N,-N,N-1,1-N,N+1,-N-1];
   if(dirs.some(d=>h[k+d]<h[k]))continue;
   let best;
   for(const r of [2,3,4,5,6]){
    const ring=dirs.map((d,j)=>h[k+d*(j<4?r:Math.round(r*.7071))]-h[k]);
    const depth=ring.reduce((a,b)=>a+b)/8;
    if(depth>.52&&ring.filter(v=>v>.22).length>=7&&(!best||depth/r>best.depth_m/(best.radius_m/2)))
     best={kind:'Crater candidate',east_m:(x-96)*2,north_m:(96-y)*2,radius_m:2*r,bright_px:null,shadow_px:null,depth_m:depth};
   }
   if(best)basins.push(best);
  }
  for(const a of basins.sort((a,b)=>b.depth_m-a.depth_m))
   if(!features.some(b=>b.depth_m&&Math.hypot(a.east_m-b.east_m,a.north_m-b.north_m)<Math.max(a.radius_m,b.radius_m)))features.push(a);
  const results={features,pixels,low:val(.01),high:val(.99)};
  memo.set(region,results);return results;
 }
 function exclude(T,region,plan,cells){
  if(T.polar)return (node?require('./afs-polar'):AFSPolar).exclude(T,plan,cells);
  for(const f of detect(T,region).features){
   const reach=f.radius_m+plan.clearance;
   for(let y=Math.max(-48,Math.floor((f.north_m-reach)/2));y<=Math.min(48,Math.ceil((f.north_m+reach)/2));y++)
    for(let x=Math.max(-48,Math.floor((f.east_m-reach)/2));x<=Math.min(48,Math.ceil((f.east_m+reach)/2));x++){
     if(Math.hypot(Math.max(0,Math.abs(2*x-f.east_m)-1),Math.max(0,Math.abs(2*y-f.north_m)-1))>reach)continue;
     const cell=cells[(y+48)*97+x+48];
     cell.blocked=true;cell.feature=f.kind;
    }
  }
 }
 const fields=['sun_el_deg','sun_az_deg','solar_horizon_deg','illuminated','panel_w','load_w','charge_pct','battery_wh'];
 function powerModel(p,T,r){
  const a=p.surface.plan.power,A=node?require('./astronomy.browser.min'):Astronomy,S=node?require('./afs-spice'):AFSSpice;
  const cache=new Map(),m=T.tile(r.region),eps=T.step*.5;
  function direction(i){
   if(!cache.has(i)){
    const ms=p.utc+60000*i,t=A.MakeTime(new Date(ms)),moon=A.GeoMoon(t),earth=A.HelioVector('Earth',t);
    const v=S.frame(S.et(ms))([-earth.x-moon.x,-earth.y-moon.y,-earth.z-moon.z,0,0,0]);
    const d=Math.hypot(...v);cache.set(i,v.slice(0,3).map(x=>x/d));
   }
   return cache.get(i);
  }
  function light(q,t){
   const i=Math.floor(t/60),f=t/60-i,v=direction(i),w=direction(i+1);
   const [x,y,z]=v.map((s,j)=>s+(w[j]-s)*f),lon=q.lon*rad,lat=q.lat*rad;
   const h=x*Math.cos(lon)+y*Math.sin(lon),east=y*Math.cos(lon)-x*Math.sin(lon);
   const north=z*Math.cos(lat)-h*Math.sin(lat),up=z*Math.sin(lat)+h*Math.cos(lat);
   const az=(Math.atan2(east,north)/rad+360)%360,el=Math.asin(Math.max(-1,Math.min(1,up)))/rad;
   const horizon=T.horizon({...r,mast:1},q)(az);
   const gradient=(dx,dy)=>(T.height(m,q.x+dx,q.y+dy)-T.height(m,q.x-dx,q.y-dy))/(2000*eps);
   const gx=gradient(eps,0),gy=gradient(0,eps);
   const [[ex,ey],[nx,ny]]=T.axes(r,q);
   const incidence=(up-gx*(east*ex+north*nx)-gy*(east*ey+north*ny))/Math.hypot(1,gx,gy);
   const lit=el>horizon&&incidence>0;
   return {sun_el_deg:el,sun_az_deg:az,solar_horizon_deg:horizon,illuminated:+lit,panel_w:lit?a.solar*Math.min(1,incidence):0};
  }
  function evaluate(track,ts){
   const rover={...r,track},arrival=track.at(-1)[2]*3600/r.speed;
   const events=[...new Set([...ts,...track.map(b=>Math.min(ts.at(-1),b[2]*3600/r.speed))])].sort((x,y)=>x-y);
   let energy=a.capacity*a.initial/100,min=energy,prev=0,consumed=0,generated=0,lit=0,stop=null;
   const trace=new Map();
   for(const t of events){
    const dt=t-prev,hours=dt/3600;
    const q=T.locate(rover,t),mid=T.locate(rover,(prev+t)/2);
    const solar=light(mid,(prev+t)/2);
    const grade=mid.moving?Math.max(0,T.velocity(rover,mid)[2]*3.6/r.speed):0;
    const load=a.base+(mid.moving?a.drive*(1+3*grade):0);
    consumed+=hours*load;generated+=hours*solar.panel_w;lit+=dt*solar.illuminated;
    energy=Math.max(0,Math.min(a.capacity,energy+hours*(solar.panel_w-load)));
    min=Math.min(min,energy);prev=t;
    if(stop==null&&energy<a.capacity*a.reserve/100)stop=t;
    const instantaneous=light(q,t);
    const slope=q.moving?Math.max(0,T.velocity(rover,q)[2]*3.6/r.speed):0;
    trace.set(t,{...instantaneous,load_w:a.base+(q.moving?a.drive*(1+3*slope):0),battery_wh:energy,charge_pct:100*energy/a.capacity});
   }
   return {trace,stats:{minimum_pct:min*100/a.capacity,final_pct:100*energy/a.capacity,used_wh:consumed,solar_wh:generated,
    daylight_pct:100*lit/ts.at(-1),reserve_breach_s:stop,arrival_s:arrival}};
  }
  return {evaluate,light};
 }
 function example(){
  const sites=[[-.072,-.048],[ -.072,.024]].map(([x,y],region)=>({region,rover:true,x,y,endX:-x,endY:-y,mast:2,speed:.04}));
  return {model:'nac-v1',focus:0,sigma:1,sites,plan:{slope:18,rough:.45,detour:50,priority:'balanced',clearance:2,power:{...defaults}}};
 }
 return {example,fields,bounds,defaults,validate,detect,exclude,powerModel};
})();
if(typeof module==='object')module.exports=AFSTraverse;
