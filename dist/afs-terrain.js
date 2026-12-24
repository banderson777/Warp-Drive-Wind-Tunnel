'use strict';
function terrainGrid(D){
 const node=typeof module==='object';
 const L=node?require('./lunar'):Lunar;
 const {size,step,radius:R,regions}=D,rad=Math.PI/180,mid=(size-1)/2;
 const polar=D.area?D:null,nac=!!polar||size===193,tiles=new Map();
 function tile(region){
  if(polar){if(!D.tile)throw Error('Retrieve this polar area first.');return D.tile;}
  if(!tiles.has(region)){
   const raw=atob(regions[region].delta),m=nac?new Float64Array(size*size):new Int16Array(size*size);
   if(nac){
    let h=regions[region].base;
    for(let i=0;i<m.length;i++){h+=(raw.charCodeAt(i*2)+256*raw.charCodeAt(i*2+1)<<16)>>16;m[i]=h/100;}
    tiles.set(region,m);return m;
   }
   for(let i=0;i<m.length;i++)m[i]=(m[i-1]||0)+raw.charCodeAt(i*2)+256*raw.charCodeAt(i*2+1);
   tiles.set(region,m);
  }
  return tiles.get(region);
 }
 function height(m,x,y){
  if(D.atlas)return D.sample(x,y);
  const u=mid+x/step,v=mid-y/step,i=Math.floor(u),j=Math.floor(v),k=j*size+i;
  if(i<0||j<0||i>=size-1||j>=size-1)throw Error('Outside the LOLA terrain tile.');
  const a=u-i,b=v-j;
  return (m[k]*(1-a)+m[k+1]*a)*(1-b)+(m[k+size]*(1-a)+m[k+size+1]*a)*b;
 }
 const receiver=(region,rover=false)=>({region,rover,x:rover?-8:0,y:rover?-3:0,endX:8,endY:3,speed:1,mast:2});
 function preset(){
  return {model:'lola-pa64-v1',sigma:1,focus:0,sites:[receiver(0),receiver(1),receiver(0,true),receiver(4,true)]};
 }
 const distance=r=>Math.hypot(r.endX-r.x,r.endY-r.y);
 function validate(p){
  const v=p.surface;
  if(v.area!==undefined&&!polar)throw Error('Unexpected polar region.');
  if(p.orbitSource!=='spice-fleet'||v?.model!==(polar?'polar-v1':nac?'nac-v1':size===145?'lola-pa64-v1':'lola-pa128-v1')||!Array.isArray(v.sites)||v.sites.length<1||v.sites.length>6||
     !Number.isFinite(v.sigma)||v.sigma<0||v.sigma>100||!Number.isInteger(v.focus)||!v.sites[v.focus])throw Error('Choose one to six Moonbase receivers and a detail receiver.');
  if(nac||v.plan?.power!==undefined)(node?require('./afs-traverse'):AFSTraverse).validate(v.plan,nac);
  if(v.plan!==undefined){
   const a=v.plan;
   if(!nac&&size!==289||!v.sites.some(r=>r?.rover)||!a||!Number.isFinite(a.slope)||a.slope<1||a.slope>45||
      !Number.isFinite(a.rough)||a.rough<(nac ? .05:1)||a.rough>250||!Number.isFinite(a.detour)||a.detour<0||a.detour>100||
      !['balanced','coverage','timing','position'].includes(a.priority))throw Error('Planning requires the 250 m or NAC model, a rover, and valid hazard and detour limits.');
  }
  for(const r of v.sites){
   if(!Number.isInteger(r?.region)||Object.hasOwn(r,'track')||!regions[r.region]||typeof r.rover!=='boolean'||
    ![r.x,r.y,r.endX,r.endY].every(x=>Number.isFinite(x)&&Math.abs(x)<=(polar?D.area.span/2000:nac ? .096:12))||
    !Number.isFinite(r.mast)||r.mast<.1||r.mast>100||!Number.isFinite(r.speed)||r.speed<.01||r.speed>40)
    throw Error(polar?'Keep endpoints inside the selected polar window and check speed and antenna.':nac?'Keep NAC endpoints within ±96 m and check antenna and speed.':'Check terrain region, offsets (±12 km), antenna (0.1–100 m) and speed (0.01–40 km/h).');
   if(v.plan&&r.rover&&p.step*r.speed>1800*step+1e-9){
    const seconds=Math.floor(1800*step/r.speed+1e-9);
    throw Error(seconds?'Use an output interval of '+seconds+' s or less to sample at least twice per '+(1000*step)+' m cell.':'Reduce rover speed to 3.6 km/h or less for a 1 s output interval on the 2 m grid.');
   }
   if(r.rover&&distance(r)<(polar ? .01:nac ? .002:.01))throw Error(nac&&!polar?'Choose a destination at least 2 m away.':'Choose a rover destination at least 10 m from its start.');
  }
 }
 function locate(r,t){
  const region=regions[r.region],dist=r.track?.at(-1)[2]??distance(r),moving=r.rover&&t<dist*3600/r.speed;
  const travel=r.rover?Math.min(dist,t*r.speed/3600):0;
  let x=r.x,y=r.y,dx=r.endX-x,dy=r.endY-y,len=dist;
  if(r.track){
   let i=1;
   while(i<r.track.length-1&&travel>=r.track[i][2])i++;
   const [a,b,start]=r.track[i-1],[u,v,end]=r.track[i];
   dx=u-a;dy=v-b;len=end-start;
   const f=(travel-start)/len;
   x=a+dx*f;y=b+dy*f;
  }else if(r.rover){
   const f=size===145?Math.min(1,t*r.speed/(dist*3600)):travel/dist;
   x+=dx*f;y+=dy*f;
  }
  const h=height(tile(r.region),x,y);
  if(polar)return {x,y,...D.locate(x,y),h,moving,dx:dx/len,dy:dy/len,progress_km:travel,height:R-L.R+(h+r.mast)/1000};
  const a=Math.hypot(x,y)/R,k=(a?Math.sin(a)/a:1)/R,b=region.lat*rad,c=Math.cos(b),s=Math.sin(b);
  const lat=Math.asin(Math.max(-1,Math.min(1,Math.cos(a)*s+y*k*c)))/rad;
  const dl=Math.atan2(x*k,c*Math.cos(a)-y*k*s),lon=(region.lon+dl/rad+540)%360-180;
  return {x,y,lat,lon,h,dl,moving,dx:dx/len,dy:dy/len,progress_km:travel,height:R-L.R+(h+r.mast)/1000};
 }
 // Rotate true ENU onto tile axes, including meridian convergence near the poles.
 // Retain both columns of the exact differential of the equidistant projection.
 function axes(r,q){
  if(polar)return D.axes(q.x,q.y);
  const b=regions[r.region].lat*rad,c=Math.cos(b),s=Math.sin(b),a=q.lat*rad;
  const f=Math.cos(q.dl),g=Math.sin(q.dl),d=Math.hypot(q.x,q.y)/R;
  const k=d?d/Math.sin(d):1,h=d?(1/Math.cos(d)-k)/(R*d)**2:0;
  const column=(x,y)=>[k*x+h*q.x*(q.x*x+q.y*y),k*y+h*q.y*(q.x*x+q.y*y)];
  return [column(f,s*g),column(-Math.sin(a)*g,c*Math.cos(a)+s*Math.sin(a)*f)];
 }
 const rays=Array.from({length:D.regional?64:polar?501:nac?96:46/step+1},(_,i)=>{
  const d=D.regional?(i?Math.min(5,i*.08):.002):polar?(i?i*.01:.002):i?i*step/2:.05;return [d,Math.cos(d/R),Math.sin(d/R)];
 });
 function horizon(r,q){
  const m=tile(r.region),[[ex,ey],[nx,ny]]=axes(r,q),origin=R+(q.h+r.mast)/1000;
  const cache=new Map();
  let regional;
  if(nac&&!polar){
   const grid=AFSTerrain.model({model:'lola-pa128-v1'}),region=regions[r.region].regional,center=grid.regions[region];
   const b=center.lat*rad,a=q.lat*rad,l=(q.lon-center.lon)*rad;
   const x=R*Math.cos(a)*Math.sin(l),y=R*(Math.cos(b)*Math.sin(a)-Math.sin(b)*Math.cos(a)*Math.cos(l));
   const p={...q,x,y,dl:l};
   regional=grid.horizon({...r,region,outer:true},p);
  }
  return az=>{
   const key=Math.round(az*2)%720/2;
   if(cache.has(key))return cache.get(key);
   const a=key*rad,x=Math.sin(a)*ex+Math.cos(a)*nx,y=Math.sin(a)*ey+Math.cos(a)*ny;
   let slope=-Infinity;
   for(const [d,c,s] of rays){
    if(r.outer&&d<.25)continue;
    const radHere=R+(polar?D.sample(q.x+x*d,q.y+y*d):height(m,q.x+x*d,q.y+y*d))/1000;
    if(D.regional&&!Number.isFinite(radHere))break;
    slope=Math.max(slope,(radHere*c-origin)/(radHere*s));
   }
   const angle=Math.max(Math.atan(slope)/rad,regional?regional(key):-Infinity);
   cache.set(key,angle);return angle;
  };
 }
 // Measured in m/s along local east, north and up. Motion stops at the destination.
 function velocity(r,q){
  if(!q.moving)return [0,0,0];
  const [[ex,ey],[nx,ny]]=axes(r,q),det=ex*ny-ey*nx;
  const x=q.dx,y=q.dy,v=r.speed/3.6;
  const speed=v*(L.R+q.height)/R/det;
  const up=(height(tile(r.region),q.x+x*.001,q.y+y*.001)-q.h)*v;
  return [(x*ny-y*nx)*speed,(y*ex-x*ey)*speed,up];
 }
 // Common repeatable per-satellite range draws allow paired geometry comparisons.
 function noise(t,id){
  let seed=(Math.round(t*1000)^Math.imul(id,0x5bd1e995))>>>0;
  const draw=()=>{seed=Math.imul(seed^(seed>>>16),0x45d9f3b);return ((seed>>>0)+.5)/4294967296;};
  return Math.sqrt(-2*Math.log(draw()))*Math.cos(2*Math.PI*draw());
 }
 function prepare(p,r,ground){
  let stationary,previous,grav=0,kinetic=0;
  return (F,t)=>{
   if(!stationary){
    const q=locate(r,t),local=velocity(r,q);
    stationary={q,local,horizon:horizon(r,q),apply:ground({...p,...q},F.high)};
   }
   const {q,local,horizon:skyline,apply}=stationary;
   if(q.moving)stationary=null;
   const site=apply(F),enu=[site.v+local[0],local[1],local[2]];
   site.v=Math.hypot(...enu);
   // Change the common integration origin to the individual receiver clock.
   const g=(F.phi-site.phi)*1e9/L.C**2,k=(site.v**2-F.v**2)*5e8/L.C**2;
   if(previous){
    const h=(t-previous.t)/2;
    grav+=h*(previous.g+g);kinetic+=h*(previous.k+k);
   }
   previous={t,g,k};
   return {...site,enu,skyline,grav,kinetic,rangeNoise:id=>p.surface.sigma*noise(t,id),
    location:{east_km:q.x,north_km:q.y,latitude_deg:q.lat,longitude_deg:q.lon,terrain_m:q.h,
     distance_km:q.progress_km,speed_kmh:q.moving?r.speed:0,up_m_s:local[2]}};
  };
 }
 const fields=['visible','position_m','time_error_ns','pdop','tdop','blocked','open_links','open_position_m','open_time_ns','horizon_deg','terrain_m','distance_km','speed_kmh','up_m_s','east_km','north_km','latitude_deg','longitude_deg','site_potential_J_kg','range_rate_m_s','doppler_hz'];
 function collect(row,item,i){
  for(const key of fields)row['rx'+i+'_'+key]=item[key];
 }
 function report(p,rows){
  const receivers=p.surface.sites.map((r,i)=>{
   const k='rx'+i+'_';
   let covered=0,open=0,any=0,gap=0,max=0,position=0,time=0,op=0,ot=0,good=0,openGap=0,openMax=0,openGood=0;
   for(let j=0;j<rows.length-1;j++){
    const a=rows[j],dt=rows[j+1].time_s-a.time_s;
    if(a[k+'blocked'])any+=dt;
    if(a[k+'open_position_m']!=null){
     open+=dt;op+=dt*a[k+'open_position_m']**2;ot+=dt*a[k+'open_time_ns']**2;
     openGap=0;
     if(a[k+'open_position_m']<=p.positionLimit&&Math.abs(a[k+'open_time_ns'])<=p.timeLimit)openGood+=dt;
    }else{openGap+=dt;openMax=Math.max(openMax,openGap);}
    const m=a[k+'position_m'],ns=a[k+'time_error_ns'];
    if(m==null){gap+=dt;max=Math.max(max,gap);continue;}
    covered+=dt;position+=dt*m*m;time+=dt*ns*ns;gap=0;
    if(m<=p.positionLimit&&Math.abs(ns)<=p.timeLimit)good+=dt;
   }
   const pct=dt=>dt/(p.hours*36);
   return {receiver:i+1,type:r.rover?'Rover':'Station',region:regions[r.region].name,antenna_m:r.mast,
    distance_km:rows.at(-1)[k+'distance_km'],coverage_pct:pct(covered),open_coverage_pct:pct(open),
    blocked_pct:pct(any),within_pct:pct(good),longest_gap_s:max,open_within_pct:pct(openGood),open_longest_gap_s:openMax,
    rms_position_m:covered?Math.sqrt(position/covered):null,rms_time_ns:covered?Math.sqrt(time/covered):null,
    open_rms_position_m:open?Math.sqrt(op/open):null,open_rms_time_ns:open?Math.sqrt(ot/open):null};
  });
  return {source:D.source,sha256:D.sha256,...(nac?{products:regions.map(({pixels,delta,...v})=>v)}:{}),frame:'MOON_PA_DE421',datum_km:R,step_km:step,radius_km:polar?5:23,...(polar?{area:D.area,missing_cells:D.detection.missing_count}:{}),receivers};
 }
 return {polar,nac,axes,height,validate,receiver,preset,locate,velocity,horizon,distance,prepare,collect,report,fields,regions,tile,step,size};
}
const AFSTerrain=(()=>{
 const node=typeof module==='object',legacy=terrainGrid(node?require('./afs-terrain-data'):AFSDem);
 let fine,local;
 const polar=()=>node?require('./afs-polar'):AFSPolar;
 let active=null;
 function install(d){
  active=terrainGrid(polar().attach(d));return active;
 }
 function region(area){
  const P=polar();P.check(area);
  if(active&&P.key(active.polar.area)===P.key(area)&&(!area.digest||active.polar.area.digest===area.digest))return active;
  return terrainGrid(P.describe(area));
 }
 const model=v=>v?.model==='polar-v1'?region(v.area):v?.model==='nac-v1'?(local??=terrainGrid(node?require('./afs-nac-data'):AFSNacData)):v?.model==='lola-pa128-v1'?(fine??=terrainGrid(node?require('./afs-dem128'):AFSDem128)):legacy;
 const rules={priority:'balanced',slope:15,rough:25,detour:40};
 function experiment(plan=false){
  const v=legacy.preset();v.model='lola-pa128-v1';
  Object.assign(v.sites[2],{x:-9,y:-7,endX:3,endY:5});
  Object.assign(v.sites[3],{x:-11,y:9,endX:1,endY:1});
  if(plan){v.plan={...rules};v.focus=2;}
  return v;
 }
 return {...legacy,install,model,rules,experiment,terrainGrid};
})();
if(typeof module==='object')module.exports=AFSTerrain;
