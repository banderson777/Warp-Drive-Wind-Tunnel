'use strict';
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const fs=require('node:fs');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.EDGE});
  try{
    const page=await browser.newPage({reducedMotion:'reduce',viewport:{width:1440,height:920}});
    const errors=[];
    page.on('pageerror',e=>{console.error(e);errors.push(e);});
    await page.goto(pathToFileURL(__dirname+'/dist/index.html').href);
    await page.waitForFunction(()=>panels[0].snapshot);
    async function check(pair){
      await page.evaluate(async pair=>{
        await new Promise((resolve,reject)=>{
          const timer=setTimeout(()=>reject(Error(byId('plot-error').textContent)),60000);
          document.addEventListener('tunnel-settings',()=>{clearTimeout(timer);resolve();},{once:true});
          if(Array.isArray(pair)){
            byId('compare').checked=true;
            byId('model').value=pair[0];
            byId('second-model').value=pair[1];
            byId('model').dispatchEvent(new Event('input'));
          }else if(pair==='param'){
            const input=document.querySelector('#metric-controls fieldset:last-child input');
            input.value='2';input.dispatchEvent(new Event('change'));
          }else byId(pair).click();
        });
        for(const [i,p] of panels.entries()){
          const id=byId(i?'second-model':'model').value;
          if(p.snapshot.model!==id||!p.w||!p.h||!p.trace.length)throw Error('Wrong panel '+id);
          if(!p.snapshot.tensor)continue;
          if(!p.samples.cloud.length||!p.trace.some(a=>a.launchZ&&a.path.length))throw Error('Missing depth '+id);
          const c=MetricPanels.cases.get(id),g=TensorLab.compile(c.formulas,p.snapshot.p);
          for(const [x,y,z,v] of p.samples.cloud.filter((_,i)=>i%173===0)){
            const expected=MetricPaths.sample(g,[p.snapshot.p.t,x,y,z],p.field==='cross'?'shift':p.field);
            if(expected===null?!Number.isNaN(v):Math.abs(expected-v)>1e-9)throw Error('Sample mismatch');
          }
        }
      },pair);
      console.log('Passed',pair);
    }
    const pixels=async()=>{
      await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
      return page.evaluate(()=>panels.map(p=>p.canvas.toDataURL()));
    };
    for(let i=0;i<10;i+=2){
      await check(['metric-'+i,'metric-'+(i+1)]);
      await check('view-space');
      const before=await pixels();
      await page.locator('#plots canvas').last().press('ArrowLeft');
      if((await pixels()).some((v,k)=>v===before[k]))throw Error('Unlinked orbit');
      await check('view-slice');
    }
    await page.evaluate(()=>{for(const b of document.querySelectorAll('[data-field]'))b.id='test-'+b.dataset.field;});
    await check('test-clock');
    await check('test-cross');
    await check('test-scalar');
    await check('shared');
    if(!await page.evaluate(()=>panels[0].limit===panels[1].limit))throw Error('Scale mismatch');
    await check('shared');
    await check(['alcubierre','metric-7']);
    const reference=(await pixels())[0];
    await check(['alcubierre','metric-0']);
    if((await pixels())[0]!==reference)throw Error('Primary changed');
    await check(['metric-3','metric-3']);
    await check('param');
    await check('view-space');
    const [download]=await Promise.all([page.waitForEvent('download'),page.evaluate(()=>byId('export-run').click())]);
    const file=await download.path();
    await check(['flat','shell']);
    await page.setInputFiles('#run-file',file);
    await page.waitForFunction(()=>in3D&&panels[1].snapshot.p?.t===2&&panels[0].snapshot.p?.t===0);
    const [csv]=await Promise.all([page.waitForEvent('download'),page.evaluate(()=>byId('export-rays').click())]);
    const rows=fs.readFileSync(await csv.path(),'utf8').trim().split('\n').slice(1);
    if(!rows.some(row=>+row.split(',')[7]>0)||rows.some(row=>row.includes('NaN')))throw Error('Invalid rays');
    if(errors.length)throw errors[0];
    console.log('Restored and exported');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
