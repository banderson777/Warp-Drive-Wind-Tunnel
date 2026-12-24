'use strict';
const DevelopmentView=(()=>{
  const {paths,defaults,analyze}=Development,$=id=>document.getElementById('dev-'+id);
  const papers=[
    ['gradient','physics/0606126','Bertoldi et al. · 2006','Atom interferometry gravity-gradiometer for the determination of the Newtonian gravitational constant G','Compare the two-cloud layout with a single-sensor design.'],
    ['gradient','1810.06042','Perrin et al. · 2018','Proof-of-principle demonstration of vertical gravity gradient measurement using a single proof mass double-loop atom interferometer','A different pulse sequence rejects constant acceleration. Its scale factor differs from the calculator.'],
    ['gradient','1501.01500','Rosi et al. · 2015','Measurement of the Gravity-Field Curvature by Atom Interferometry','Three samples help distinguish a changing gradient from a uniform one.'],
    ['clock','2109.12238','Bothwell et al. · 2021','Resolving the gravitational redshift within a millimeter atomic sample','Consider the density-dependent shifts that compete with the gravity signal.'],
    ['clock','1608.07650','Takano et al. · 2016','Real-time geopotentiometry with synchronously linked optical lattice clocks','Study the transfer link and compare with an independent geodetic survey.'],
    ['flow','1008.1911','Weinfurtner et al. · 2010','Measurement of stimulated Hawking emission in an analogue system','Move from tracking packets to separating scattered modes.'],
    ['flow','1508.02044','Michel & Parentani · 2015','Mode mixing in sub- and trans-critical flows over an obstacle: When should Hawking’s predictions be recovered?','Test whether scattering can be explained by a flow that stays subcritical.'],
    ['wall','gr-qc/0009013','Alcubierre · 2000 posting','The warp drive: hyper-fast travel within general relativity','Start with the original 1994 shift profile and its observer-dependent energy requirement.'],
    ['wall','gr-qc/9702026','Pfenning & Ford · 1997','The unphysical nature of “Warp Drive”','Compare sampling time with curvature scales before applying quantum bounds.'],
    ['wall','2105.03079','Santiago, Schuster & Visser · 2021','Generic warp drives violate the null energy condition','Identify which metric assumptions enter each energy-condition test.'],
    ['wall','2405.02709','Fuchs et al. · 2024','Constant Velocity Physical Warp Drive Solution','Compare the proposed subluminal shell with the flat spatial slices of the original metric. Constant motion leaves acceleration open.'],
    ['lens','1607.07022','Tsukamoto · 2016','Strong deflection limit analysis and gravitational lensing of an Ellis wormhole','Check the growth of the bending angle close to a throat.'],
    ['lens','0904.3575','Hioki & Maeda · 2009','Measurement of the Kerr Spin Parameter by Observation of a Compact Object’s Shadow','Explore how spin and inclination change the shadow benchmark.'],
    ['lens','1701.01116','Cardoso et al. · 2017','Testing strong-field gravity with tidal Love numbers','Consider tidal response as a complementary test of compact-object models.']
  ];
  const fmt=n=>n===0?'0':Math.abs(n)<.001||Math.abs(n)>=1e5?n.toExponential(3):String(+n.toPrecision(5));
  const el=(tag,parent,text)=>{
    const node=document.createElement(tag);parent.append(node);
    if(text!==undefined)node.textContent=text;
    return node;
  };
  const path=()=>$('track').value;
  function references(){
    const box=$('papers'),query=$('search').value.trim().toLowerCase();box.replaceChildren();
    for(const [key,id,author,title,note] of papers){
      if($('filter').value==='path'&&key!==path())continue;
      if(![paths[key].title,id,author,title,note].join(' ').toLowerCase().includes(query))continue;
      const row=el('article',box);
      el('small',row,author+'   /   arXiv '+id);
      const link=el('a',row,title+' ↗');
      link.href='https://arxiv.org/abs/'+id;link.target='_blank';link.rel='noopener noreferrer';
      el('p',row,note);
      el('button',row,'Cite in notebook').onclick=()=>ResearchNotebook.cite(author+' · https://arxiv.org/abs/'+id);
    }
    if(!box.childElementCount)box.textContent='No matches. Try All papers or shorten your search.';
  }
  function chart({sweep,selected,observed,columns}){
    const [x0]=sweep[0],[x1]=sweep.at(-1);
    const ys=[...sweep.map(r=>r[1]),...observed.map(r=>r[2])];
    const lo=Math.min(...ys),hi=Math.max(...ys),pad=(hi-lo||Math.abs(hi)||1)*.09;
    const X=x=>105+545*(x-x0)/(x1-x0),Y=y=>203-186*(y-lo+pad)/(hi-lo+2*pad);
    const box=$('chart');box.replaceChildren();
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
    function draw(tag,attrs,text){
      const node=document.createElementNS(svg.namespaceURI,tag);
      for(const [k,v] of Object.entries(attrs))node.setAttribute(k,v);
      if(text!==undefined)node.textContent=text;
      svg.append(node);
    }
    svg.setAttribute('viewBox','0 0 690 250');svg.setAttribute('role','img');
    svg.setAttribute('aria-label',columns[1]+' against '+columns[0]+'. '+observed.length+' comparison points.');
    box.append(svg);
    for(let i=0;i<=4;i++){
      const y=17+186*i/4,x=105+545*i/4;
      draw('path',{d:'M105 '+y+'H650 M'+x+' 17V203',stroke:'#25324a'});
      draw('text',{x:95,y:y+5,'text-anchor':'end'},fmt(hi+pad-i*(hi-lo+2*pad)/4));
      draw('text',{x,y:225,'text-anchor':'middle'},fmt(x0+i*(x1-x0)/4));
    }
    draw('text',{x:378,y:246,'text-anchor':'middle'},columns[0]);
    draw('polyline',{points:sweep.map(([x,y])=>X(x)+','+Y(y)).join(' '),fill:'none',stroke:'#75e6d7','stroke-width':3});
    draw('circle',{cx:X(selected[0]),cy:Y(selected[1]),r:6,fill:'#75e6d7',stroke:'#091525'});
    for(const [x,,y] of observed)draw('circle',{cx:X(x),cy:Y(y),r:4,fill:'#ffc16b'});
    el('p',box,'Teal · '+columns[1]+(observed.length?'     /     Gold · supplied data':''));
  }
  function snapshot(){
    const params=Object.fromEntries(paths[previous].fields.map(([k])=>{
      const input=$('param-'+k);
      return [k,input.tagName==='SELECT'?input.selectedIndex:input.valueAsNumber];
    }));
    return {version:1,path:previous,params,data:$('data').value};
  }
  function render(){
    $('stats').replaceChildren();$('chart').replaceChildren();
    $('csv').disabled=$('json').disabled=$('log').disabled=true;
    try{
      const r=analyze(snapshot()),p=paths[path()];
      const lab=path()==='lens'&&r.run.params.geometry?'bh':p.lab;
      $('link').textContent='Open '+byId(lab+'-mode').textContent+' →';
      $('link').onclick=()=>{byId(lab+'-mode').click();byId('observatory').scrollIntoView();};
      el('strong',$('stats'),p.unit+'   '+fmt(r.selected[1]));
      el('span',$('stats'),p.formula);
      if(r.rms!==null)el('span',$('stats'),'RMS residual   '+fmt(r.rms)+'   ·   '+r.observed.length+' pairs');
      chart(r);$('error').textContent='';
      $('csv').disabled=$('json').disabled=$('log').disabled=false;
    }catch(e){$('error').textContent=e.message;}
  }
  const drafts=new Map();
  let previous;
  function display(run){
    if(previous)drafts.set(previous,snapshot());
    previous=$('track').value=run.path;
    const p=paths[run.path];
    $('gravity').hidden=!['clock','gradient'].includes(run.path);
    for(const k of ['kind','title','aim','limit'])$(k).textContent=p[k];
    $('plan').replaceChildren();for(const line of p.plan)el('li',$('plan'),line);
    $('inputs').replaceChildren();
    for(const [key,name,lo,hi] of p.fields){
      const label=el('label',$('inputs'),name),select=Array.isArray(lo);
      const input=el(select?'select':'input',label);input.id='dev-param-'+key;
      if(select){for(const option of lo)input.add(new Option(option));input.selectedIndex=run.params[key];}
      else Object.assign(input,{type:'number',step:'any',min:lo,max:hi,value:run.params[key]});
    }
    $('hint').textContent='One x,y pair per line. Use '+p.fields[0][1]+' for x and '+p.unit+' for y. Up to 400 rows.';
    $('data').value=run.data;$('search').value='';$('filter').value='path';references();render();
  }
  for(const [key,p] of Object.entries(paths))$('track').add(new Option(p.title,key));
  function restore(run){analyze(run);display(run);}
  const initial=()=>({version:1,path:path(),params:defaults(path()),data:''});
  $('track').onchange=()=>display(drafts.get(path())||initial());
  $('reset').onclick=()=>display({...initial(),data:$('data').value});
  $('inputs').onsubmit=e=>e.preventDefault();
  $('inputs').oninput=$('data').oninput=render;
  $('clear').onclick=()=>{$('data').value='';render();};
  $('filter').onchange=$('search').oninput=references;
  $('load').onclick=()=>$('file').click();
  $('file').onchange=async()=>{
    const file=$('file').files[0],target=path();$('file').value='';
    if(!file)return;
    try{
      if(file.size>64000)throw Error('CSV too large.');
      const data=await file.text();
      if(target!==path())throw Error('Research path changed. Select the file again.');
      analyze({...snapshot(),data});
      if($('data').value&&!confirm('Replace the current pairs with this CSV?'))return;
      $('data').value=data;render();
    }catch(e){$('error').textContent='Load failed. '+e.message;}
  };
  $('json').onclick=()=>EHTView.download(path()+'.json',JSON.stringify({...analyze(snapshot()),papers:papers.filter(p=>p[0]===path()).map(p=>'https://arxiv.org/abs/'+p[1])},null,2),'application/json');
  $('csv').onclick=()=>{
    const a=analyze(snapshot());
    const rows=[['Series',...a.columns],['selection',...a.selected,'',''],...a.sweep.map(r=>['sweep',...r,'','']),...a.observed.map(r=>['comparison',...r])];
    EHTView.download(path()+'.csv',rows.map(r=>r.join(',')).join('\r\n'),'text/csv;charset=utf-8');
  };
  $('reset').click();
  if(location.hash==='#development')$('lab').scrollIntoView();
  return {snapshot,restore};
})();
