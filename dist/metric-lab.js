'use strict';
const MetricPaths=(()=>{
  const T=TensorLab;
  function sample(metric,q,field){
    const g=metric(q);T.inverse(g);
    if(field==='clock') return g[0][0]<0?Math.sqrt(-g[0][0]):null;
    if(field==='shift') return g[0][1];
    const m=T.curvature(metric,q);
    return field==='K'?T.invariants(m).K:m[field];
  }
  // Launch along the projection of +x in the stationary observer's frame.
  function trace(metric,q,box,kind){
    const path=[],target=kind==='mass'?-1:0;
    let drift=0,reason='step limit';
    try{
      const g=metric(q);
      T.inverse(g);
      if(g[0][0]>=0) throw Error('no stationary launch observer');
      const u=[1/Math.sqrt(-g[0][0]),0,0,0];
      const e=[-g[0][1]/g[0][0],1,0,0];
      const norm=Math.sqrt(T.dot(g,e,e)),speed=target ? .6 : 1;
      const v=u.map((x,i)=>(x+speed*e[i]/norm)*(target?1.25:1));
      let s=q.concat(v);
      for(let i=0;i<420;i++){
        const [t,x,y,z]=s;
        if(x<box[0]||x>box[1]||y<box[2]||y>box[3]){reason='left plot';break;}
        const a=metric([t,x,y,z]),p=s.slice(4);
        const error=Math.abs(T.dot(a,p,p)-target);
        if(!Number.isFinite(error)||error>.001){reason='norm tolerance';break;}
        drift=Math.max(drift,error);path.push(s);
        s=T.step(metric,s,.04);
      }
    }catch(e){reason=e.message;}
    return {path,drift,reason};
  }
  return {sample,trace};
})();
(()=>{
  const T=TensorLab, el=id=>document.getElementById('ml-'+id);
  const canvas=el('canvas'),ctx=canvas.getContext('2d');
  const fmt=x=>Number.isFinite(x)?x.toExponential(4):'unavailable';
  const defaults={t:0,v:.65,R:1.25,w:.8,C:.22,H:.12};
  const labels={t:'Slice time',v:'Flow',R:'Radius',w:'Width',C:'Mass scale',H:'Rate'};
  let epoch=0,result;
  const current=()=>MetricCases[el('model').selectedIndex];
  MetricCases.forEach((c,i)=>el('model').add(new Option(c.group+' · '+c.name,i)));
  function invalidate(){
    epoch++;
    result=null;
    el('result').hidden=true;
    el('stop').disabled=el('export').disabled=true;
    el('status').textContent='Choose Calculate slice to update.';
  }
  const fields={};
  for(const key of Object.keys(defaults)){
    const label=document.createElement('label'),input=document.createElement('input');
    input.type='number';input.step='any';fields[key]=input;
    label.textContent=labels[key]+' · '+key;
    label.append(input);el('params').append(label);
    input.oninput=invalidate;
  }
  const inputs=T.pairs.map(([i,j])=>{
    const label=document.createElement('label'),input=document.createElement('textarea');
    label.textContent='g'+i+j;input.maxLength=600;input.rows=1;
    input.oninput=()=>{invalidate();el('note').textContent='Custom draft based on '+current().name+'. The source describes the original geometry only.';};
    label.append(input);el('components').append(label);
    return input;
  });
  function preset(){
    invalidate();
    const c=current();
    el('note').textContent=c.note;
    el('paper').href=c.url;
    el('paper').textContent=c.name.includes('Minkowski')?'Einstein Toolkit ↗':'Read the source ↗';
    el('critique').hidden=el('model').selectedIndex!==0;
    for(const [key,input] of Object.entries(fields)){
      input.value=c[key]??defaults[key];
      input.parentElement.hidden=key!=='t' && !new RegExp('\\b'+key+'\\b').test(c.formulas.join(' '));
    }
    inputs.forEach((input,i)=>{input.value=c.formulas[i];input.rows=Math.min(5,Math.ceil(input.value.length/60));});
    el('x').value=c.box[0]>0?2:1.25;
    el('y').value=0;
    el('field').value=['clock','shift','clock','shift','clock','scalar','K','rho','scalar','clock'][el('model').selectedIndex];
  }
  el('model').onchange=el('reset').onclick=preset;
  el('field').onchange=el('path').onchange=invalidate;
  el('components').addEventListener('input',()=>Object.values(fields).forEach(i=>i.parentElement.hidden=false));
  el('stop').onclick=()=>{invalidate();el('status').textContent='Calculation cancelled.';};
  const pause=()=>new Promise(resolve=>setTimeout(resolve,0));
  const {sample,trace}=MetricPaths;
  const nx=80,ny=46;
  el('run').onclick=async()=>{
    invalidate();
    const id=epoch,c=current(),box=c.box,[left,right,bottom,top]=box;
    el('stop').disabled=false;
    try{
      const p=Object.fromEntries(Object.entries(fields).map(([k,i])=>[k,i.valueAsNumber]));
      if(!Object.values(p).every(Number.isFinite)||p.R<=0||p.w<=0) throw Error('Use finite parameters and positive R and w.');
      const formulas=inputs.map(i=>i.value),metric=T.compile(formulas,p);
      const field=el('field').value,kind=el('path').value;
      const values=[],paths=[];
      let message='';
      for(let j=0;j<ny;j++){
        if(id!==epoch) return;
        el('status').textContent='Sampling row '+(j+1)+' of '+ny+'…';
        for(let i=0;i<nx;i++){
          const q=[p.t,left+(right-left)*(i+.5)/nx,top-(top-bottom)*(j+.5)/ny,0];
          try{
            const value=sample(metric,q,field);
            values.push(Number.isFinite(value)?value:null);
          }catch(e){values.push(null);message=e.message;}
        }
        if(j%2===0) await pause();
      }
      if(id!==epoch) return;
      if(values.every(v=>v===null)) throw Error(message||'No valid samples for this observer. Try the cross term.');
      if(kind!=='none') for(let j=1;j<=9;j++){
        el('status').textContent='Tracing path '+j+' of 9…';
        await pause();
        if(id!==epoch) return;
        paths.push(trace(metric,[p.t,left,bottom+(top-bottom)*j/10,0],box,kind));
      }
      result={name:c.name,source:c.url,formulas,p,box,field,kind,nx,ny,values,paths,metric};
      el('result').hidden=false;
      el('export').disabled=false;
      el('status').textContent='Slice ready · '+values.filter(v=>v===null).length+' unavailable cells · '+paths.filter(a=>a.path.length).length+' paths launched';
      const reasons=[...new Set(paths.map(a=>a.reason))].join(', ');
      el('key').textContent=el('field').selectedOptions[0].textContent+' · x from '+left+' to '+right+', y from '+bottom+' to '+top+' · t = '+p.t+', z = 0. '+(paths.length?'Paths begin at slice time and project later affine steps onto x–y. Stops: '+reasons+'. Maximum retained norm error '+fmt(Math.max(...paths.map(a=>a.drift)))+'.':'');
      draw();
      probe();
    }catch(e){if(id===epoch) el('status').textContent=e.message;}
    finally{if(id===epoch) el('stop').disabled=true;}
  };
  function draw(){
    const {box:[l,r,b,t],values,paths,field}=result;
    canvas.style.aspectRatio=(r-l)/(t-b);
    const limit=Math.max(field==='clock'?1:0,...values.map(Math.abs));
    const signed=values.some(v=>v<0);
    el('min').textContent=fmt(signed?-limit:0);el('max').textContent=fmt(limit);
    document.querySelector('.ml-scale').style.background=signed?'':'linear-gradient(90deg,#080f1c,#3fe0cd)';
    values.forEach((v,k)=>{
      const a=limit?Math.abs(v)/limit:0;
      const rgb=v<0?[231,111,247]:[63,224,205];
      ctx.fillStyle=v===null?'#845325':'rgb('+[8,15,28].map((c,i)=>Math.round(c+(rgb[i]-c)*a)).join(',')+')';
      ctx.fillRect(k%nx*960/nx,Math.floor(k/nx)*540/ny,960/nx+1,540/ny+1);
    });
    ctx.strokeStyle='#ffffffcc';ctx.lineWidth=1.6;
    for(const {path} of paths){
      ctx.beginPath();
      for(const [,x,y] of path)ctx.lineTo(960*(x-l)/(r-l),540*(t-y)/(t-b));
      ctx.stroke();
    }
  }
  function probe(){
    if(!result)return;
    draw();
    const {metric,p,box:[l,r,b,t]}=result;
    const x=el('x').valueAsNumber,y=el('y').valueAsNumber,q=[p.t,x,y,0];
    delete result.probe;
    try{
      if(!(x>=l&&x<=r&&y>=b&&y<=t))throw Error('Select coordinates within the map.');
      ctx.beginPath();ctx.arc(960*(x-l)/(r-l),540*(t-y)/(t-b),7,0,2*Math.PI);ctx.strokeStyle='#ffc45d';ctx.lineWidth=3;ctx.stroke();
      const m=T.curvature(metric,q),{K,W2}=T.invariants(m);
      const clock=sample(metric,q,'clock');
      const half=T.curvature(metric,q,.0005).scalar;
      const data={q,...m,K,W2,clock,half,observer:T.observer(m)};
      const lines=['Clock dτ/dt  '+fmt(clock)+'     Eulerian ρ (GR)  '+fmt(m.rho),
        'Ricci scalar  '+fmt(m.scalar)+'     |ΔR| at h/2  '+fmt(Math.abs(m.scalar-half)),
        'Kretschmann  '+fmt(K)+'     Weyl²  '+fmt(W2)];
      function matrix(title,a){lines.push('',title,...a.map(row=>row.map(v=>fmt(v).padStart(13)).join(' ')));}
      matrix('Metric g',m.g);matrix('Einstein G',m.G);
      if(data.observer){
        const o=data.observer;
        lines.push('','GR · sampled minima, not proof of compliance',
          'Null (26 directions)     '+fmt(o.nullMin),
          'Timelike (27 observers)  '+fmt(o.weakMin));
        matrix('Free-fall tidal operator · initially at rest',o.tidal);
        matrix('Optical tidal operator · local +x screen',o.optical);
      }else lines.push('Stationary observer unavailable at this point.');
      if(current().bach){
        data.B=T.bach(metric,q);data.Bhalf=T.bach(metric,q,.0075);
        matrix('Bach B · h = 0.015',data.B);matrix('Bach B · h = 0.0075',data.Bhalf);
      }
      result.probe=data;
      el('output').textContent=lines.join('\n');
    }catch(e){el('output').textContent=e.message;}
  }
  canvas.onclick=e=>{
    if(!result)return;
    const rect=canvas.getBoundingClientRect(),[l,r,b,t]=result.box;
    el('x').value=(l+(r-l)*(e.clientX-rect.left)/rect.width).toFixed(5);
    el('y').value=(t-(t-b)*(e.clientY-rect.top)/rect.height).toFixed(5);
    probe();
  };
  el('probe').onclick=probe;
  el('export').onclick=()=>{
    const url=URL.createObjectURL(new Blob([JSON.stringify(result)],{type:'application/json'}));
    const link=document.createElement('a');link.href=url;link.download='metric-lab.json';link.click();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
  };
  preset();
})();
