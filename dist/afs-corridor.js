'use strict';
const AFSCorridor=(()=>{
 const node=typeof module==='object',P=node?require('./afs-polar'):AFSPolar;
 const Region=node?require('./afs-region'):AFSRegion;
 const sites=[...P.places,['Nobile Rim 2',-83.963,58.654],['Peak Near Cabeus B',-83.661,-69.014]];
 const N=192,S=1920,rad=Math.PI/180;
 const networks=[{name:'Mons Mouton · Nobile Rim 1',sites:[6,7]},{name:'South pole · Connecting Ridge',sites:[1,2]},{name:'All south polar regions',sites:[6,11,3,4,5,9,7,12,8,1,2,0,10]}];
 const defaults={region:0,start:6,end:7,slope:18,rough:3,speed:1,mask:5,count:16,alt:4800,capacity:2400,solar:200,
  priority:'balanced',utc:Date.UTC(2012,3,1),flight:true,revision:1};
 const bounds={slope:[1,45],rough:[.1,10],speed:[.3,5],mask:[0,45],count:[6,30],alt:[1000,10000],capacity:[100,30000],solar:[0,2000],utc:[Date.UTC(2009,0,1),Date.UTC(2050,0,1)]};
 const check=(v,msg)=>{if(!v)throw Error(msg);};
 function validate(p){
  check(p?.revision===1&&[0,1,2].includes(p.region)&&['balanced','distance','coverage'].includes(p.priority)&&typeof p.flight==='boolean'&&Number.isInteger(p.count)&&Object.keys(p).every(k=>k in defaults||['digest','samples','liveLro'].includes(k)),'Invalid traverse settings.');
  if(p.samples!=null)(node?require('./afs-reference'):AFSReference).validate({samples:p.samples,utc:p.utc,hours:1440});
  if('liveLro' in p)check(typeof p.liveLro==='boolean'&&(!p.liveLro||p.flight),'Invalid LRO selection.');
  if('digest' in p)check(/^[a-f0-9]{64}$/.test(p.digest),'Invalid atlas fingerprint.');
  for(const [k,[min,max]] of Object.entries(bounds))check(Number.isFinite(p[k])&&p[k]>=min&&p[k]<=(p.region===2&&k==='rough'?150:max),'Check '+k+' ('+min+' to '+(p.region===2&&k==='rough'?150:max)+').');
  for(const pt of [p.start,p.end])check(networks[p.region].sites.includes(pt)||(p.region===2?Region.valid(pt):Array.isArray(pt)&&pt.length===2&&pt.every(v=>Number.isInteger(v)&&Math.abs(v)<=200000)),'Select points in the same region.');
  check(JSON.stringify(p.start)!==JSON.stringify(p.end),'Choose two different endpoints.');
  return p;
 }
 const coords=i=>{
  if(Array.isArray(i))return i;
  const [,lat,lon]=sites[i];return Region.project(-lat,lon);
 };
 const label=i=>Array.isArray(i)?i.join(', ')+' m':sites[i][0];
 const sha=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join('');
 async function inflate(b,size){
  const data=new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer());
  check(data.length===size,'Image tile has an invalid length.');return data;
 }
 async function open(atlas,region,notify=()=>{},request=path=>fetch(path,{signal:AbortSignal.timeout(45000)})){
  const keys=Object.keys(atlas.images).filter(k=>+(+k.split(',')[0]<20)===region);
  check(keys.length,'No tiles in this region.');
  const xs=keys.map(k=>+k.split(',')[0]),ys=keys.map(k=>+k.split(',')[1]),x0=Math.min(...xs),y0=Math.max(...ys);
  const w=(Math.max(...xs)-x0+1)*N,h=(y0-Math.min(...ys)+1)*N,left=x0*S-S/2,top=y0*S+S/2;
  const sampleX=(x)=>x*100+21639.5,sampleY=y=>21639.5-y*100;
  const source={},dem=new Map(),shade=new Uint8Array(w*h),flags=new Uint8Array(w*h).fill(8);
  const jobs=[],stats={hits:0,stored:0,requests:0,bytes:0,images:keys.length,dem:0};
  const cache=typeof caches==='undefined'?null:await caches.open('grp-corridor-v1').catch(()=>null);
  const verified=async(b,e)=>b.byteLength===e.size&&await sha(b)===e.id;
  const pending=new Map();
  function load(e){
   if(!pending.has(e.id))pending.set(e.id,read(e).finally(()=>pending.delete(e.id)));
   return pending.get(e.id);
  }
  async function read(e){
   const path='/polar-data/atlas/'+e.id;
   const saved=await cache?.match(path).catch(()=>null);
   if(saved){
    const b=await saved.arrayBuffer();if(await verified(b,e)){stats.hits++;return b;}
    await cache.delete(path).catch(()=>{});
   }
   for(let i=0;i<3;i++)try{
    const r=await request(path);
    check(r.ok,'Archive block unavailable ('+r.status+').');
    const b=await r.arrayBuffer();check(await verified(b,e),'Archive integrity check failed.');
    stats.requests++;stats.bytes+=b.byteLength;
    if(cache)try{await cache.put(path,new Response(b));stats.stored++;}catch{}
    return b;
   }catch(e){if(i===2)throw e;await new Promise(r=>setTimeout(r,500*(i+1)));}
  }
  const need=new Set();
  for(const key of keys){
   const [i,j]=key.split(',').map(Number),u=(i-x0)*N,v=(y0-j)*N;
   const entry=atlas.preview[key];
   source[key]=[entry.id,atlas.images[key].id];
   jobs.push(async()=>{
    const a=await inflate(await load(entry),2*N*N);
    for(let r=0;r<N;r++){
     shade.set(a.subarray(r*N,(r+1)*N),u+(v+r)*w);
     flags.set(a.subarray(N*N+r*N,N*N+(r+1)*N),u+(v+r)*w);
    }
   });
   const x=21640+i*N,y=21640-j*N;
   for(let a=(y-600)>>9;a<=((y+600)>>9);a++)for(let b=(x-600)>>9;b<=((x+600)>>9);b++)need.add(85*a+b);
  }
  // The footprint includes 5 km of surrounding terrain for ray tracing.
  for(const n of need){
   const entry=atlas.terrain[n];check(entry,'A terrain tile is missing near the edge of the route.');
   source['dem'+n]=entry.id;stats.dem++;
   jobs.push(async()=>dem.set(n,await P.unpack(await load(entry))));
  }
  const digest=await sha(new TextEncoder().encode(JSON.stringify(source)));
  let done=0,next=0;
  async function worker(){while(next<jobs.length){await jobs[next++]();notify('Stitching tiles · '+(++done)+' / '+jobs.length+' · '+stats.hits+' from cache');}}
  await Promise.all(Array.from({length:5},worker));
  function at(a,b){return dem.get(85*(b>>9)+(a>>9))?.[(b&511)*512+(a&511)]??NaN;}
  function sample(x,y){
   const u=sampleX(x),v=sampleY(y),i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j;
   const z=(at(i,j)*(1-a)+at(i+1,j)*a)*(1-b)+(at(i,j+1)*(1-a)+at(i+1,j+1)*a)*b;
   check(Number.isFinite(z)&&Math.abs(z)<12500,'Missing elevation on a route or horizon ray.');return z;
  }
  const point=i=>[left+10*(i%w)+5,top-10*Math.floor(i/w)-5];
  const cell=(x,y)=>{const u=Math.floor((x-left)/10),v=Math.floor((top-y)/10);return u<0||u>=w||v<0||v>=h?-1:u+w*v;};
  const slopes=new Float32Array(w*h),rough=new Float32Array(w*h),height=new Float32Array(w*h);
  notify('Screening slopes, missing imagery and crater rims…');
  const offsets=[[1,0],[0,1],[1,1],[1,-1]];
  for(const key of keys){
   const [tx,ty]=key.split(',').map(Number);
   for(let y=0;y<N;y++)for(let x=0;x<N;x++){
    const i=(tx-x0)*N+x+((y0-ty)*N+y)*w,a=21640+tx*N-96+x,b=21640-ty*N-96+y,m=at(a,b);
    let grade=0,r=0,bottom=true;
    height[i]=m;
    for(const [dx,dy] of offsets){
     const u=at(a+dx,b+dy)-m,v=at(a-dx,b-dy)-m;
     grade=Math.max(grade,Math.max(Math.abs(u),Math.abs(v))/(dx&&dy?14.14213562373:10));
     r=Math.max(r,Math.abs(u+v)/2);if(Math.min(u,v)<0)bottom=false;
    }
    slopes[i]=Math.atan(grade)/rad;rough[i]=r;
    if(!Number.isFinite(grade)||Math.abs(m)>12500){flags[i]|=1;continue;}
    if(bottom)for(const d of [2,3,4]){
     let count=0,sum=0;
     for(const [dx,dy] of offsets)for(const sign of [-1,1]){
      const l=sign*(dx&&dy?Math.round(d*.7071):d),t=at(a+dx*l,b+dy*l)-m;
      sum+=t;if(t>.5)count++;
     }
     if(count>=7&&sum>12){
      for(let dy=-d-1;dy<=d+1;dy++)for(let dx=-d-1;dx<=d+1;dx++)
       if(Math.hypot(dx,dy)<=d+.9&&i%w+dx>=0&&i%w+dx<w)flags[i+dy*w+dx]|=4;
      break;
     }
    }
   }
  }
  const initialStats={...stats};
  let recent=new Map();
  async function full(k){
   if(!recent.has(k)){
    const a=await inflate(await load(atlas.images[k]),S*S);
    if(recent.size>=5)recent.delete(recent.keys().next().value);
    recent.set(k,a);
   }
   return recent.get(k);
  }
  async function detail(x,y){
   const a=Math.round(x)-150,b=Math.round(y)+150,pixels=new Uint8Array(300**2);
   for(const k of keys){
    const [i,j]=k.split(',').map(Number),u=i*S-S/2-a,v=b-j*S-S/2;
    if(u>=300||v>=300||u<=-S||v<=-S)continue;
    const image=await full(k);
    for(let r=Math.max(v,0);r<Math.min(v+S,300);r++){
     const t=(r-v)*S-u,l=Math.max(0,u);
     pixels.set(image.subarray(t+l,t+Math.min(300,u+S)),r*300+l);
    }
   }
   return pixels;
  }
  async function pin(route,progress=notify,current=()=>true){
   check(cache,'Device storage is unavailable in this browser.');
   const tiles=route?[...new Set(route.map(r=>Math.round(r.grid_x_m/S)+','+Math.round(r.grid_y_m/S)))]:keys;
   for(const [i,k] of tiles.entries()){
    if(!current())return;
    const before=stats.stored+stats.hits;
    await load(atlas.images[k]);
    check(stats.stored+stats.hits>before,'Device cache full. Previously cached tiles remain available.');
    if(current())progress('Caching 1 m imagery · '+(i+1)+' / '+tiles.length);
   }
  }
  return {region,w,h,left,top,point,cell,shade,flags,slopes,rough,height,sample,detail,pin,stats:initialStats,keys,digest,source,
   bytes:keys.reduce((s,k)=>s+atlas.images[k].size,0),sectors:[...new Set(keys.flatMap(k=>atlas.images[k].sectors))]};
 }
 function search(g,p){
  const {w,h,slopes,rough,flags,point,cell}=g,size=w*h,step=g.step||10;
  const open=new Uint8Array(size);
  for(let i=0;i<size;i++)if(!flags[i]&&slopes[i]<=p.slope&&rough[i]<=p.rough)open[i]=1;
  const points=[p.start,p.end].map(coords);
  const groups=new Int32Array(size),queue=new Int32Array(size);
  let group=0;
  function flood(seed){
   if(groups[seed])return groups[seed];
   group++;let n=1;queue[0]=seed;groups[seed]=group;
   for(let k=0;k<n;k++){
    const i=queue[k],x=i%w;
    for(const j of [i-w,i+w,x?i-1:-1,x+1<w?i+1:-1])if(open[j]&&!groups[j]){groups[j]=group;queue[n++]=j;}
   }
   return group;
  }
  function candidates([x,y],key){
   const best=new Map(),radius=Array.isArray(key)?0:g.region===2?Math.ceil(1500/step)*step:900;
   for(let a=x-radius;a<=x+radius;a+=step)for(let b=y-radius;b<=y+radius;b+=step){
    const k=cell(a,b);if(!open[k])continue;
    const [u,v]=point(k),d=Math.hypot(x-u,y-v);
    if(radius&&d>radius)continue;
    const id=flood(k);if(!best.has(id)||best.get(id).d>d)best.set(id,{i:k,d});
   }
   return best;
  }
  const ends=candidates(points[0],p.start),targets=candidates(points[1],p.end);
  const possible=[...ends].filter(([k])=>targets.has(k)).map(([k,a])=>[a,targets.get(k)]).sort(([a,b],[c,d])=>a.d+b.d-c.d-d.d);
  if(!possible.length)return {open,error:!ends.size||!targets.size?'An endpoint is excluded by the terrain or imagery screen. Choose a clear cell on the map.':'No connected route within these tiles and limits. Choose another endpoint or review the slope and roughness thresholds.'};
  const [start,end]=possible[0],goal=end.i,tx=goal%w,ty=Math.floor(goal/w);
  if(start.i===goal)return {open,error:'Choose points in different '+step+' m cells.'};
  const score=new Float64Array(size),from=new Int32Array(size),done=new Uint8Array(size);
  function path(penalty){
   const heap=[];score.fill(Infinity);done.fill(0);
   function push(i,c,parent){
    score[i]=c;from[i]=parent;
    const a=Math.abs(i%w-tx),b=Math.abs(Math.floor(i/w)-ty),f=c+Math.max(a,b)+(Math.SQRT2-1)*Math.min(a,b);
    let k=heap.length;
    while(k&&heap[(k-1)>>1].f>f){heap[k]=heap[(k-1)>>1];k=(k-1)>>1;}
    heap[k]={i,f};
   }
   push(start.i,0,-1);
   while(heap.length){
    const i=heap[0].i,last=heap.pop();
    if(heap.length){
     let k=0;
     while(k*2+1<heap.length){
      let m=k*2+1;if(m+1<heap.length&&heap[m+1].f<heap[m].f)m++;
      if(heap[m].f>=last.f)break;
      heap[k]=heap[m];k=m;
     }
     heap[k]=last;
    }
    if(done[i])continue;
    done[i]=1;if(i===goal)break;
    for(let v=-1;v<=1;v++)for(let u=-1;u<=1;u++){
     const j=i+u+v*w;
     if(!open[j]||done[j]||i%w+u<0||i%w+u>=w||u&&v&&(!open[i+u]||!open[i+v*w]))continue;
     const c=score[i]+(u&&v?Math.SQRT2:1)*(1+penalty*((slopes[j]/p.slope)**2+.3*rough[j]/p.rough));
     if(c<score[j])push(j,c,i);
    }
   }
   check(done[goal],'No continuous route found.');
   const path=[];
   for(let i=goal;i!==-1;i=from[i])path.push(i);
   let d=0;
   return path.reverse().map((i,k,list)=>{
    if(k)d+=Math.abs(i-list[k-1])===1||Math.abs(i-list[k-1])===w?step:step*Math.SQRT2;
    const [x,y]=point(i);return [x/1000,y/1000,d/1000,i];
   });
  }
  const tracks=[path(0),path(2)];
  if(tracks[0].length===tracks[1].length&&tracks[0].every((r,i)=>r[3]===tracks[1][i][3]))tracks.pop();
  return {open,tracks,offsets:[start.d,end.d]};
 }
 async function simulate(g,track,p,notify=()=>{}){
  const L=node?require('./lunar'):Lunar,M=node?require('./afs-mission'):AFSMission;
  const T=node?require('./afs-terrain'):AFSTerrain,S=node?require('./afs-spice'):AFSSpice,V=node?require('./afs-traverse'):AFSTraverse;
  const length=track.at(-1)[2],duration=length*3600/p.speed;
  const hours=duration/3600;
  const r={region:0,rover:true,x:track[0][0],y:track[0][1],track,speed:p.speed,mast:2};
  const terrain=T.terrainGrid({area:{},atlas:true,tile:true,sample:g.sample,size:3,step:g.region===2?.08:.01,regional:g.region===2,radius:1737.4,regions:[{}],
   locate:(x,y)=>P.position(x*1000,y*1000),axes:(x,y)=>P.axes(x*1000,y*1000)});
  const setting={...M.defaults,hours,utc:p.utc,mask:p.mask,count:p.count,alt:p.alt,fieldModel:'grgm1200a',
   ...(p.flight?{orbitSource:'spice-lro',spiceCache:p.liveLro?'naif':'week'}:{}),outage:0};
  check(p.utc+duration*1000<Date.UTC(2050,0,1),'Keep the entire traverse within 2009–2049 UTC.');
  if(p.liveLro)check(p.utc>=Date.UTC(2010,0,2)&&p.utc+duration*1000<=Date.UTC(2026,8,14)&&hours<=168,'Choose up to seven days of LRO data within 2 Jan 2010 – 13 Sep 2026 or select simulated orbits.');
  else if(p.flight)check(p.utc>=Date.UTC(2012,3,1)&&p.utc+duration*1000<=Date.UTC(2012,3,8),'The LRO replay covers April 1–7, 2012 UTC. Move the start earlier in the week or choose simulated orbits.');
  const config={...setting,surface:{sigma:1,plan:{power:{...V.defaults,capacity:p.capacity,solar:p.solar}}}};
  const ts=track.map(t=>t[2]*3600/p.speed),spice=p.flight?await S.load(setting,ts,notify):null;
  const orbit=M.propagate(setting,1,spice),station=terrain.prepare(config,r,M.ground);
  const power=V.powerModel(config,terrain,r).evaluate(track,ts);
  const rows=[],links=[];
  let initial=null,shift=0,previous=0,kinetic=0,previousK=0,coverage=0,blocked=0,gap=0,maxGap=0,minG=Infinity,maxG=-Infinity;
  let sumM=0,sumT=0,sumG=0;
  function fit(used,adjust){
   const a=L.solve(adjust?used.map(l=>({...l,bias_m:l.bias_m-adjust(l)*L.C/1e9})):used);
   return a&&a.pdop<=1000?a:null;
  }
  for(let j=0;j<ts.length;j++){
   const t=ts[j],dt=(ts[j+1]??t)-t,F=orbit.advance(t),site=station(F,t);
   if(!j)initial=M.ground({...setting,lat:site.location.latitude_deg,lon:site.location.longitude_deg,height:1737.4-L.R+(site.location.terrain_m+2)/1000},F.high);
   const fixed=initial(F),delta=site.phi-fixed.phi,kDelta=.5*(fixed.v**2-site.v**2);
   if(j)kinetic+=(previousK+kDelta)*(t-ts[j-1])*5e8/L.C**2;
   previousK=kDelta;
   if(j)shift+=(previous+delta)*(t-ts[j-1])*5e8/L.C**2;
   previous=delta;
   const pos=site.pos,radius=Math.hypot(...pos),a=[0,0,0,0,0,0],Tide=site.T;
   site.high.replay(pos,site,a);
   for(let i=0;i<3;i++)a[i+3]+= -site.high.mu*pos[i]/radius**3+Tide[i]*pos[i];
   const [x,y,z]=pos;
   a[3]+=Tide[3]*y+Tide[4]*z;a[4]+=Tide[3]*x+Tide[5]*z;a[5]+=Tide[4]*x+Tide[5]*y;
   const acc=1000*Math.hypot(a[3],a[4],a[5]);
   minG=Math.min(acc,minG);maxG=Math.max(acc,maxG);
   const signals=orbit.states.map((y,i)=>M.link(setting,site,i===0&&F.spice?F.spice[0]:y,i+1,0,i===0&&!!F.spice));
   const used=signals.filter(l=>l.used),screened=signals.filter(l=>l.blocked).length;
   const good=fit(used),noG=fit(used,l=>l.gravity_ns),raw=fit(used,l=>l.gravity_ns+l.motion_ns-l.shapiro_ns);
   const frozen=good?fit(used,()=>-shift):null,primary=signals[0],k=track[j][3];
   const deltaXYZ=good?Math.hypot(frozen.east_m-good.east_m,frozen.north_m-good.north_m,frozen.up_m-good.up_m):null;
   const id1Position=F.spice?.[0]||orbit.states[0];
   const radial=Math.hypot(...id1Position.slice(0,3)),monopole=1000*F.high.mu/(radial*radial);
   blocked+=screened*dt;
   if(good){coverage+=dt;gap=0;sumM+=dt*good.position_m**2;sumT+=dt*good.clock_ns**2;sumG+=dt*noG.clock_ns**2;}
   else{gap+=dt;maxGap=Math.max(maxGap,gap);}
   rows.push({utc:new Date(Math.round(p.utc+t*1000)).toISOString(),time_s:t,...site.location,grid_x_m:track[j][0]*1000,grid_y_m:track[j][1]*1000,
    slope_deg:g.slopes[k],roughness_m:g.rough[k],surface_g_m_s2:acc,site_potential_J_kg:site.phi,tidal_J_kg:site.tidal,delta_potential_J_kg:delta,
    rover_vs_start_ps:shift*1000,motion_vs_start_ps:kinetic*1000,proper_vs_start_ps:(shift+kinetic)*1000,
    local_rate_ps_day:delta*86400e12/L.C**2,range_equivalent_mm:shift*L.C/1e6,
    frozen_clock_delta_ps:good?(frozen.clock_ns-good.clock_ns)*1000:null,frozen_position_delta_m:deltaXYZ,
    id1_altitude_km:primary.altitude_km,id1_acceleration_m_s2:primary.gravity_m_s2,id1_minus_point_mass_um_s2:(primary.gravity_m_s2-monopole)*1e6,
    image_dn:g.shade[k],links:used.length,blocked:screened,pdop:good?.pdop??null,
    position_m:good?.position_m??null,clock_ns:good?.clock_ns??null,without_gravity_ns:noG?.clock_ns??null,without_gravity_m:noG?.position_m??null,
    uncorrected_ns:raw?.clock_ns??null,uncorrected_m:raw?.position_m??null,id1_visible:primary.used,id1_gravity_ns:primary.gravity_ns,
    id1_doppler_hz:primary.used?primary.doppler_hz:null,...power.trace.get(t)});
   links.push(signals.map(l=>[l.id,l.el,l.az,l.used?1:0,l.blocked?1:0,l.range_km,l.gravity_ns,l.motion_ns,l.shapiro_ns,l.doppler_hz,l.horizon_deg,l.gravity_rate_ns_day]));
  }
  const rms=s=>coverage?Math.sqrt(s/coverage):null;
  return {rows,links,orbit:spice?.meta||'Simulated constellation',summary:{distance_km:length,hours,coverage_pct:coverage/duration*100,
   longest_gap_s:maxGap,average_blocked:blocked/duration,rms_m:rms(sumM),rms_ns:rms(sumT),no_gravity_rms_ns:rms(sumG),min_g:minG,max_g:maxG,
   rover_vs_start_ps:shift*1000,...power.stats}};
 }
 const linkNames=['id','el_deg','az_deg','used','blocked','range_km','gravity_ns','motion_ns','shapiro_ns','doppler_hz','horizon_deg','gravity_rate_ns_day'];
 async function plan(g,p,notify=()=>{}){
  validate(p);check(g.region===p.region&&(!p.digest||p.digest===g.digest),'Study fingerprint differs from the atlas. Start a new study to use the current tiles.');
  notify('Searching connected '+(g.step||10)+' m cells…');
  let {open,tracks,error,offsets}=search(g,p);
  if(error)return {open,error};
  if(g.prepare)await g.prepare(tracks);
  // The coarse model can smooth steep terrain. Exclude segments that fail the native grade check.
  let detours=0;
  if(g.step===320){
   const exclusions=new Set(),mask=g.flags.slice();
   let best=Infinity;
   for(let pass=0;pass<5;pass++){
    const failures=tracks.map(t=>g.checkSegments(t,p));
    best=Math.min(...failures.map(a=>a.length));
    if(!best)break;
    const before=exclusions.size;
    failures.forEach((list,i)=>{
     for(const {waypoint:j} of list){
      const path=tracks[i];
      for(const index of [j-1,j]){
       if(index===0||index===path.length-1)continue;
       const k=path[index][3];
       exclusions.add(k);mask[k]|=16;
      }
     }
    });
    if(before===exclusions.size)break;
    notify('Rechecking detour at 80 m · pass '+(pass+1));
    const next=search({...g,flags:mask},p);
    if(next.error)break;
    await g.prepare(next.tracks);
    const count=Math.min(...next.tracks.map(t=>g.checkSegments(t,p).length));
    if(count>best)break;
    ({open,tracks,offsets}=next);detours++;
   }
  }
  const options=[];
  for(const [i,t] of tracks.entries()){
   notify('Computing lunar gravity, terrain shadows and AFS · route '+(i+1)+' of '+tracks.length);
   const run=await simulate(g,t,p,notify),s=run.summary;
   const score=(s.minimum_pct<15?10000:0)+s.distance_km/tracks[0].at(-1)[2]+(100-s.coverage_pct)*(p.priority==='coverage'?1:.03)+(p.priority==='balanced'? .03*(s.rms_m??100)+.005*(s.rms_ns??1000)+.002*(100-s.minimum_pct):0);
   const impact=(node?require('./afs-impact'):AFSImpact).analyze(run.rows,p.samples);
   const warnings=g.checkSegments?.(t,p)||[];
   for(const row of run.rows)row.native_grade_flag=false;
   for(const w of warnings)run.rows[w.waypoint].native_grade_flag=true;
   options.push({...run,impact,warnings,name:i?'Gentler terrain':'Shortest path',score});
  }
  if(p.priority!=='distance')options.sort((a,b)=>Number(!!a.warnings.length)-Number(!!b.warnings.length)||a.score-b.score);
  return {open,offsets,detours,grid_m:g.step||10,config:{...p,digest:g.digest},tiles:{...g.source},sectors:g.sectors,linkNames,options};
 }
 return {open,validate,search,networks,defaults,label,coords,plan,linkNames};
})();
if(typeof module==='object')module.exports=AFSCorridor;
