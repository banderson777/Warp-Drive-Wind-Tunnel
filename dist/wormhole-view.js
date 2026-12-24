'use strict';
(()=>{
  const W=Wormhole,$=key=>document.getElementById('wh-'+key);
  const tau=2*Math.PI,defaults={yaw:.4,pitch:.38};
  const camera={...defaults};
  let spatial=false,frame=0;
  function schedule(){
    if(!frame&&!$('lab').hidden)frame=requestAnimationFrame(render);
  }
  function orbit(dx,dy){
    camera.yaw+=dx;camera.pitch=Math.max(-1.55,Math.min(1.55,camera.pitch+dy));schedule();
  }
  function panel(id){
    const node=document.createElement('fieldset'),legend=document.createElement('legend'),select=document.createElement('select');
    legend.textContent='Geometry '+id;select.setAttribute('aria-label',legend.textContent);
    for(const [key,[name]] of Object.entries(W.models))select.add(new Option(name,key));
    node.append(legend,select);$('controls').append(node);
    function slider(key,name,min,max,value){
      const row=document.createElement('div'),label=document.createElement('label'),input=document.createElement('input'),out=document.createElement('output');
      input.id='wh-'+id+'-'+key;label.htmlFor=input.id;label.textContent=name;label.append(out);
      input.type='range';input.min=min;input.max=max;input.step=.01;input.defaultValue=value;input.oninput=schedule;
      row.append(label,input);node.append(row);
      return {row,input,read(){out.textContent=input.valueAsNumber.toFixed(2);return input.valueAsNumber;}};
    }
    const radius=slider('radius','Throat radius a',.65,2,1);
    const spin=slider('spin','Spin J/a²',-.45,.45,-.18);
    const mass=slider('mass','Mass M/a',0,.44,.3);
    function change(){
      spin.row.hidden=select.value!=='teo';mass.row.hidden=select.value!=='bounce';schedule();
    }
    select.onchange=change;
    const plot=document.createElement('section'),title=document.createElement('h3'),canvas=document.createElement('canvas'),data=document.createElement('div'),link=document.createElement('a');
    plot.className='plot';data.className='sky-data';canvas.tabIndex=0;
    plot.append(title,canvas,data,link);$('plots').append(plot);
    let drag;
    canvas.onpointerdown=e=>{
      if(!spatial)return;
      canvas.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY];
    };
    canvas.onlostpointercapture=()=>{drag=null;};
    canvas.onpointermove=e=>{
      if(!spatial||!drag)return;
      orbit((e.clientX-drag[0])*.009,(e.clientY-drag[1])*.009);drag=[e.clientX,e.clientY];
    };
    canvas.onkeydown=e=>{
      const d={ArrowLeft:[-.12,0],ArrowRight:[.12,0],ArrowUp:[0,-.12],ArrowDown:[0,.12]};
      if(spatial&&Object.hasOwn(d,e.key)){e.preventDefault();orbit(...d[e.key]);}
    };
    let cache,key;
    function update(b){
      const type=select.value,a=radius.read(),j=spin.read(),m=mass.read(),fan=$('fan').checked;
      const next=JSON.stringify([type,a,j,m,fan,b]);
      if(key!==next){
        const g=W.geometry(type,a,j,m);
        const ray=W.trace(g,b),neighbors=fan?[-.6,-.4,-.2,.2,.4,.6].map(d=>W.trace(g,b+d)):[];
        const interval=[-W.threshold(g,-1).impact,W.threshold(g,1).impact];
        cache={g,ray,neighbors,interval,height:W.embedding(g)};key=next;
        const [name,url,formula]=W.models[type];
        title.textContent=id+' · '+name;link.href='https://arxiv.org/abs/'+url;
        link.textContent=formula+' ↗';
        const ok=ray.exit!=='Unresolved';
        const rows=[['Selected ray',ray.critical?'Critical orbit':ray.exit],['Crossing interval b','('+interval.map(v=>v.toFixed(4)).join(', ')+')'],['Minimum R',ray.closest.toFixed(4)],['Angular sweep Δφ',ok?(ray.phi*360/tau).toFixed(2)+'°':'—'],
          ['Travel time Δt',ok?ray.time.toFixed(5):'—'],['Throat clock dτ/dt',Math.sqrt(g.at(0).A).toFixed(5)],
          ['Throat rotation ω',g.at(0).w.toFixed(4)],['Max radial residual',ray.residual.toExponential(2)]];
        data.replaceChildren(...rows.map(([name,value])=>{
          const line=document.createElement('div'),label=document.createElement('span'),output=document.createElement('strong');
          label.textContent=name;output.textContent=value;line.append(label,output);return line;
        }));
      }
      canvas.setAttribute('aria-label',title.textContent+' · '+cache.ray.exit+(spatial?' · rotatable surface':' · two ends'));
      draw(canvas,cache);
      return cache;
    }
    function set(name){
      select.value=name;
      for(const c of [radius,spin,mass])c.input.value=c.input.defaultValue;
      change();
    }
    return {set,update};
  }
  const panels=[panel('A'),panel('B')];
  function draw(canvas,{g,height,ray,neighbors}){
    const w=Math.max(480,Math.round(canvas.clientWidth*1.7)),h=Math.round(w/1.65);
    if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
    const ctx=canvas.getContext('2d');
    ctx.fillStyle='#060d1c';ctx.fillRect(0,0,w,h);
    const cy=Math.cos(camera.yaw),sy=Math.sin(camera.yaw),cp=Math.cos(camera.pitch),sp=Math.sin(camera.pitch);
    function project(x,phi){
      const r=g.at(x).r,u=r*Math.cos(phi),v=r*Math.sin(phi);
      if(!spatial)return [w*(x>=0 ? .25 : .75)+w*u/36,h*.52-w*v/36];
      const scale=h/21;
      return [w/2+scale*(cy*u+sy*v),h/2-scale*(height(x)*cp-(cy*v-sy*u)*sp)];
    }
    function stroke(points,color,width=1){
      ctx.beginPath();for(const [x,y] of points)ctx.lineTo(x,y);
      ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();
    }
    ctx.font=Math.round(h*.045)+'px monospace';ctx.textAlign='center';
    for(const side of [1,-1]){
      const color=side>0?'#68dfea':'#bd9bff';
      if(!spatial){
        ctx.fillStyle=color;ctx.fillText(side>0?'NEAR END':'FAR END',w*(side>0 ? .25 : .75),h*.074);
      }
      const n=spatial?18:7;
      for(let i=0;i<=n;i++){
        const x=side*Math.max(1e-8,g.X*i/n);
        stroke(Array.from({length:97},(_,k)=>project(x,tau*k/96)),color+(i===0?'ff':i===n?'91':'38'),i===0?2:1);
      }
      for(let i=0;i<(spatial?36:12);i++){
        if(i===0)ctx.setLineDash([5,6]);
        stroke(Array.from({length:45},(_,k)=>project(side*Math.max(1e-8,g.X*k/44),tau*i/(spatial?36:12))),color+(i===0?'cc':'32'));
        ctx.setLineDash([]);
      }
    }
    for(const item of [...neighbors,ray]){
      const main=item===ray,color=main?'#ffbe56':item.exit==='Traversed'?'#51f6d68a':item.exit==='Returned'?'#d697ff9c':'#a0a8b2';
      let path=[],last;
      for(const [x,,phi] of item.path){
        if(!spatial&&last&&x<0&&last[0]>=0){
          const angle=last[1]+(phi-last[1])*last[0]/(last[0]-x);
          path.push(project(1e-8,angle));stroke(path,color,main?3.5:1.6);path=[project(-1e-8,angle)];
        }
        path.push(project(x,phi));last=[x,phi];
      }
      stroke(path,color,main?3.5:1.6);
      if(main){
        for(const [x,y] of [project(g.X,0),path.at(-1)]){
          ctx.fillStyle=color;ctx.beginPath();ctx.arc(x,y,5,0,tau);ctx.fill();
        }
      }
    }
  }
  let results;
  function render(){
    frame=0;const b=$('impact').valueAsNumber;
    $('b').textContent=b.toFixed(2);
    $('title').textContent=spatial?'Equatorial embedding':'Two asymptotic ends';
    $('guide').textContent=spatial?'Drag either surface or use the arrow keys. Cyan is the near end, purple is the far end. The mesh is transparent.':'Both rays start at the right edge of their near end. Matching positions on the inner rims represent the same throat point.';
    $('plots').classList.toggle('orbit',spatial);$('angle').hidden=!spatial;
    $('flat').setAttribute('aria-pressed',!spatial);$('space').setAttribute('aria-pressed',spatial);
    results=panels.map(p=>p.update(b));
  }
  function example(other,b){
    panels[0].set('ellis');panels[1].set(other);$('impact').value=b;schedule();
  }
  $('spin').onclick=()=>example('teo',1.15);
  $('wide').onclick=()=>example('wide',.97);
  $('delay').onclick=()=>example('bounce',0);
  $('impact').oninput=$('fan').onchange=schedule;
  $('flat').onclick=()=>{spatial=false;schedule();};$('space').onclick=()=>{spatial=true;schedule();};
  $('angle').onclick=()=>{Object.assign(camera,defaults);schedule();};
  $('reset').onclick=()=>{spatial=false;$('fan').checked=true;$('angle').click();$('spin').click();};
  $('save').onclick=()=>{
    if(frame){cancelAnimationFrame(frame);render();}
    const a=document.createElement('a');
    const record={format:'wormhole-v1',camera,spatial,columns:['x','dx/dλ','phi_rad','t'],results};
    a.href=URL.createObjectURL(new Blob([JSON.stringify(record)],{type:'application/json'}));
    a.download='wormhole-comparison.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
  };
  new ResizeObserver(schedule).observe($('plots'));
  $('mode').addEventListener('click',schedule);
  $('reset').click();
  if(location.hash==='#wormholes')$('lab').scrollIntoView();
  LabReplay.register('wh',camera,()=>({spatial}),r=>{spatial=r.spatial;schedule();});
})();
