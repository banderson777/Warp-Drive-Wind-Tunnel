'use strict';
const EHTView=(()=>{
  const $=id=>document.getElementById('eht-'+id);
  const initial={yaw:.43,pitch:.58},camera={...initial};
  const gold='#ffcb75',mint='#65ead5',dim='#adc0db',violet='#c6a4ff',grid='#233751';
  const fmt=v=>Number(v.toPrecision(4)).toString();
  const day=id=>'April '+parseInt(id,10);
  const band=id=>id.endsWith('hi')?'High':'Low';
  let spatial=false,frame=0;
  function schedule(){
    if(!frame&&!$('lab').hidden)frame=requestAnimationFrame(render);
  }
  function rotate(dx,dy){
    camera.yaw+=dx;camera.pitch=Math.max(-1.45,Math.min(1.45,camera.pitch+dy));schedule();
  }
  function element(tag,parent,text,cls){
    const el=document.createElement(tag);parent.append(el);
    if(text)el.textContent=text;
    if(cls)el.className=cls;
    return el;
  }
  function panel(id){
    const box=element('fieldset',$('controls'));element('legend',box,'Panel '+id);
    const inputs={};
    for(const [key,label,options] of [
      ['dataset','Observation',Object.keys(EHT.data.sets).map(k=>[k,day(k)+' · '+band(k)])],
      ['model','Emission model',Object.entries(EHT.names)]]){
      const l=element('label',box,label),select=element('select',box);
      select.id='eht-'+id+'-'+key;l.htmlFor=select.id;
      for(const [value,name] of options)select.add(new Option(name,value));
      select.onchange=schedule;inputs[key]=select;
    }
    const labels={},outputs={};
    for(const [key,[min,max,step]] of Object.entries(EHT.limits)){
      const label=element('label',box),slider=element('input',box);
      labels[key]=element('span',label);outputs[key]=element('output',label);
      Object.assign(slider,{type:'range',min,max,step,id:'eht-'+id+'-'+key});
      label.htmlFor=slider.id;slider.oninput=schedule;inputs[key]=slider;
    }
    function set(p){for(const [key,el] of Object.entries(inputs))el.value=p[key];schedule();}
    function read(){
      return Object.fromEntries(Object.entries(inputs).map(([k,el])=>[k,el.type==='range'?el.valueAsNumber:el.value]));
    }
    const plot=element('section',$('plots'),'','plot'),title=element('h3',plot);
    const canvas=element('canvas',plot,'','eht-main'),residual=element('canvas',plot,'','eht-residual');
    const strip=element('div',plot,'','eht-strip'),sky=element('canvas',strip,'','eht-sky'),stats=element('div',strip);
    const data=element('div',plot,'','sky-data'),source=element('a',plot,'','eht-link');
    source.target='_blank';source.rel='noopener noreferrer';
    sky.width=sky.height=160;canvas.tabIndex=0;
    residual.setAttribute('aria-label','Observed minus model residuals for panel '+id);
    let drag,cache,key,probe;
    function pick(e,target){
      const rect=target.getBoundingClientRect();
      $('probe').value=1+7.5*((e.clientX-rect.left)/rect.width-.12)/.83;schedule();
    }
    residual.onclick=e=>pick(e,residual);
    canvas.onpointerdown=e=>{
      if(!spatial){pick(e,canvas);return;}
      canvas.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY];
    };
    canvas.onlostpointercapture=()=>{drag=null;};
    canvas.onpointermove=e=>{
      if(!drag||!spatial)return;
      rotate((e.clientX-drag[0])*.009,(e.clientY-drag[1])*.009);drag=[e.clientX,e.clientY];
    };
    canvas.onkeydown=e=>{
      const d={ArrowLeft:[-.12,0],ArrowRight:[.12,0],ArrowUp:[0,-.12],ArrowDown:[0,.12]};
      if(spatial&&Object.hasOwn(d,e.key)){e.preventDefault();rotate(...d[e.key]);}
    };
    function draw(q){
      const p=read(),next=JSON.stringify(p);
      if(key!==next){
        key=next;probe=null;cache=EHT.solve(p);
        const {set,rms,firstNull}=cache;
        labels.diameter.textContent=p.model==='ring'?'Diameter · µas':'Equiv. diameter · µas';
        labels.blur.textContent='Blur FWHM · µas';labels.flux.textContent='Flux · Jy';
        for(const k of Object.keys(outputs))outputs[k].textContent=p[k];
        title.textContent=id+' · '+EHT.names[p.model]+'  /  '+day(p.dataset)+' · '+band(p.dataset);
        source.href='https://github.com/eventhorizontelescope/2019-D01-01/blob/'+EHT.data.ref+'/csv/'+set.file;
        source.textContent='Source CSV · '+set.ghz+' GHz · MJD '+set.mjd;
        stats.replaceChildren();
        element('span',stats,'SYNTHETIC SOURCE','eyebrow');
        element('strong',stats,'RMS '+fmt(rms)+' Jy');
        element('span',stats,set.kept.toLocaleString('en-US')+' samples · '+set.radial.length+' radial bins');
        element('span',stats,firstNull?'First null '+fmt(firstNull)+' Gλ':'No model null');
        sky.setAttribute('aria-label','Synthetic '+EHT.names[p.model]+' brightness');
        thumbnail(sky,cache);
      }
      if(probe!==q){
        probe=q;
        const b=EHT.nearest(cache.bins,q);
        data.replaceChildren();
        for(const [label,v] of [['Nearest bin · '+b.count+' samples',fmt(b.q)+' Gλ'],['Median amplitude',fmt(b.observed)+' Jy'],
          ['Model at bin',fmt(b.predicted)+' Jy'],['Residual',fmt(b.residual)+' Jy']]){
          const row=element('div',data);element('span',row,label);element('strong',row,v);
        }
      }
      canvas.setAttribute('aria-label',title.textContent+(spatial?' rotatable visibility surface':' visibility amplitudes and model'));
      if(spatial)surface(canvas,cache,q);else chart(canvas,cache,q,false);
      chart(residual,cache,q,true);
      return cache;
    }
    return {set,read,draw};
  }
  function thumbnail(canvas,c){
    const ctx=canvas.getContext('2d'),n=canvas.width,img=ctx.createImageData(n,n);
    const values=Array.from({length:901},(_,i)=>c.brightness(i/10)),peak=Math.max(...values);
    for(let i=0;i<n*n;i++){
      const r=Math.hypot(i%n+.5-n/2,Math.floor(i/n)+.5-n/2)*120/n;
      const a=Math.sqrt(values[Math.round(r*10)]/peak);
      img.data.set([8+Math.min(247,430*a),16+180*a,30+90*a**3,255],4*i);
    }
    ctx.putImageData(img,0,0);
  }
  function drawing(canvas,ratio){
    const w=Math.max(540,Math.round(canvas.clientWidth*1.65)),h=Math.round(w/ratio);
    if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
    const ctx=canvas.getContext('2d');
    ctx.fillStyle='#070e1b';ctx.fillRect(0,0,w,h);ctx.lineJoin='round';
    ctx.font=Math.round(w*.027)+'px monospace';
    function line(pts,color,weight=1.5){
      ctx.beginPath();for(const [x,y] of pts)ctx.lineTo(x,y);
      ctx.strokeStyle=color;ctx.lineWidth=weight*w/800;ctx.stroke();
    }
    function dot([x,y],color,size=.0055){
      ctx.beginPath();ctx.arc(x,y,size*w,0,Math.PI*2);ctx.fillStyle=color;ctx.fill();
    }
    function text(label,x,y,align='center',color=dim){
      ctx.textAlign=align;ctx.lineWidth=w*.006;ctx.strokeStyle='#070e1b';ctx.strokeText(label,x,y);ctx.fillStyle=color;ctx.fillText(label,x,y);
    }
    return {ctx,w,h,line,dot,text};
  }
  function chart(canvas,c,q,res){
    const {w,h,line,dot,text}=drawing(canvas,res?4.5:1.6);
    const x=v=>w*(.12+.83*(v-1)/7.5);
    const limit=res?Math.max(.15,Math.ceil(Math.max(...c.bins.map(b=>Math.abs(b.residual)))*10)/10):.55;
    const y=v=>res?h*(.58-.32*v/limit):h*(.84-.7*v/limit);
    for(const v of res?[-limit,0,limit]:[0,.1,.2,.3,.4,.5]){
      line([[x(1),y(v)],[x(8.5),y(v)]],res&&v===0?'#607293':grid);
      if(!res||v!==0)text(fmt(v),.1*w,y(v)+.009*w,'right');
    }
    for(let j=1;j<=8;j++){
      line([[x(j),y(res?-limit:0)],[x(j),y(limit)]],grid);
      if(!res)text(String(j),x(j),h*.92);
    }
    if(!res){
      text('Visibility · Jy',.12*w,h*.085,'left');text('Baseline · Gλ',w*.95,h*.085,'right');
      line(Array.from({length:301},(_,i)=>[x(1+i/40),y(c.visibility(1+i/40))]),mint,3.6);
    }else text('Observed − model · Jy',.12*w,h*.16,'left');
    line([[x(q),y(res?-limit:0)],[x(q),y(limit)]],violet,2);
    const selected=EHT.nearest(c.bins,q);
    for(const bin of c.bins){
      const u=x(bin.q),v=y(res?bin.residual:bin.observed);
      line([[u,y(res?0:bin.q1)],[u,y(res?bin.residual:bin.q3)]],gold+'b8',res?2.8:1.9);
      if(bin===selected){dot([u,v],violet,.015);dot([u,v],'#070e1b',.011);}
      dot([u,v],gold,.0068);
    }
  }
  function surface(canvas,c,q){
    const {w,h,line,dot,text}=drawing(canvas,1.6);
    const project=WarpView3D.project(w,h,4.85,camera);
    const at=(u,v,z)=>project([u*.37,(z-.17)*5.7,v*.37]);
    const ring=(r,i)=>at(r*Math.cos(i*Math.PI/48),r*Math.sin(i*Math.PI/48),c.visibility(r));
    for(const a of [0,1]){
      const end=at(a*8.5,(1-a)*8.5,0);
      line([at(-a*8.5,-(1-a)*8.5,0),end],'#50668d',2);
      text(a?'u':'v',end[0],end[1], 'center');
    }
    const mesh=Array.from({length:76},(_,j)=>{
      const r=1+j/10;
      const z=c.visibility(r);
      const pts=Array.from({length:97},(_,i)=>at(r*Math.cos(i*Math.PI/48),r*Math.sin(i*Math.PI/48),z));
      line(pts,mint+'54',1.3);return pts;
    });
    for(let i=0;i<96;i+=3)line(mesh.map(pts=>pts[i]),mint+'82',1.4);
    line(Array.from({length:97},(_,i)=>ring(q,i)),violet,2.3);
    const points=c.set.uv.map(([u,v,z])=>at(u,v,z)).sort((a,b)=>a[2]-b[2]);
    for(const p of points){dot(p,'#070e1b',.008);dot(p,gold,.0055);}
    text('u, v · Gλ',w*.05,h*.09,'left');text('Height · Jy',w*.95,h*.09,'right');
  }
  const panels=[panel('A'),panel('B')];
  let lastScores='';
  function crossCheck(a,b){
    const key=JSON.stringify([a,b]);
    if(lastScores===key)return;
    lastScores=key;
    const target=$('scores');target.replaceChildren();
    for(const {dataset,count,rmsJy} of EHT.scores([a,b])){
      const row=element('tr',target);
      const pick=element('button',element('td',row),day(dataset)+' · '+band(dataset));
      pick.onclick=()=>{
        panels[0].set({...a,dataset});panels[1].set({...b,dataset});
        $('lab').scrollIntoView();
      };
      element('td',row,count.toString());
      for(const v of rmsJy)element('td',row,fmt(v));
    }
  }
  function render(){
    frame=0;
    if($('lab').hidden)return;
    $('flat').setAttribute('aria-pressed',!spatial);$('space').setAttribute('aria-pressed',spatial);
    $('plots').classList.toggle('orbit',spatial);$('angle').hidden=!spatial;
    const q=$('probe').valueAsNumber;$('q').textContent=fmt(q);
    const [a,b]=panels.map(p=>p.draw(q));
    $('guide').textContent=spatial?'Drag either view or use arrow keys to rotate both. Gold points show EHT cells, teal shows the model, violet marks the probe radius.':
      'Gold shows EHT medians and quartiles. Teal shows predicted visibility. Click either chart to probe both panels.';
    crossCheck(a.p,b.p);
    const msg=a.set!==b.set?'Different observations selected. Each panel has its own baseline coverage. Compare the residual patterns.':
      'Same observations · '+(Math.abs(a.rms-b.rms)<1e-10?'The RMS residuals match.':'Panel '+(a.rms<b.rms?'A':'B')+' has the smaller RMS residual by '+fmt(Math.abs(a.rms-b.rms))+' Jy at these settings.');
    if($('summary').textContent!==msg)$('summary').textContent=msg;
  }
  function snapshot(){
    return {version:1,release:EHT.data.ref,panels:panels.map(p=>p.read()),spatial,camera:{...camera},probe:$('probe').valueAsNumber};
  }
  function restore(s){
    EHT.validate(s);
    spatial=s.spatial;camera.yaw=s.camera.yaw;camera.pitch=s.camera.pitch;
    $('probe').value=s.probe;
    panels.forEach((p,i)=>p.set(s.panels[i]));
  }
  function pair(a,b){panels[0].set({...EHT.defaults,...a});panels[1].set({...EHT.defaults,...b});}
  $('shapes').onclick=()=>pair({},{model:'gaussian'});
  $('days').onclick=()=>pair({},{dataset:'11hi'});
  $('bands').onclick=()=>pair({},{dataset:'5lo'});
  $('copy').onclick=()=>panels[1].set(panels[0].read());
  $('angle').onclick=()=>{Object.assign(camera,initial);schedule();};
  $('flat').onclick=()=>{spatial=false;schedule();};$('space').onclick=()=>{spatial=true;schedule();};
  $('probe').oninput=schedule;
  $('reset').onclick=()=>{spatial=false;$('probe').value=3.8;$('angle').click();$('shapes').click();};
  function download(name,text,type){
    const link=document.createElement('a');link.download=name;
    link.href=URL.createObjectURL(new Blob([text],{type}));link.click();setTimeout(()=>URL.revokeObjectURL(link.href),10000);
  }
  $('json').onclick=()=>download('m87-comparison.json',JSON.stringify(EHT.report(snapshot()),null,2),'application/json');
  $('csv').onclick=()=>{
    const s=snapshot(),report=EHT.report(s);
    const lines=['panel,source,model,diameter_uas,blur_fwhm_uas,flux_jy,q_Glambda,median_jy,q1_jy,q3_jy,count,model_jy,residual_jy'];
    report.results.forEach(({source,bins},i)=>{
      const p=s.panels[i];
      for(const b of bins)lines.push([i?'B':'A',source,p.model,p.diameter,p.blur,p.flux,b.q,b.observed,b.q1,b.q3,b.count,b.predicted,b.residual].join(','));
    });
    download('m87-residuals.csv',lines.join('\r\n')+'\r\n','text/csv');
  };
  $('mode').addEventListener('click',schedule);
  new ResizeObserver(schedule).observe($('plots'));
  $('reset').click();
  if(location.hash==='#eht')$('lab').scrollIntoView();
  return {snapshot,restore,download};
})();
