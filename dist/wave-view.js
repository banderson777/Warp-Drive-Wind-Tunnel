'use strict';
(()=>{
  const W=WaveLab,$=k=>document.getElementById('gw-'+k),tau=Math.PI*2;
  const mint='#62e6d8',violet='#d499ff',gold='#ffc673',dim='#52698c';
  const defaults={yaw:.48,pitch:.4},camera={...defaults};
  let source=false,spatial=false,frame=0,playing=false,last=0;
  const sci=x=>Math.abs(x)<1e-32?'0':x.toExponential(3);
  const angle=()=>$('axis').valueAsNumber*Math.PI/180;
  function schedule(){
    if(!frame&&!$('lab').hidden)frame=requestAnimationFrame(render);
  }
  function play(value){
    playing=value;last=0;$('play').textContent=playing?'Pause':'Play';
    $('play').setAttribute('aria-pressed',playing);schedule();
  }
  function rotate(x,y){
    camera.yaw+=x;camera.pitch=Math.max(-1.5,Math.min(1.5,camera.pitch+y));schedule();
  }
  function bind(view,orbit){
    let prev;
    function scrub(e){
      const r=view.getBoundingClientRect();
      play(false);$('time').value=W.start+(W.end-W.start)*((e.clientX-r.left)/r.width-.05)/.9;
      schedule();
    }
    view.onpointerdown=e=>{
      if(orbit&&!spatial)return;
      view.setPointerCapture(e.pointerId);prev=[e.clientX,e.clientY];
      if(!orbit)scrub(e);
    };
    view.onlostpointercapture=()=>{prev=null;};
    view.onpointermove=e=>{
      if(!prev)return;
      if(orbit)rotate((e.clientX-prev[0])*.009,(e.clientY-prev[1])*.009);
      else scrub(e);
      prev=[e.clientX,e.clientY];
    };
    view.onkeydown=e=>{
      const delta={ArrowLeft:[-.1,0],ArrowRight:[.1,0],ArrowUp:[0,-.1],ArrowDown:[0,.1]};
      if(!Object.hasOwn(delta,e.key))return;
      e.preventDefault();
      if(orbit&&spatial)rotate(...delta[e.key]);
      else{play(false);$('time').value=$('time').valueAsNumber+delta[e.key].reduce((a,b)=>a+b);schedule();}
    };
  }
  function panel(id){
    const box=document.createElement('fieldset'),label=document.createElement('legend'),select=document.createElement('select');
    label.textContent='Signal '+id;select.setAttribute('aria-label',label.textContent);
    for(const [k,v] of Object.entries(W.names))select.add(new Option(v,k));
    box.append(label,select);$('controls').append(box);
    function control(k,title,min,max,step,value){
      const div=document.createElement('div'),name=document.createElement('label'),input=document.createElement('input'),out=document.createElement('output');
      input.id='gw-'+id+'-'+k;input.type='range';Object.assign(input,{min,max,step,defaultValue:value});
      name.htmlFor=input.id;name.textContent=title;name.append(out);div.append(name,input);box.append(div);
      input.oninput=schedule;
      return {div,name,input,read(){out.textContent=input.value;return input.valueAsNumber;}};
    }
    const r=control('radius','Radius · km',.5,2,.05,1),a=control('amp','Strain scale · 10⁻²¹',0,2,.05,1);
    const v=control('speed','Shift speed · c',0,.8,.01,.1),tail=control('tail','Tail weight',0,.6,.05,.2);
    select.onchange=schedule;
    const plot=document.createElement('section'),title=document.createElement('h3'),view=document.createElement('canvas'),chart=document.createElement('canvas'),data=document.createElement('div');
    plot.className='plot';data.className='sky-data';chart.className='gw-chart';view.tabIndex=chart.tabIndex=0;
    plot.append(title,view,chart,data);$('plots').append(plot);bind(view,true);bind(chart,false);
    const rows={};
    for(const k of ['Reference c/R','Detector strain','Peak |detector|','Bubble fraction','Wall ρ · km⁻²','Ricci scalar · km⁻²']){
      const row=document.createElement('div'),caption=document.createElement('span'),out=document.createElement('strong');
      caption.textContent=k;row.append(caption,out);data.append(row);rows[k]=out;
    }
    let key,record;
    function set(type,radius=1){
      select.value=type;r.input.value=radius;
      for(const c of [a,v,tail])c.input.value=c.input.defaultValue;
    }
    function prepare(){
      const type=select.value,params={id:type,radius:r.read(),amplitude:a.read(),speed:v.read(),tail:tail.read()};
      const next=JSON.stringify([params,angle()]);
      if(next!==key){
        key=next;
        const isBubble=W.bubble(type),flat=type==='flat';
        a.div.hidden=r.div.hidden=flat;v.div.hidden=!isBubble;tail.div.hidden=!['fall','cycle'].includes(type);
        r.name.firstChild.textContent=isBubble?'Radius · km':'Time scale cT · km';
        title.textContent=id+' · '+W.names[type];
        view.setAttribute('aria-label',title.textContent+' particle response');
        chart.setAttribute('aria-label',title.textContent+' time series and detector spectrum');
        record={params,wall:W.wallMetric(params),...W.series(params,angle())};
        for(const k of Object.keys(rows))rows[k].parentElement.hidden=!isBubble&&!['Detector strain','Peak |detector|','Reference c/R'].includes(k);
        rows['Reference c/R'].parentElement.hidden=flat;
        rows['Reference c/R'].previousSibling.textContent=isBubble?'Reference c/R':'Inverse time scale';
        rows['Reference c/R'].textContent=(1000/(W.unit*params.radius)).toFixed(2)+' kHz';
        rows['Peak |detector|'].textContent=sci(record.peak*1e-21);
      }
      return record;
    }
    function draw(time,gain){
      const {params,wall}=record;
      const h=W.wave(params,time),fraction=W.envelope(params.id,time/params.radius);
      rows['Detector strain'].textContent=sci(W.project(h,angle())*1e-21);
      if(wall){
        const probe=wall(time);
        rows['Bubble fraction'].textContent=(fraction*100).toFixed(1)+'%';
        rows['Wall ρ · km⁻²'].textContent=sci(probe.rho);
        rows['Ricci scalar · km⁻²'].textContent=sci(probe.ricci);
      }
      if(source)drawSource(view,params,fraction);
      else drawParticles(view,params,time,gain);
      drawChart(chart,record,time);
    }
    return {prepare,draw,set};
  }
  function graphics(canvas,aspect){
    const width=Math.max(500,Math.min(1500,Math.round(canvas.clientWidth*1.7))),height=Math.round(width/aspect);
    if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height;}
    const ctx=canvas.getContext('2d');
    ctx.fillStyle='#070f1e';ctx.fillRect(0,0,width,height);
    ctx.font=Math.round(width*.024)+'px monospace';
    function line(points,stroke,size=1.5){
      ctx.beginPath();for(const [x,y] of points)ctx.lineTo(x,y);
      ctx.strokeStyle=stroke;ctx.lineWidth=size;ctx.stroke();
    }
    function text(s,x,y,color='#b6c6de'){
      ctx.fillStyle=color;ctx.fillText(s,x,y);
    }
    return {ctx,width,height,line,text};
  }
  function drawSource(canvas,p,fraction){
    const {ctx,width:w,height:h,line,text}=graphics(canvas,1.9);
    const shade=rho=>{const c=Math.min(1,Math.log1p(-rho*1e6)/Math.log1p(4e5));
      return 'rgb('+[7+241*c,15+65*c,30+224*c].map(Math.round).join(',')+')';};
    const proj=WarpView3D.project(w,h,4.5,camera);
    const R=p.radius;
    if(spatial){
      const points=[];
      for(let i=0;i<=48;i++){
        const a=i*Math.PI/48,x=R*Math.cos(a),r=R*Math.sin(a);
        for(let j=0;j<80;j++){
          const y=r*Math.cos(tau*j/80),z=r*Math.sin(tau*j/80);
          points.push([...proj([x,y,z]),shade(W.density(p,fraction,x,y,z))]);
        }
      }
      points.sort((a,b)=>a[2]-b[2]);
      const d=Math.max(2,h*.008);
      for(const [x,y,,color] of points){
        ctx.fillStyle=color;ctx.fillRect(x-d/2,y-d/2,d,d);
      }
      ctx.strokeStyle=dim;ctx.beginPath();ctx.arc(w/2,h/2,h*R/6.39,0,tau);ctx.stroke();
    }else{
      const scale=h/6.4,n=Math.ceil(1.26*R*scale),d=Math.max(2,Math.floor(h/120));
      for(let x=-n;x<n;x+=d)for(let y=-n;y<n;y+=d){
        const rho=W.density(p,fraction,x/scale,y/scale,0);
        if(rho){ctx.fillStyle=shade(rho);ctx.fillRect(w/2+x,h/2-y,d,d);}
      }
      ctx.setLineDash([4,6]);ctx.strokeStyle=dim;ctx.beginPath();ctx.arc(w/2,h/2,R*scale,0,tau);ctx.stroke();ctx.setLineDash([]);
      line([[w*.05,h*.8],[w*.05+scale,h*.8]],mint,3);text('1 km',w*.05,h*.77);
    }
    text((spatial?'r = R':'z = 0')+' · wall density · '+(fraction*100).toFixed(1)+'% active',w*.04,h*.09);
    text('ρ  0 → −0.4 km⁻² · log brightness',w*.04,h*.95,violet);
  }
  function drawParticles(canvas,p,time,gain){
    const {ctx,width:w,height:h,line,text}=graphics(canvas,1.9);
    const project=WarpView3D.project(w,h,5.8,camera);
    const point=(x,y,z)=>spatial?project([z,y,x]):[w/2+x*h*.3,h/2-y*h*.3];
    const circle=Array.from({length:49},(_,i)=>[Math.cos(i*tau/48),Math.sin(i*tau/48)]);
    const depths=spatial?Array.from({length:49},(_,i)=>(i-24)/6):[0];
    if(spatial)line([point(0,0,-4.5),point(0,0,4.5)],dim);
    for(const z of depths){
      const hTT=W.wave(p,time,z);
      const transform=([x,y])=>point(...W.deform(x,y,hTT,gain),z);
      const path=circle.map(transform);
      if(z===0){
        ctx.setLineDash([5,5]);line(circle.map(([x,y])=>point(x,y,z)),dim,2);ctx.setLineDash([]);
        for(const a of [angle(),angle()+Math.PI/2])line([point(0,0,0),transform([Math.cos(a),Math.sin(a)])],gold,3);
      }
      line(path,z===0?mint:z<0?'#7993edaa':'#4bc9d79c',z===0?2.5:1.3);
      for(let i=0;i<48;i+=spatial?8:2){
        ctx.beginPath();ctx.arc(path[i][0],path[i][1],z===0?4:2,0,tau);ctx.fillStyle=z===0?'#ecfcff':'#aedaffaa';ctx.fill();
      }
    }
    text(spatial?'z = −4 to +4 km · wave travels along +z':'Local test masses · transverse plane',w*.04,h*.095);
    text('Display gain '+(gain*10).toFixed(2)+' × 10²⁰',w*.04,h*.95,gold);
  }
  function drawChart(canvas,record,time){
    const {ctx,width:w,height:h,line,text}=graphics(canvas,2.55);
    const left=.05*w,wide=.9*w;
    const x=i=>left+wide*i/W.count,y=v=>h*(.335-.088*v);
    for(const v of [-2,0,2])line([[left,y(v)],[left+wide,y(v)]],dim,1);
    for(const [key,color] of [['plus',mint],['cross',violet],['detector',gold]]){
      if(key==='detector')ctx.setLineDash([6,3]);
      line(record.samples.map((s,i)=>[x(i),y(s[key])]),color,2);
    }
    ctx.setLineDash([]);
    const cursor=left+wide*(time-W.start)/(W.end-W.start);
    line([[cursor,h*.125],[cursor,h*.56]],'#fff',1.7);
    text('h₊',left,h*.085,mint);text('h×',left+w*.07,h*.085,violet);text('Detector · 10⁻²¹',left+w*.14,h*.085,gold);
    text('−6.7',left,h*.635);text('Time · μs',w*.42,h*.635);text('80.1',w*.88,h*.635);
    text('0–1000 kHz · −80 to +10 dB re 10⁻²¹',left,h*.75);
    const points=record.spectrum.filter(v=>v.kHz<=1000).map(v=>[left+wide*v.kHz/1000,h*(.96-.18*Math.max(0,Math.min(1,(80+20*Math.log10(v.amplitude))/90)))]);
    line([[left,h*.96],[left+wide,h*.96]],dim);line(points,gold,2);
  }
  const panels=[panel('A'),panel('B')];
  function render(now){
    frame=0;
    if($('lab').hidden){play(false);return;}
    if(playing&&last){
      const t=$('time').valueAsNumber+Math.min(120,now-last)*.0008;
      $('time').value=t>W.end?W.start:t;
    }
    last=now;
    const time=$('time').valueAsNumber,gain=$('gain').valueAsNumber*.025;
    $('us').textContent=(time*W.unit).toFixed(2)+' μs';
    $('deg').textContent=$('axis').value+'°';$('mag').textContent=(gain*10).toFixed(2)+' × 10²⁰';
    $('flat').setAttribute('aria-pressed',!spatial);$('space').setAttribute('aria-pressed',spatial);
    $('angle').hidden=!spatial;$('plots').classList.toggle('orbit',spatial);
    $('title').textContent=spatial?'Wave propagation':'Detector response';
    $('guide').textContent=spatial?'Drag either view to orbit. Each ring samples a local transverse response at t − z/c. The bright central ring is the detector.':'Gold arms mark an ideal detector. Rotate its angle to compare polarization response. The strain axes are shared.';
    const canShow=panels.map(p=>p.prepare()).every(r=>W.bubble(r.params.id));
    if(!canShow)source=false;
    $('source').disabled=!canShow;
    $('source').setAttribute('aria-pressed',source);
    $('source').textContent=source?'Show detector':'Show bubble wall';
    $('flat').textContent=source?'2D wall':'2D detector';
    $('space').textContent=source?'3D wall':'3D wave train';
    if(source){
      $('title').textContent='Bubble wall';
      $('guide').textContent='Magenta shows negative Eulerian density. The outline marks the reference radius. Scrub the timeline to follow the source. The charts retain the independent detector templates.';
    }
    for(const p of panels)p.draw(time,gain);
    if(playing)schedule();
  }
  function preset(a,b,t,r=1){
    source=false;play(false);panels[0].set(a);panels[1].set(b,r);$('time').value=t;$('axis').value=0;schedule();
  }
  $('events').onclick=()=>preset('rise','fall',.75);
  $('pol').onclick=()=>preset('plus','cross',0);
  $('sizes').onclick=()=>preset('fall','fall',1.25,2);
  $('life').onclick=()=>preset('cycle','memory',4.75);
  $('play').onclick=()=>play(!playing);
  $('time').oninput=()=>play(false);
  $('axis').oninput=$('gain').oninput=schedule;
  $('source').onclick=()=>{source=!source;schedule();};
  $('flat').onclick=()=>{spatial=false;schedule();};$('space').onclick=()=>{spatial=true;schedule();};
  $('angle').onclick=()=>{Object.assign(camera,defaults);schedule();};
  $('reset').onclick=()=>{spatial=false;$('gain').value=12;$('angle').click();$('events').click();};
  $('save').onclick=()=>{
    const signals=panels.map(panel=>{
      const {params,wall,samples,spectrum,peak}=panel.prepare();
      return {params,peak,spectrum,samples:wall?samples.map(s=>({...s,...wall(s.timeUs/W.unit)})):samples};
    });
    const data={format:'gravitational-wave-comparison-v1',strainUnit:1e-21,lengthUnit:'km',curvatureUnit:'km^-2',
      synthetic:true,signals,angleDegrees:$('axis').valueAsNumber,timeUs:$('time').valueAsNumber*W.unit,displayGain:$('gain').valueAsNumber*.025e21,spatial,source,camera};
    const a=document.createElement('a');a.download='wave-comparison.json';
    a.href=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'}));
    a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
  };
  $('mode').addEventListener('click',schedule);
  new ResizeObserver(schedule).observe($('plots'));
  $('reset').click();
  if(location.hash==='#waves')$('lab').scrollIntoView();
  LabReplay.register('gw',camera,()=>({spatial,source}),r=>{play(false);source=r.source;spatial=r.spatial;schedule();});
})();
