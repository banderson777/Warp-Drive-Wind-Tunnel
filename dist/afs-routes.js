'use strict';
function routeGrid(step,n=97){
 const node=typeof module==='object',L=node?require('./lunar'):Lunar;
 const center=(n-1)/2,total=n*n;
 const power=()=>node?require('./afs-traverse'):AFSTraverse;
 const point=i=>[(i%n-center)*step,(Math.floor(i/n)-center)*step];
 const id=(x,y)=>Math.round(x/step)+center+n*(Math.round(y/step)+center);
 const rad=Math.PI/180;
 function hazards(T,region,plan){
  const m=T.tile(region),N=T.size,mid=(N-1)/2,cells=[];
  for(let i=0;i<total;i++){
   const [x,y]=point(i),k=mid+Math.round(x/step)+N*(mid-Math.round(y/step));
   let grade=0,rough=0;
   for(const d of [1,N,N-1,N+1]){
    const a=m[k+d]-m[k],b=m[k-d]-m[k],span=(d===1||d===N?1:Math.SQRT2)*step*1000;
    grade=Math.max(grade,Math.abs(a)/span,Math.abs(b)/span);
    rough=Math.max(rough,Math.abs(a+b)/2);
   }
   const slope=Math.atan(grade)/rad;
   cells.push({slope,rough,blocked:slope>plan.slope||rough>plan.rough});
  }
  if(T.nac)power().exclude(T,region,plan,cells);
  return cells;
 }
 // Include every closed grid square touched by a segment, even a corner.
 function touched(a,b){
  const delta=[b[0]-a[0],b[1]-a[1]],ids=[];
  const lo=j=>Math.max(-center,Math.ceil(Math.min(a[j],b[j])/step-.5));
  const hi=j=>Math.min(center,Math.floor(Math.max(a[j],b[j])/step+.5));
  for(let y=lo(1);y<=hi(1);y++)for(let x=lo(0);x<=hi(0);x++){
   let u=0,v=1;
   for(let j=0;j<2;j++){
    if(!delta[j])continue;
    const d=(j?y:x)*step-a[j],t=(d-step/2)/delta[j],s=(d+step/2)/delta[j];
    u=Math.max(u,Math.min(t,s));v=Math.min(v,Math.max(t,s));
   }
   if(u<=v+1e-10)ids.push(id(x*step,y*step));
  }
  return ids;
 }
 function track(points){
  const path=[];
  for(const [x,y] of points){
   const a=path.at(-1),d=a?Math.hypot(x-a[0],y-a[1]):0;
   if(!a||d>1e-10)path.push([x,y,(a?.[2]??0)+d]);
  }
  return path;
 }
 function inspect(path,cells){
  const ids=new Set();
  for(let i=1;i<path.length;i++)for(const j of touched(path[i-1],path[i]))ids.add(j);
  const samples=[...ids].map(i=>cells[i]);
  return {distance_km:path.at(-1)[2],max_slope_deg:Math.max(...samples.map(c=>c.slope)),
   max_roughness_m:Math.max(...samples.map(c=>c.rough)),excluded_cells:samples.filter(c=>c.blocked).length};
 }
 // Minimum heap of [estimated total cost, grid index, cost] with stale entries skipped.
 function push(q,v){
  let i=q.length;
  while(i){
   const j=(i-1)>>1;if(q[j][0]<=v[0])break;
   q[i]=q[j];i=j;
  }
  q[i]=v;
 }
 function pop(q){
  const first=q[0],v=q.pop();
  if(q.length){
   let i=0;
   while(2*i+1<q.length){
    let j=2*i+1;
    if(j+1<q.length&&q[j+1][0]<q[j][0])j++;
    if(v[0]<=q[j][0])break;
    q[i]=q[j];i=j;
   }
   q[i]=v;
  }
  return first;
 }
 function search(r,cells,cost,limit){
  const start=[r.x,r.y],end=[r.endX,r.endY],src=id(...start),dst=id(...end);
  const parent=new Int32Array(total),best=new Float64Array(total).fill(Infinity),length=new Float64Array(total);
  const delta=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
  const heap=[[0,src,0]],target=point(dst),tail=delta(target,end);
  best[src]=0;length[src]=delta(start,point(src));
  while(heap.length){
   const [,i,g]=pop(heap);
   if(g!==best[i])continue;
   if(i===dst){
    const path=[end];
    for(let j=i;;j=parent[j]){path.push(point(j));if(j===src)break;}
    return track([...path,start].reverse());
   }
   const x=i%n,y=Math.floor(i/n);
   for(let b=-1;b<=1;b++)for(let a=-1;a<=1;a++){
    if(!a&&!b||x+a<0||x+a>=n||y+b<0||y+b>=n)continue;
    const j=i+b*n+a;
    if(cells[j].blocked||a&&b&&(cells[i+a].blocked||cells[i+b*n].blocked))continue;
    const d=step*(a&&b?Math.SQRT2:1),len=length[i]+d,h=delta(point(j),target);
    if(len+h+tail>limit+1e-8||g+d>=best[j])continue;
    const next=g+d*(1+cost(j,len));
    if(next>=best[j]-1e-10)continue;
    parent[j]=i;best[j]=next;length[j]=len;
    push(heap,[next+h,j,next]);
   }
  }
 }
 const weights={balanced:[6,1,1],coverage:[24,1,1],timing:[6,5,1],position:[6,1,5]};
 function nearest(frames,t){
  let a=0,b=frames.length-1;
  while(b>a+1){const m=(a+b)>>1;if(frames[m].t<t)a=m;else b=m;}
  return t-frames[a].t<frames[b].t-t?frames[a]:frames[b];
 }
 // Fast geometry predictor for A*. Final ranking uses the full clock and link model.
 function predictor(p,T,r,frames){
  const [wc,wt,wp]=weights[p.surface.plan.priority],cache=new Map();
  return (i,distance)=>{
   const {F,states,t}=nearest(frames,3600*distance/r.speed),key=t+'-'+i;
   if(cache.has(key))return cache.get(key);
   const [x,y]=point(i),q=T.locate({...r,x,y,rover:false},0),screen=T.horizon(r,q);
   const lon=q.lon*rad+Math.atan2(F.s,F.c),u=Math.cos(lon),v=Math.sin(lon),a=Math.cos(q.lat*rad),b=Math.sin(q.lat*rad);
   const links=[];
   for(let j=0;j<p.count;j++){
    if(j+1===p.unhealthy)continue;
    const [X,Y,Z]=F.spice[j]||states[j],h=u*X+v*Y,e=u*Y-v*X,n=a*Z-b*h,z=a*h+b*Z-L.R-q.height;
    const range=Math.hypot(e,n,z),el=Math.asin(z/range)/rad;
    if(el<p.mask||el<=screen((Math.atan2(e,n)/rad+360)%360))continue;
    links.push({h:[-e/range,-n/range,-z/range,1],bias_m:0,rr_m_s:0,clean_m:0,raw_m:0});
   }
   const fit=L.solve(links);
   const cost=fit&&fit.pdop<=1000?wt*Math.min(1,fit.tdop/8)+wp*Math.min(1,fit.pdop/12):wc+wt+wp;
   cache.set(key,cost);return cost;
  };
 }
 function metrics(samples,end){
  let covered=0,ns=0,m=0;
  for(let i=0;i<samples.length;i++){
   const a=samples[i];if(a.time_s>=end)break;
   if(a.position_m==null)continue;
   const dt=Math.min(end,samples[i+1]?.time_s??end)-a.time_s;
   covered+=dt;ns+=dt*a.time_error_ns**2;m+=dt*a.position_m**2;
  }
  return {coverage_pct:Math.min(100,covered*100/end),rms_time_ns:covered?Math.sqrt(ns/covered):null,rms_position_m:covered?Math.sqrt(m/covered):null};
 }
 function planOne(p,T,r,index,frames,api,ts){
  const plan=p.surface.plan,cells=hazards(T,r.region,plan);
  const endpoints=[[r.x,r.y],[r.endX,r.endY]],direct=track(endpoints),base=inspect(direct,cells);
  const limit=Math.min(p.hours*r.speed,base.distance_km*(1+plan.detour/100)),end=limit*3600/r.speed;
  const fail=msg=>{throw Error('Rover '+(index+1)+' · '+T.regions[r.region].name+' · '+msg);};
  for(const [i,a] of endpoints.entries()){
   const bad=touched(a,a).map(k=>cells[k]).find(c=>c.blocked);
   if(bad)fail((i?'Finish':'Start')+' in an excluded cell ('+(bad.feature?bad.feature+', ':'')+bad.slope.toFixed(1)+'°, '+bad.rough.toFixed(1)+' m roughness). Move that endpoint.');
  }
  if(base.distance_km>limit+1e-8)fail('The direct trip alone exceeds the mission. Increase duration or speed.');
  const energy=plan.power&&power().powerModel(p,T,r);
  const candidates=[],seen=new Set();
  let rejected=0;
  function consider(method,path){
   if(!path||seen.has(JSON.stringify(path)))return;
   const stats=inspect(path,cells);
   if(stats.excluded_cells||stats.distance_km>limit+1e-8)return;
   seen.add(JSON.stringify(path));
   const battery=energy&&energy.evaluate(path,ts);
   if(battery?.stats.reserve_breach_s!=null){rejected++;return;}
   candidates.push({method,path,...stats,battery});
  }
  consider('Direct',direct);
  consider('Shortest grid',search(r,cells,()=>0,limit));
  const risk=i=>(cells[i].slope/plan.slope)**2+(cells[i].rough/plan.rough)**2;
  const nav=predictor(p,T,r,frames);
  if(candidates.length||rejected){
   if(energy){
    const solar=(i,d)=>{
     const [x,y]=point(i),q=T.locate({...r,rover:false,x,y},0);
     const s=energy.light(q,d*3600/r.speed);
     const a=plan.power,load=a.base+a.drive;
     return Math.max(0,load-s.panel_w)/Math.max(1,load)+.25*(1-s.illuminated);
    };
    consider('Solar access',search(r,cells,(i,d)=>risk(i)+5*solar(i,d),limit));
    consider('AFS + solar',search(r,cells,(i,d)=>nav(i,d)+3*solar(i,d),limit));
   }
   consider('Gentle terrain',search(r,cells,i=>3*risk(i),limit));
   consider('AFS geometry',search(r,cells,(i,d)=>3*nav(i,d),limit));
   consider('Mixed',search(r,cells,(i,d)=>risk(i)+1.5*nav(i,d),limit));
  }
  if(!candidates.length&&rejected)fail('All '+rejected+' terrain-feasible paths fell below the battery reserve. Change departure time, battery or load settings.');
  if(!candidates.length)fail('No path found within the terrain, detour and mission limits. Change endpoints or allow more time or distance.');
  const [wc,wt,wp]=weights[plan.priority];
  function score(candidate){
   const at=T.prepare(p,{...r,track:candidate.path},api.ground),samples=[];
   for(const {t,F,states} of frames){
    if(t>=end)break;
    samples.push(api.solve(p,t,at(F,t),states,null,0));
   }
   const stats=metrics(samples,end),penalty=(x,scale)=>x==null?1:x/(scale+x);
   const score=(wc+wt+wp)*(1-stats.coverage_pct/100)+wt*penalty(stats.rms_time_ns,p.timeLimit)+
    wp*penalty(stats.rms_position_m,p.positionLimit)+.12*(candidate.distance_km/base.distance_km-1);
   const battery=candidate.battery?.stats;
   const penaltyWh=battery?.minimum_pct==null?0:(100-battery.minimum_pct)/100;
   return {...candidate,...stats,...battery,score:score+penaltyWh};
  }
  const sorted=candidates.map(score).sort((a,b)=>a.score-b.score);
  const selected=sorted[0];
  const waypoints=selected.path.map(([x,y,d])=>{
   const q=T.locate({...r,x,y,rover:false},0),cell=cells[id(x,y)];
   const t=Math.min(ts.at(-1),d*3600/r.speed);
   return {east_km:x,north_km:y,distance_km:d,time_s:t,...selected.battery?.trace.get(t),latitude_deg:q.lat,longitude_deg:q.lon,
    terrain_m:q.h,slope_deg:cell.slope,roughness_m:cell.rough};
  });
  const baseline=energy&&energy.evaluate(direct,ts);
  return {receiver:index+1,...(energy?{rejected,plannedPower:selected.battery.trace,directPower:baseline.trace}:{}),
   ...(T.nac?{features:power().detect(T,r.region).features}:{}),method:selected.method,path:selected.path,window_s:end,waypoints,
   candidates:sorted.map(({path,battery,...item})=>item),direct:{...base,...baseline?.stats}};
 }
 function plan(p,T,ts,prop,api,progress){
  const sites=p.surface.sites,frames=[];
  const end=3600*Math.min(p.hours,Math.max(...sites.map(r=>r.rover?T.distance(r)*(1+p.surface.plan.detour/100)/r.speed:0)));
  const count=ts.filter(t=>t<end).length,stride=Math.max(1,Math.ceil(count/1024));
  for(let j=0;j<=count&&j<ts.length;j++){
   const t=ts[j],F=prop.advance(t);
   if(j%stride===0||j===count){
    frames.push({t,F:{...F,spice:F.spice.map(a=>a.slice())},states:prop.states.map(a=>a.slice())});
   }
  }
  return sites.map((r,i)=>{
   progress(.1+.35*i/sites.length);
   return r.rover?planOne(p,T,r,i,frames,api,ts):null;
  });
 }
 function finish(routes,rows){
  for(const [i,route] of routes.entries())if(route){
   if(route.plannedPower){
    for(const a of rows)for(const [mode,trace] of [['',route.plannedPower],['direct_',route.directPower]]){
     const sample=trace.get(a.time_s);
     for(const field of power().fields)a['rx'+i+'_'+mode+field]=sample[field];
    }
    delete route.plannedPower;delete route.directPower;
   }
   const read=k=>metrics(rows.map(a=>({time_s:a.time_s,position_m:a[k+'position_m'],time_error_ns:a[k+'time_error_ns']})),route.window_s);
   Object.assign(route.direct,read('rx'+i+'_direct_'));
   route.selected={...route.candidates[0],...read('rx'+i+'_')};
  }
  return routes;
 }
 return {hazards,inspect,track,search,plan,finish,metrics};
}
const AFSRoutes=(()=>{
 const standard=routeGrid(.25),close=routeGrid(.002);
 const small=routeGrid(.01),wide=routeGrid(.01,193);
 const model=T=>T.polar?(T.polar.n===97?small:wide):T.nac?close:standard;
 return {...standard,model,hazards:(T,...args)=>model(T).hazards(T,...args)};
})();
if(typeof module==='object')module.exports=AFSRoutes;
