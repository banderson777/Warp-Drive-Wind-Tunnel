const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.EDGE});
  try{
    const page=await browser.newPage({reducedMotion:'reduce'});
    const errors=[];
    page.on('pageerror',error=>errors.push(error));
    await page.goto(pathToFileURL(__dirname+'/dist/index.html').href);
    async function check(action){
      await page.evaluate(async action=>{
        await new Promise((resolve,reject)=>{
          const timer=setTimeout(()=>reject(Error(byId('plot-error').textContent+byId('equation-status').textContent)),25000);
          document.addEventListener('tunnel-settings',()=>{clearTimeout(timer);resolve();},{once:true});
          if(Array.isArray(action)){
            byId('compare').checked=true;
            byId('model').value=action[0];
            byId('second-model').value=action[1];
            byId('model').dispatchEvent(new Event('input'));
          }else byId(action).click();
        });
        if(byId('shared').checked && panels[0].limit!==panels[1].limit) throw Error('Scale mismatch');
        for(const [i,p] of panels.entries()){
          const input=byId(i?'second-model':'model');
          if(p.snapshot.model!==(profileFor(input.value)?.family||input.value) ||
             p.get('title').textContent!==input.selectedOptions[0].textContent ||
             !p.w || !p.h || !p.trace.length) throw Error('Wrong panel '+i);
          const {nx,ny,values,surface}=p.samples;
          for(let k=0;k<values.length;k+=137){
            const x=(2*(k%nx+.5)/nx-1)*extent,y=(1-2*(Math.floor(k/nx)+.5)/ny)*vertical;
            if(values[k]!==Warp.field(x,y,p.snapshot).rho) throw Error('Wrong slice');
          }
          if(in3D && p.snapshot.model!=='flat' && !surface.every(v=>Math.abs(v)<=p.limit)) throw Error('Clipped mesh');
        }
      },action);
      console.log('Passed',action);
    }
    for(const view of ['view-slice','view-space']){
      await check(['alcubierre','natario']);
      await check(view);
      const primary=()=>page.evaluate(()=>panels[0].canvas.toDataURL());
      const reference=await primary();
      for(const other of ['pocket','shell','flat','compact','gaussian']){
        await check(['alcubierre',other]);
        if(await primary()!==reference) throw Error(view+' primary changed with '+other);
      }
      await check('shared');
      await check(['alcubierre','pocket']);
      await check('shared');
      if(await primary()!==reference) throw Error('Independent view did not restore');
      for(const pair of [['natario','alcubierre'],['flat','shell'],['shell','pocket'],['compact','gaussian'],['gaussian','compact']]) await check(pair);
    }
    await page.evaluate(()=>byId('edit-model').click());
    await check('apply-second');
    await page.fill('#expression-f','exp(-2*(r/R)^2)');
    await page.evaluate(()=>document.querySelector('#equation-form button[type=submit]').id='apply-a');
    await check('apply-a');
    const [file]=await Promise.all([page.waitForEvent('download'),page.evaluate(()=>byId('export-run').click())]);
    const path=await file.path();
    await check(['flat','shell']);
    await page.setInputFiles('#run-file',path);
    await page.waitForFunction(()=>byId('model').value==='custom' && panels[0].snapshot.custom);
    if(!await page.evaluate(()=>panels[0].snapshot.custom.formulas.f==='exp(-2*(r/R)^2)' &&
      panels[1].snapshot.custom.formulas.f==='exp(-(r/R)^2)' && panels[0].samples.min!==panels[1].samples.min))
      throw Error('Equation round trip failed');
    if(errors.length) throw errors[0];
    console.log('Independent equations restored');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
