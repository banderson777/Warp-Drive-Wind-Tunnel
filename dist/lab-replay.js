'use strict';
// Bind only known lab controls. Imported keys never become selectors or actions.
const LabReplay=(()=>{
  const labs=new Map();
  function register(prefix,camera,view,apply){
    const root=document.getElementById(prefix+'-lab');
    const nodes=[...root.querySelectorAll('select,input:not([id$="-trial"])')];
    const names=nodes.map(n=>n.id||n.getAttribute('aria-label'));
    if(names.some(k=>!k)||new Set(names).size!==nodes.length)throw Error('Missing control ID in '+prefix);
    function snapshot(){
      const values=Object.fromEntries(nodes.map((n,i)=>[names[i],n.type==='checkbox'?n.checked:n.value]));
      return structuredClone({version:1,values,camera:{...camera},...view()});
    }
    function validate(r){
      const invalid=()=>{throw Error('Invalid '+prefix+' settings.');};
      if(r?.version!==1||typeof r.spatial!=='boolean'||!Number.isFinite(r.camera?.yaw)||
        !Number.isFinite(r.camera.pitch)||Math.abs(r.camera.pitch)>1.6)invalid();
      nodes.forEach((n,i)=>{
        const v=r.values?.[names[i]];
        if(n.type==='checkbox'){if(typeof v!=='boolean')invalid();return;}
        if(typeof v!=='string'||v.length>64)invalid();
        if(n.tagName==='SELECT'){
          if(![...n.options].some(o=>o.value===v))invalid();
        }else{
          const test=n.cloneNode();test.value=v;
          if(!test.validity.valid||!Number.isFinite(test.valueAsNumber)||test.valueAsNumber!==Number(v))invalid();
        }
      });
      if(prefix==='bh')for(const side of ['A','B']){
        const a=+r.values['bh-'+side+'-spin'],q=+r.values['bh-'+side+'-charge'];
        const model=r.values['Geometry '+side];
        if(a*a+q*q>=1||(a&&!model.startsWith('Kerr'))||(q&&['Schwarzschild','Kerr'].includes(model)))invalid();
      }
      if(prefix==='st'&&!['D','index'].includes(r.layer))invalid();
      if(prefix==='gw'&&typeof r.source!=='boolean')invalid();
      if(prefix==='al'&&(!Array.isArray(r.readings)||r.readings.length!==2||
        !r.readings.every(row=>Array.isArray(row)&&row.every(v=>Number.isFinite(v)&&v>=-100&&v<=1e9))))invalid();
    }
    function restore(r){
      validate(r);
      // Preset handlers reset other controls, so restore their parameters second.
      for(const [i,n] of nodes.entries())if(n.tagName==='SELECT'){
        n.value=r.values[names[i]];n.dispatchEvent(new Event('change'));
      }
      for(const [i,n] of nodes.entries())if(n.tagName!=='SELECT'){
        if(n.type==='checkbox')n.checked=r.values[names[i]];else n.value=r.values[names[i]];
      }
      if(prefix==='bh')for(const n of nodes)if(n.id.endsWith('-spin'))n.dispatchEvent(new Event('input'));
      camera.yaw=r.camera.yaw;camera.pitch=r.camera.pitch;apply(r);
    }
    labs.set(prefix+'-mode',{snapshot,restore,validate});
  }
  return {register,get:mode=>labs.get(mode)};
})();
