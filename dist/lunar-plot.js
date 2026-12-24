'use strict';
const LunarPlot=(()=>{
 const L=Lunar,rad=Math.PI/180,cols=['#7de9d9','#ffc06e','#bd9aff','#75bfff'],muted='#aabece';
 const fmt=(x,n=4)=>x==null?'—':Number(x.toPrecision(n)).toString();
 const layers={rate:'Clock rate · ns/day',drift:'Projected drift · ns',range:'One-way equivalent · m',gravity:'Inward acceleration · m/s²',potential:'Potential difference · J/kg',tide:'External tidal potential · J/kg',sync:'Holdover limit · hours'};
 let cache,cellKey='',field,points;
 function init(canvas,H){
  const w=canvas.clientWidth||600,h=H||Math.round(.5*w);
  canvas.width=w*2;canvas.height=h*2;
  const c=canvas.getContext('2d');c.scale(2,2);c.lineJoin='round';c.lineCap='round';
  return {w,h,c};
 }
 function text(c,x,y,t,color=muted,align='center',size=13){
  c.fillStyle=color;c.font='500 '+size+'px system-ui';c.textAlign=align;c.fillText(t,x,y);
 }
 function path(c,pts,color,width=1){
  c.strokeStyle=color;c.lineWidth=width;c.beginPath();
  let on=false;
  for(const pt of pts){
    if(!pt){on=false;continue;}
    if(on)c.lineTo(...pt);else c.moveTo(...pt);on=true;
  }
  c.stroke();
 }
 function dot(c,x,y,r,color,edge='#091425'){
  c.fillStyle=color;c.strokeStyle=edge;c.lineWidth=1.5;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();c.stroke();
 }
 const palette=[[42,63,145],[25,139,192],[83,211,218],[247,232,168],[251,143,78],[175,57,87]];
 function color(t){
  const v=Math.max(0,Math.min(4.99999,5*t)),i=Math.floor(v);
  return palette[i].map((x,k)=>Math.round(x+(palette[i+1][k]-x)*(v-i)));
 }
 function atlasData(s,data){
  const key=[s.height,s.degree].join();
  if(key!==cellKey){
    cellKey=key;field=Gravity.grid(Gravity.field({...Gravity.defaults(),degree:s.degree,height:s.height},'full'),360,181);
    points=Array.from(field.values,(_,i)=>L.unitSite(90-Math.floor(i/360),i%360-180));
  }
  const row=data.rows[s.frame],a=data.stations[0],env=s.tides?L.environment(s.ms+row.time_s*1000):[],base=L.rate(a,env);
  const values=field.values.map((g,i)=>{
    const u=points[i],radius=a.radius,phi=field.potentials[i]-Gravity.models.moon.gm*1e6/radius;
    const tide=L.tide({u,radius},env),v2=(L.W*radius*1000)**2*(1-u[2]**2);
    const rate=((phi+tide-v2/2)/L.C**2-base)*L.D*1e9;
    switch(s.layer){
      case 'rate':return rate;
      case 'drift':return rate*s.days;
      case 'range':return rate*s.days*L.C*1e-9;
      case 'gravity':return g+Gravity.models.moon.gm*1000/radius**2;
      case 'potential':return phi-a.phi;
      case 'tide':return tide;
      case 'sync':return Math.abs(rate)<1e-11?Infinity:24*s.tolerance/Math.abs(rate);
    }
  });
  const sorted=values.filter(Number.isFinite).sort(),lo=sorted[Math.floor(.02*sorted.length)]??0,hi=sorted[Math.floor(.98*sorted.length)]??0;
  cache={values,lo,hi};return cache;
 }
 function atlas(canvas,s,result){
  const {values,lo,hi}=atlasData(s,result),{c,w,h}=init(canvas);
  const image=document.createElement('canvas');image.width=360;image.height=181;
  const ctx=image.getContext('2d'),pixels=ctx.createImageData(360,181);
  for(let i=0;i<values.length;i++){
    const t=hi===lo?.5:(values[i]-lo)/(hi-lo);
    pixels.data.set([...color(t),255],i*4);
  }
  ctx.putImageData(pixels,0,0);c.drawImage(image,0,0,w,h);
  c.setLineDash([3,5]);
  for(let i=1;i<12;i++)path(c,[[w*i/12,0],[w*i/12,h]],'#102e5260');
  for(let i=1;i<6;i++)path(c,[[0,h*i/6],[w,h*i/6]],'#102e5260');
  c.setLineDash([]);
  result.stations.forEach(({lat,lon},i)=>{
    const x=Math.min(w-12,Math.max(12,(lon+180)*w/360)),y=Math.max(12,Math.min(h-12,(90-lat)*h/180));
    dot(c,x,y,11,i===s.target?'#fff2b9':'#101c34','#fff');text(c,x,y+4,L.sites[i],i===s.target?'#101c34':'white');
  });
  return [fmt(lo,6),layers[s.layer],fmt(hi,6)];
 }
 function atlasRows(){
  return Array.from(cache.values,(v,i)=>({lat_deg:90-Math.floor(i/360),east_deg:i%360-180,value:Number.isFinite(v)?v:'unbounded'}));
 }
 function sky(canvas,s,out){
  const {c,w,h}=init(canvas,Math.min(400,canvas.clientWidth||380)),x=w/2,y=h/2,r=h*.395;
  for(let k=1;k<=3;k++)dot(c,x,y,k===1?r:k===2?r*2/3:r/3,k===1?'#0e2340':k===2?'#12314a':'#143954','#486789');
  for(let i=0;i<8;i++)path(c,[[x,y],[x+r*Math.sin(i*Math.PI/4),y+r*Math.cos(i*Math.PI/4)]],'#49647f80');
  text(c,x,y-r-9,'N');text(c,x,y+r+17,'S');text(c,x-r-14,y+4,'W');text(c,x+r+14,y+4,'E');
  c.setLineDash([3,5]);path(c,Array.from({length:121},(_,i)=>{
    const a=3*i*rad,mask=s.mask+(s.scenario==='landing'?s.terrain*(.5+.5*Math.cos(3*a))*Math.exp(-(out.rows[s.frame].height_km-s.height)/3):0);
    return [x+r*(1-Math.min(90,mask)/90)*Math.sin(a),y-r*(1-Math.min(90,mask)/90)*Math.cos(a)];
  }),'#ff997b',1.5);c.setLineDash([]);
  out.sky.forEach((l,i)=>{
    if(l.elevation_deg<0)return;
    const a=l.az_deg*rad,d=r*(1-l.elevation_deg/90),X=x+d*Math.sin(a),Y=y-d*Math.cos(a);
    dot(c,X,Y,10,l.visible?cols[i%3]:'#75879d');text(c,X,Y+4,l.id,'#061222','center',12);
  });
  return ['NASA · teal','ESA · amber','JAXA · violet'];
 }
 function acquisition(canvas,s,out){
  const {w,h,c}=init(canvas,255),x=68,y=14,dx=(w-x-16)/33,dy=(h-54)/17;
  for(const b of out.bins){
    const i=b.delay_chips+16,j=(2000-b.doppler_Hz)/250,a=x+i*dx,v=y+j*dy;
    const t=Math.max(0,1+10*Math.log10(Math.max(1e-12,b.power/out.peak.power))/24);
    c.fillStyle='rgb('+color(t).join(',')+')';c.fillRect(a,v,dx+.3,dy+.3);
    if(b===out.peak){c.lineWidth=2;c.strokeStyle='#fff';c.strokeRect(a+1,v+1,dx-2,dy-2);}
  }
  for(let i=0;i<=16;i+=4)text(c,x-6,y+(i+.5)*dy+4,2000-250*i,muted,'right',12);
  for(let i=0;i<=32;i+=8)text(c,x+(i+.5)*dx,h-23,i-16);
  text(c,w/2,h-5,'Code delay · chips');text(c,32,12,'Hz');return ['−24 dB','Relative correlation power','Peak · 0 dB'];
 }
 function chart(canvas,rows,keys,index,scatter=false){
  const {w,h,c}=init(canvas,218),start=rows[0].time_s,end=rows.at(-1).time_s;
  const vals=rows.flatMap(v=>keys.map(k=>v[k])).filter(Number.isFinite);
  if(!vals.length){text(c,w/2,h/2,'No solution in this interval.');return;}
  let low=Math.min(...vals),high=Math.max(...vals);if(low===high){high+=Math.max(1e-14,Math.abs(low)*.01);low-=Math.max(1e-14,Math.abs(low)*.01);}
  const u=end>=172800?86400:end>=3600?3600:1,unit=u===1?'s':u===3600?'h':'d';
  const X=t=>78+(w-105)*(end===start?.5:(t-start)/(end-start)),Y=v=>h-34-(h-52)*(v-low)/(high-low);
  for(let i=0;i<=4;i++){
    const v=low+(high-low)*i/4,y=Y(v);path(c,[[78,y],[w-27,y]],'#2b405e');text(c,71,y+4,fmt(v,3),muted,'right',12);
    if(start===end&&i||w<460&&i%2)continue;
    const t=start+(end-start)*i/4;text(c,X(t),h-10,fmt(t/u,3)+' '+unit,muted,'center',12);
  }
  keys.forEach((k,j)=>{
    const pts=rows.map(v=>Number.isFinite(v[k])?[X(v.time_s),Y(v[k])]:null);
    if(!scatter||j)path(c,pts,cols[j],2);
    if(scatter&&!j||pts.some(p=>!p))for(const p of pts)if(p)dot(c,...p,2.8,cols[j]);
  });
  if(rows[index]){
    const row=rows[index],x=X(row.time_s);path(c,[[x,9],[x,h-29]],'#f6e9c8aa');
    keys.forEach((k,j)=>{if(Number.isFinite(row[k]))dot(c,x,Y(row[k]),4.5,cols[j]);});
  }
 }
 return {fmt,cols,layers,atlas,atlasRows,acquisition,sky,chart};
})();
