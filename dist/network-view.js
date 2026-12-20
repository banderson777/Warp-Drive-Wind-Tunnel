'use strict';
const NetworkView=(()=>{
  const N=GWNetwork,M=Matched,$=k=>document.getElementById('net-'+k);
  const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),rad=Math.PI/180;
  const mint='#71eed8',gold='#ffd07f',dim='#b7cae4',pink='#ff90d2',white='#ffffff';
  const pos=q=>q.ra+'° / '+q.dec+'°',fmt=x=>x.toFixed(2),pct=x=>(100*x).toFixed(2)+'%';
  const add=(parent,tag,text,cls)=>{
    const el=document.createElement(tag);parent.append(el);
    if(text)el.textContent=text;if(cls)el.className=cls;return el;
  };
  let s=N.defaults(),pending=0,busy=false,job=0;
  function schedule(){if(!pending&&!$('lab').hidden)pending=requestAnimationFrame(render);}
  function snapshot(){return structuredClone({...s,run:s.run||busy});}
  function record(){
    return plots.map((plot,i)=>{
      const {result:r,bg}=plot.compute();
      const counts=results?.[i].counts;
      const run=counts?' · recovered / localized by target SNR\n'+counts.slice(1).map(q=>q.target+' → '+q.recovered+' / '+q.localized).join('  '):'';
      return (i?'B':'A')+' · peak '+fmt(r.peak.rho)+' at '+pos(r.peak)+' · slides ≥ peak '+bg.exceed+'/32'+run;
    }).join('\n')+(busy?'\nTests in progress when saved. Replay runs all trials.':'');
  }
  function summary(run){
    return run.panels.map((p,i)=>(i?'B':'A')+' · '+N.networks[p.network]+' · '+N.inputs[p.input]+' · '+
      M.label(p.family,p.index)+' · '+N.models[p.model]+(p.input==='inject'?' · SNR '+p.strength+' at '+pos(run):'')).join('\n')+
      (run.run?'\nReplay includes '+run.trials+' trials per strength · minimum SNR '+run.threshold:'');
  }
  function controls(id,i){
    const box=add($('controls'),'fieldset'),inputs={};
    add(box,'legend','Panel '+id);
    for(const [key,label,choices] of [['network','Network',N.networks],['input','Data',N.inputs],
      ['family','Template',M.names],['index','Scale'],['model','Polarization',N.models],['strength','Target SNR']]){
      const row=add(box,'div'),l=add(row,'label'),name=add(l,'span',label);
      const el=add(row,choices?'select':'input');l.htmlFor=el.id='net-'+id+'-'+key;
      let output;
      if(choices)for(const [k,v] of Object.entries(choices))el.add(new Option(v,k));
      else{
        Object.assign(el,{type:'range',min:0,max:key==='index'?8:30,step:1});output=add(l,'output');
      }
      inputs[key]={row,el,output,name};
      const update=()=>{
        const p=s.panels[i];p[key]=choices?el.value:el.valueAsNumber;
        if(key==='family')p.model=p.family==='nr'?'circular':'plus';
        if(key!=='strength'&&key!=='input')clearTests();
        sync();schedule();
      };
      if(choices)el.onchange=update;else el.oninput=update;
    }
    function sync(){
      const p=s.panels[i];for(const [k,v] of Object.entries(inputs))v.el.value=p[k];
      inputs.index.name.textContent=p.family==='nr'?'Total mass':'Scale frequency';
      inputs.index.output.textContent=M.value(p.family,p.index)+' '+M.unit(p.family);
      inputs.strength.output.textContent=p.strength;inputs.strength.row.hidden=p.input!=='inject';
      $('source').hidden=!s.panels.some(q=>q.input==='inject');
    }
    return sync;
  }
  const stops=[[10,18,38],[36,42,94],[69,71,156],[32,141,182],[81,221,201],[255,215,118]];
  const palette=Array.from({length:256},(_,i)=>{
    const t=i/51,k=Math.min(4,Math.floor(t));
    return stops[k].map((x,j)=>Math.round(x+(stops[k+1][j]-x)*(t-k)));
  });
  function canvas(parent,height,cls){
    const el=add(parent,'canvas','',cls);el.width=1280;el.height=height*2;
    const ctx=el.getContext('2d');ctx.scale(2,2);
    const reset=()=>{ctx.fillStyle='#080f1d';ctx.fillRect(0,0,640,height);ctx.font='18px system-ui';};
    const text=(str,x,y,align='left',ink=dim)=>{
      ctx.fillStyle=ink;ctx.textAlign=align;ctx.fillText(str,x,y);
    };
    function line(points,color,width=1){
      ctx.beginPath();for(const [x,y] of points)ctx.lineTo(x,y);ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();
    }
    return {el,ctx,text,line,reset};
  }
  const cx=320,cy=195,radius=171;
  function project(ra,dec){
    if(!s.spatial)return [52+564*(1-ra/360),36+306*(90-dec)/180];
    const a=(s.yaw-ra)*rad,d=dec*rad,b=s.pitch*rad;
    const u=Math.cos(d)*Math.cos(a),v=Math.sin(d);
    if(u*Math.cos(b)+v*Math.sin(b)<0)return null;
    return [cx+radius*Math.cos(d)*Math.sin(a),cy-radius*(v*Math.cos(b)-u*Math.sin(b))];
  }
  function inverse(x,y){
    if(!s.spatial)return x>=52&&x<=616&&y>=36&&y<=342?[360*(616-x)/564,90-180*(y-36)/306]:null;
    const u=(x-cx)/radius,v=(cy-y)/radius,z2=1-u*u-v*v;if(z2<0)return null;
    const z=Math.sqrt(z2),b=s.pitch*rad;
    return [(s.yaw-Math.atan2(u,z*Math.cos(b)-v*Math.sin(b))/rad+720)%360,
      Math.asin(clamp(v*Math.cos(b)+z*Math.sin(b),-1,1))/rad];
  }
  // Interpolation is only for the display. Probes and peaks use actual search cells.
  function shade(layer,r){
    const ctx=layer.getContext('2d'),img=ctx.createImageData(640,390),a=img.data;
    const scores=r.scores;
    for(let y=0;y<390;y++)for(let x=0;x<640;x++){
      const q=inverse(x+.5,y+.5);if(!q)continue;
      const ra=q[0]/5,dec=(q[1]+90)/5,i=Math.floor(ra),j=Math.floor(dec);
      const u=ra-i,v=dec-j;
      const val=(row,col)=>row===0?scores[0]:row>=36?scores.at(-1):scores[1+(row-1)*72+col%72];
      const sum=(1-v)*((1-u)*val(j,i)+u*val(j,i+1))+v*((1-u)*val(j+1,i)+u*val(j+1,i+1));
      const c=palette[clamp(Math.round(255*sum/r.peak.rho),0,255)],k=4*(y*640+x);
      a[k]=c[0];a[k+1]=c[1];a[k+2]=c[2];a[k+3]=255;
    }
    ctx.putImageData(img,0,0);
  }
  function drawMap(b,layer,p,r,refresh){
    b.reset();if(refresh)shade(layer,r);
    const {ctx,text,line}=b;ctx.drawImage(layer,0,0);
    function grid(make,n){
      let path=[];
      for(let i=0;i<=n;i++){
        const a=make(i);
        if(a)path.push(a);else if(path.length){line(path,'#b4dcff42');path=[];}
      }
      line(path,'#b4dcff42');
    }
    for(let a=0;a<=360;a+=30)grid(i=>project(a,i-90),180);
    for(let d=-90;d<=90;d+=30)grid(i=>project(i,d),360);
    if(!s.spatial){
      for(let a=0;a<=360;a+=60)text(a+'°',project(a,0)[0],370,'center');
      for(let d=-90;d<=90;d+=30)text(d+'°',46,project(0,d)[1]+6,'right');
      text('Dec',10,21);text('Right ascension',616,21,'right');
    }else{
      text('Center · RA / Dec',14,25);text(Math.round((s.yaw+360)%360)+'° / '+Math.round(s.pitch)+'°',14,49);
      text('North up',619,25,'right');
    }
    function mark(q,ink,shape){
      const point=project(q.ra,q.dec);if(!point)return false;
      const [x,y]=point;
      for(const [color,w] of [['#060b17',5],[ink,2.6]]){
        if(shape==='cross'){
          line([[x-10,y],[x+10,y]],color,w);line([[x,y-10],[x,y+10]],color,w);
        }else{
          ctx.beginPath();ctx.arc(x,y,shape==='ring'?12:7,0,2*Math.PI);ctx.strokeStyle=color;ctx.lineWidth=w;ctx.stroke();
        }
      }
      return true;
    }
    const visible=mark(r.peak,gold,'peak');
    if(p.input==='inject'&&p.strength)mark(s,pink,'ring');
    if(s.probe!==null)mark(N.grid[s.probe],white,'cross');
    if(!visible)text('Peak on far side',14,365,'left',gold);
  }
  function navigation(el){
    let drag=null;
    function rotate(dx,dy){
      s.yaw=(s.yaw+dx+360)%360;s.pitch=clamp(s.pitch+dy,-90,90);schedule();
    }
    function pick(e){
      const r=el.getBoundingClientRect(),q=inverse((e.clientX-r.left)*640/r.width,(e.clientY-r.top)*390/r.height);
      if(q){s.probe=N.cell(...q);schedule();}
    }
    el.onpointerdown=e=>{
      if(!s.spatial){pick(e);return;}
      drag={x:e.clientX,y:e.clientY,moved:false};el.setPointerCapture(e.pointerId);
    };
    el.onpointermove=e=>{
      if(!s.spatial||!drag)return;
      const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
      if(!drag.moved&&Math.hypot(dx,dy)<3)return;
      rotate(dx*.45,dy*.45);drag={x:e.clientX,y:e.clientY,moved:true};
    };
    el.onpointerup=e=>{if(drag&&!drag.moved)pick(e);drag=null;};
    el.onlostpointercapture=()=>{drag=null;};
    el.onkeydown=e=>{
      const keys={ArrowLeft:[-5,0],ArrowRight:[5,0],ArrowUp:[0,5],ArrowDown:[0,-5]};
      if(!Object.hasOwn(keys,e.key))return;
      e.preventDefault();const [dx,dy]=keys[e.key];
      if(s.spatial)rotate(dx,dy);
      else{
        const q=N.grid[s.probe??N.cell(180,0)];s.probe=N.cell(q.ra-dx,clamp(q.dec+dy,-90,90));schedule();
      }
    };
  }
  function bars(b,r,bg){
    b.reset();
    b.text('32 noise slides',18,25);b.text('Peak '+fmt(r.peak.rho),620,25,'right',gold);
    const top=Math.ceil(Math.max(r.peak.rho,...bg.slides.map(t=>t.peak.rho)));
    const y=x=>114-76*x/top;
    b.text('0',41,117,'right');b.text(top,41,48,'right');
    bg.slides.forEach(({peak},i)=>{
      b.ctx.fillStyle=peak.rho>=r.peak.rho?pink:'#699ece';
      b.ctx.fillRect(53+i*17.7,y(peak.rho),14,114-y(peak.rho));
    });
    b.line([[50,y(r.peak.rho)],[620,y(r.peak.rho)]],gold,2.5);
  }
  function makePanel(id,i){
    const sync=controls(id,i),box=add($('plots'),'section','','plot');
    const heading=add(box,'h3'),caption=add(box,'p'),b=canvas(box,390,'net-map');
    const layer=document.createElement('canvas');layer.width=640;layer.height=390;
    b.el.tabIndex=0;navigation(b.el);
    const key=add(box,'div','','strain-key');add(key,'span','0');add(key,'i');const high=add(key,'span');
    const stats=add(box,'div','','sky-data');
    const values=['Peak SNR','Peak RA / Dec','Geocenter offset','Residual SNR','Probe RA / Dec','Probe SNR','Expected SNR','Sky error'].map(name=>{
      const row=add(stats,'div');row.append(name);return add(row,'strong');
    });
    const table=add(box,'table');
    table.innerHTML='<thead><tr><th>Site</th><th>Delay · ms</th><th>|SNR|</th><th>F+</th><th>F×</th></tr></thead>';
    const body=add(table,'tbody');
    const hist=canvas(box,130,'net-hist'),rank=add(box,'p','','net-tail');
    let ctx,slides,result,bg,base='',source='',camera='';
    function compute(){
      const p=s.panels[i],next=[p.network,p.family,p.index,p.model].join('/');
      if(base!==next){
        ctx=N.prepare({...p});slides=N.slidesFor(ctx);base=next;source='';
      }
      const current=[p.input,p.strength,s.ra,s.dec].join('/');
      if(source!==current){
        ctx.p={...p};result=N.solve(ctx,s);bg=N.background(slides,result);
        source=current;camera='';
      }
      return {ctx,result,bg};
    }
    function draw(){
      const p=s.panels[i],{result:r,bg}=compute();
      const view=[s.spatial,s.yaw,s.pitch].join('/');
      if(view!==camera){
        heading.textContent=id+' · '+N.networks[p.network];
        caption.textContent=N.inputs[p.input]+' · '+M.label(p.family,p.index);
        high.textContent=fmt(r.peak.rho)+' SNR';
        b.el.setAttribute('aria-label',heading.textContent+' · peak '+pos(r.peak)+'. Arrow keys move the probe or rotate the sphere.');
        body.replaceChildren();
        for(const d of r.detectors){
          const row=add(body,'tr');
          for(const v of [d.id,fmt(d.delayMs),fmt(d.rho),fmt(d.plus),fmt(d.cross)])add(row,'td',v);
        }
        bars(hist,r,bg);
        rank.textContent=bg.exceed+' / 32 at or above peak · adjusted tail '+pct(bg.rank);
        hist.el.setAttribute('aria-label',rank.textContent);
      }
      drawMap(b,layer,p,r,view!==camera);camera=view;
      const cells=[fmt(r.peak.rho),pos(r.peak),fmt(Strain.ms(r.peak.sample))+' ms',fmt(r.residual),
        s.probe===null?null:pos(N.grid[s.probe]),s.probe===null?null:fmt(r.scores[s.probe]),
        r.expected===null?null:fmt(r.expected),r.error===null?null:fmt(r.error)+'°'];
      values.forEach((el,k)=>{el.parentElement.hidden=cells[k]===null;el.textContent=cells[k];});
    }
    return {sync,compute,draw};
  }
  const plots=[makePanel('A',0),makePanel('B',1)];
  let results=null;
  function drawTests(){
    $('curves').replaceChildren();$('results').hidden=!results;$('export').disabled=!results;
    if(!results)return;
    results.forEach((r,i)=>{
      const card=add($('curves'),'section','','plot');
      add(card,'h3',(i?'B':'A')+' · '+N.networks[s.panels[i].network]);
      const b=canvas(card,245,'net-chart');b.reset();
      b.text('Recovered',20,26,'left',mint);b.text('Within 20°',156,26,'left',gold);b.text('Full network SNR',620,26,'right');
      for(const f of [0,.5,1]){
        b.text(100*f+'%',72,202-150*f,'right');b.line([[80,196-150*f],[612,196-150*f]],'#405471');
      }
      for(const row of r.counts.slice(1)){
        const x=80+row.target*26;
        b.text(row.target,x,224,'center');
        for(const [n,color,dx] of [[row.recovered,mint,-17],[row.localized,gold,1]]){
          const h=150*n/s.trials;b.ctx.fillStyle=color;b.ctx.fillRect(x+dx,196-h,16,h);
        }
      }
      const line='Noise controls above cut · '+r.counts[0].above+' / '+s.trials;
      add(card,'p',line);
      const table=add(card,'table');
      table.innerHTML='<thead><tr><th>Target</th><th>Above cut</th><th>Recovered</th><th>Within 20°</th></tr></thead>';
      for(const row of r.counts.slice(1)){
        const tr=add(table,'tr');for(const v of [row.target,row.above,row.recovered,row.localized])add(tr,'td',String(v));
      }
    });
  }
  function clearTests(){
    job++;busy=false;s.run=false;results=null;drawTests();
    $('run').textContent='Run recovery tests';$('progress').textContent='';$('json').disabled=false;
  }
  function start(){
    clearTests();busy=true;const token=job,config=snapshot();
    const batches=plots.map(p=>N.campaign(p.compute().ctx,config)),done=[];
    $('run').textContent='Cancel tests';$('json').disabled=true;
    let count=0;
    function next(){
      if(token!==job)return;
      const item=batches[done.length].next();
      if(item.done)done.push(item.value);else count+=N.levels.length;
      $('progress').textContent=count+' / '+2*s.trials*N.levels.length+' searches completed';
      if(done.length<2){setTimeout(next,0);return;}
      results=done;s.run=true;busy=false;drawTests();
      $('run').textContent='Rerun tests';$('json').disabled=false;
    }
    next();
  }
  function render(){
    pending=0;if($('lab').hidden)return;
    $('space').setAttribute('aria-pressed',s.spatial);$('flat').setAttribute('aria-pressed',!s.spatial);
    $('centerA').hidden=$('centerB').hidden=!s.spatial;
    $('plots').classList.toggle('orbit',s.spatial);
    $('guide').textContent=(s.spatial?'Drag either sphere or use arrow keys to rotate both. ':'Click to probe both maps. RA increases to the left. ')+
      'Gold marks the strongest direction.'+(s.panels.some(p=>p.input==='inject'&&p.strength)?' Pink marks the injection.':'');
    plots.forEach(p=>p.draw());
  }
  function sync(){
    for(const k of ['ra','dec','threshold','trials'])$(k).value=s[k];
    for(const k of ['ra','dec'])$(k+'-val').textContent=s[k]+'°';
    $('cut').textContent=s.threshold;plots.forEach(p=>p.sync());schedule();
  }
  function restore(state){
    N.validate(state);clearTests();s=structuredClone(state);sync();
    if(state.run)start();
  }
  function preset(panels){
    restore({...N.defaults(),panels,spatial:s.spatial,threshold:s.threshold,trials:s.trials});
  }
  $('run').onclick=()=>busy?clearTests():start();
  $('reset').onclick=()=>restore(N.defaults());
  $('virgo').onclick=()=>preset(N.defaults().panels);
  $('events').onclick=()=>{
    const [a,b]=N.defaults().panels;preset([{...a,network:'first',index:5},b]);
  };
  for(const id of ['collapse','noise'])$(id).onclick=()=>{
    const [a,b]=N.defaults().panels.map(p=>({...p,family:'fall',input:'inject',index:3,model:'plus'}));
    preset([id==='noise'?{...b,input:'noise'}:a,b]);
  };
  $('copy').onclick=()=>restore({...s,panels:[s.panels[0],{...s.panels[0]}],run:false});
  for(const k of ['ra','dec','threshold','trials'])$(k).oninput=()=>{
    s[k]=Number($(k).value);if(k==='trials'||k==='threshold')clearTests();sync();
  };
  $('flat').onclick=()=>{s.spatial=false;schedule();};
  $('space').onclick=()=>{s.spatial=true;schedule();};
  plots.forEach((plot,i)=>$(i?'centerB':'centerA').onclick=()=>{
    const q=plot.compute().result.peak;s.yaw=q.ra;s.pitch=q.dec;schedule();
  });
  document.getElementById('mf-network').onclick=()=>{
    const pair=MatchedView.snapshot(),note=document.getElementById('mf-network-note');
    note.hidden=true;
    if(pair.panels.some(p=>p.id==='O3GK-K1')){
      note.hidden=false;note.textContent='KAGRA has no simultaneous partner here. Choose GW150914 or GW170814 in each panel.';return;
    }
    const state=N.defaults();state.spatial=pair.spatial;
    pair.panels.forEach((p,i)=>{
      const network=p.id.startsWith('GW150914')?'first':'hlv';
      Object.assign(state.panels[i],{network,input:p.input,family:p.family,index:p.index,
        model:p.family==='nr'?'circular':'plus',strength:p.strength});
    });
    restore(state);$('mode').click();$('lab').scrollIntoView();
  };
  function report(){
    const state=snapshot();N.validate(state);
    return {format:state.revision,snapshot:state,grid:N.grid,rateHz:1024,delayRateHz:N.rate,
      method:'Earth-centered RA and Dec in degrees. One template per panel. Peak over 81 times. Slide and control offsets in 1/1024 s. Exploratory ranks only.',
      credit:'GWOSC / LIGO, Virgo and SXS:BBH:0305 via GWOSC · CC BY 4.0. Arm geometry from LALSuite.',
      panels:plots.map((p,i)=>{
        const {ctx,result,bg}=p.compute();
        const sources=ctx.ids.map(id=>{const {url,md5}=Strain.sets[ctx.event+'-'+id];return {id,url,md5};});
        return {sources,result,background:bg,campaign:results?.[i]??null};
      })};
  }
  const csv=(name,rows)=>EHTView.download(name,rows.join('\r\n')+'\r\n','text/csv');
  $('json').onclick=()=>EHTView.download('network-analysis.json',JSON.stringify(report()),'application/json');
  $('csv').onclick=()=>{
    const rows=['ra_deg,dec_deg,snr_A,snr_B'],panels=report().panels;
    N.grid.forEach((q,i)=>rows.push([q.ra,q.dec,...panels.map(p=>p.result.scores[i])].join(',')));
    csv('network-sky.csv',rows);
  };
  $('export').onclick=()=>{
    const rows=['panel,network,family,index,polarization,threshold,trial,offset_samples,target,expected,ra,dec,phase_rad,hand,peak_snr,peak_ra,peak_dec,peak_sample,error_deg,above,recovered,localized'];
    results.forEach((r,i)=>{
      const p=s.panels[i];
      for(const t of r.rows)rows.push([i?'B':'A',p.network,p.family,p.index,p.model,s.threshold,t.trial,t.offset,t.target,
        t.expected,t.ra,t.dec,t.phase,t.hand,t.peak.rho,t.peak.ra,t.peak.dec,t.peak.sample,t.error,t.above,t.recovered,t.localized].join(','));
    });
    csv('network-trials.csv',rows);
  };
  $('mode').addEventListener('click',schedule);
  restore(s);
  if(location.hash==='#network')$('lab').scrollIntoView();
  return {restore,snapshot,summary,record};
})();
