'use strict';
const MetricPanels=(()=>{
  const cases=new Map(MetricCases.map((c,i)=>['metric-'+i,c]));
  const defaults={t:0,v:.65,R:1.25,w:.8,C:.22,H:.12};
  const labels={t:'Time',v:'Flow',R:'Radius',w:'Width',C:'Mass',H:'Rate'};
  const controls=document.getElementById('metric-controls');
  const slots=['model','second-model'].map((id,i)=>{
    const select=document.getElementById(id),group=document.createElement('optgroup');
    group.label='Metric Lab';
    for(const [key,c] of cases)group.append(new Option(c.name,key));
    select.append(group);
    const node=document.createElement('fieldset');
    controls.append(node);
    return {select,node,params:null,key:null};
  });
  function sync(saved){
    slots.forEach((slot,i)=>{
      const key=slot.select.value,c=cases.get(key);
      slot.node.hidden=!c || (i===1 && !byId('compare').checked);
      if(!c){slot.key=null;slot.params=null;return;}
      if(slot.key===key && !saved)return;
      slot.key=key;
      const legend=document.createElement('legend');
      legend.textContent=(i?'B':'A')+' · '+c.name;
      slot.node.replaceChildren(legend);
      slot.params={};
      for(const k of Object.keys(defaults)){
        slot.params[k]=saved?.[i]?.[k]??c[k]??defaults[k];
        if(k!=='t'&&!new RegExp('\\b'+k+'\\b').test(c.formulas.join(' ')))continue;
        const label=document.createElement('label'),input=document.createElement('input');
        input.type='number';input.step='any';input.value=slot.params[k];
        label.textContent=labels[k]+' '+k;
        input.onchange=()=>{
          if(!valid(k,input.valueAsNumber)){input.value=slot.params[k];return;}
          slot.params[k]=input.valueAsNumber;
          cancelTransaction();queue();
        };
        label.append(input);slot.node.append(label);
      }
    });
    controls.hidden=slots.every(s=>s.node.hidden);
    byId('edit-second').disabled=cases.has(slots[1].select.value);
    byId('edit-model').hidden=cases.has(slots[0].select.value);
  }
  function valid(k,n){
    return Number.isFinite(n)&&Math.abs(n)<=100 && (!['R','w'].includes(k)||n>0);
  }
  function parameters(){return slots.map(s=>s.params?{...s.params}:null);}
  function settings(id,index,saved){
    const p=saved?saved[index]:slots[index].params;
    if(!p||!Object.keys(defaults).every(k=>valid(k,p[k])))throw Error('Invalid Metric Lab parameters.');
    return {model:id,tensor:true,p:Object.fromEntries(Object.keys(defaults).map(k=>[k,p[k]]))};
  }
  function supported(settings,field){
    if(field==='scalar'||field==='cross')return settings.every(s=>s.tensor);
    if(field==='nec')return settings.every(WarpNec.supported);
    return ['rho','clock'].includes(field)||!settings.some(s=>s.tensor);
  }
  function notes(id){
    const c=cases.get(id),section=document.createElement('section');
    const title=document.createElement('h3'),text=document.createElement('p'),link=document.createElement('a');
    title.textContent=c.name;text.textContent=c.note;
    link.textContent='Metric Lab reference ↗';link.href=c.url;
    section.append(title,text,link);
    c.formulas.forEach((formula,i)=>{
      const line=document.createElement('p');line.className='formula';
      line.textContent='g'+TensorLab.pairs[i].join('')+' = '+formula;
      section.append(line);
    });
    return section;
  }
  const nx=80,ny=48;
  function bounds(id){
    const c=cases.get(id);
    return id==='metric-4'||id==='metric-7'?c.box:[-extent,extent,-vertical,vertical];
  }
  function numeric(id){
    return {box:bounds(id),grid:[nx,ny],affineStep:.04,maxSteps:420,launch:'stationary +x'};
  }
  async function calculate({snapshot:{model,p},field,rays},signal){
    const c=cases.get(model),metric=TensorLab.compile(c.formulas,p);
    const box=bounds(model),[l,r,b,t]=box;
    const depth=model==='metric-4'||model==='metric-7'?Math.PI:vertical;
    const values=new Float64Array(nx*ny),cloud=[],trace=[];
    const x0=(l+r)/2;
    let min=0,max=0,unavailable=false,validCount=0;
    const sample=(x,y,z,f=field)=>{
      try{
        const v=MetricPaths.sample(metric,[p.t,x,y,z],f==='cross'?'shift':f);
        if(Number.isFinite(v))return v;
      }catch{/* A chart singularity invalidates this sample only. */}
      return NaN;
    };
    const tick=async()=>{
      await new Promise(resolve=>setTimeout(resolve,0));
      if(signal?.aborted)throw new DOMException('Cancelled','AbortError');
    };
    for(let j=0;j<ny;j++){
      if(j%4===0)await tick();
      const y=t-(t-b)*(j+.5)/ny;
      for(let i=0;i<nx;i++){
        const x=l+(r-l)*(i+.5)/nx,v=sample(x,y,0);
        values[j*nx+i]=v;
        if(Number.isFinite(v)){validCount++;min=Math.min(min,v);max=Math.max(max,v);}
        else unavailable=true;
        if(!(j%2||i%2))cloud.push([x,y,0,v]);
      }
    }
    // Sample off-axis sections directly. No assumed symmetry or copied meridians.
    for(let j=0;j<24;j++){
      if(j%3===0)await tick();
      const z=depth*((j+.5)/12-1);
      for(let i=0;i<40;i++){
        const x=l+(r-l)*(i+.5)/40;
        cloud.push([x,0,z,sample(x,0,z)]);
      }
      for(let i=0;i<24;i++){
        const y=b+(t-b)*(i+.5)/24;
        cloud.push([x0,y,z,sample(x0,y,z)]);
      }
    }
    if(rays)for(const z of [0,-depth*.28,depth*.28]){
      const n=z===0?9:3;
      for(let i=1;i<=n;i++){
        await tick();
        const ray=MetricPaths.trace(metric,[p.t,l,b+(t-b)*i/(n+1),z],box,'null');
        trace.push({...ray,launchZ:z,path:ray.path.map(([time,x,y,z])=>[x,y,z,time])});
      }
    }
    return {samples:{box,depth,nx,ny,values,cloud,min,max,unavailable,validCount,
      surface:cloud.map(q=>Number.isFinite(q[3])?q[3]:null),clock:sample(x0,0,0,'clock')},trace};
  }
  function assign(panel,result,field){
    const {samples,trace,key}=result;
    Object.assign(panel,{samples,trace,sampleKey:key,traceKey:key,field});
    if(panel.heat.width!==nx)panel.heat.width=nx;
    if(panel.heat.height!==ny)panel.heat.height=ny;
    const {box:[l,r,b,t],clock}=samples,{model,p}=panel.snapshot;
    const chart=model==='metric-4'?'radius / cos θ / azimuth · retarded time':
      model==='metric-7'?'proper distance / θ − π/2 / azimuth':'Cartesian x / y / z';
    const rays=trace.filter(a=>in3D||!a.launchZ),launched=rays.filter(a=>a.path.length);
    const info=panel.get('metric-info');
    const lines=[chart+' · t = '+p.t,
      'x ['+l+', '+r+'] · y ±'+t.toFixed(2)+(in3D?' · z ±'+samples.depth.toFixed(2):' · z = 0'),
      'Midpoint clock · '+(Number.isFinite(clock)?clock.toFixed(5)+' s/s':'unavailable')];
    if(field==='rho'&&model==='metric-4')lines.push('Null time slices have no Eulerian density. Choose Clock rate.');
    else if(!samples.validCount)lines.push('No valid slice samples. Try Clock rate or check the chart parameters.');
    else if(samples.unavailable)lines.push('Amber marks unavailable values.');
    if(rays.length)lines.push(launched.length+'/'+rays.length+' photons · '+(launched.length?'max null drift '+scientific(Math.max(...launched.map(a=>a.drift))):'no valid launch')+' · '+[...new Set(rays.map(a=>a.reason))].join(', '));
    if(panel===panels[1])lines.push(cases.get(model).note);
    info.replaceChildren(...lines.map(line=>{const div=document.createElement('div');div.textContent=line;return div;}));
  }
  function draw(panel,spatial,camera,grid,phase){
    const {ctx,w,h,heat,trace,samples,limit}=panel;
    const [l,r,b,t]=samples.box,d=samples.depth;
    const projection=WarpView3D.project(w,h,extent,camera);
    const screen=([x,y,z])=>spatial?projection([extent*(2*(x-l)/(r-l)-1),vertical*y/t,vertical*z/d]):[w*(x-l)/(r-l),h*(t-y)/(t-b)];
    ctx.save();ctx.fillStyle='#080f1c';ctx.fillRect(0,0,w,h);
    if(!spatial)ctx.drawImage(heat,0,0,w,h);
    if(grid){
      ctx.strokeStyle='#9fbfe341';ctx.lineWidth=1;
      function line(a,b){ctx.beginPath();ctx.moveTo(...screen(a));ctx.lineTo(...screen(b));ctx.stroke();}
      for(let j=-4;j<=4;j++){
        const x=(r+l)/2+j*(r-l)/8,y=j*t/4;
        line([x,b,0],[x,t,0]);line([l,y,0],[r,y,0]);
        if(spatial)line([x,0,-d],[x,0,d]);
      }
      ctx.fillStyle='#d1e4fa';ctx.font='11px monospace';
      for(const [name,q] of [['x',[r,0,0]],['y',[(l+r)/2,t,0]],...(spatial?[['z',[(l+r)/2,0,d]]]:[])]){
        const [x,y]=screen(q);ctx.fillText(name,Math.min(w-12,x),Math.max(13,y));
      }
    }
    if(spatial){
      const key=[camera.yaw,camera.pitch,w,h].join('|');
      if(panel.projected?.key!==key||panel.projected.samples!==samples){
        const dots=samples.cloud.map(q=>[...screen(q),q[3]]).sort((a,b)=>a[2]-b[2]);
        panel.projected={key,samples,dots};
      }
      for(const [x,y,,v] of panel.projected.dots){
        const level=limit?Math.min(1,Math.abs(v)/limit):0;
        ctx.globalAlpha=Number.isFinite(v) ? .12+.82*level : .7;
        ctx.fillStyle=!Number.isFinite(v)?'#df9846':v===0?'#96a9bf':v<0?'#e76ff7':'#3fe0cd';
        const size=Math.max(2,w/145);
        ctx.fillRect(x-size/2,y-size/2,size,size);
      }
      ctx.globalAlpha=1;
    }
    for(const ray of trace){
      if(!spatial&&ray.launchZ)continue;
      ctx.beginPath();
      for(const q of ray.path)ctx.lineTo(...screen(q));
      ctx.strokeStyle='#cff5ffc0';ctx.lineWidth=1.1;ctx.stroke();
      ctx.fillStyle='#fff';
      for(let i=Math.floor(phase)%75;i<ray.path.length;i+=75){
        const [x,y]=screen(ray.path[i]);ctx.beginPath();ctx.arc(x,y,1.7,0,2*Math.PI);ctx.fill();
      }
    }
    ctx.restore();
  }
  return {cases,sync,parameters,settings,supported,notes,numeric,calculate,assign,draw};
})();
