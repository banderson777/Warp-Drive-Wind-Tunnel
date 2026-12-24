'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs');
const {pathToFileURL}=require('node:url');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.EDGE});
  const p=await browser.newPage({viewport:{width:1440,height:1100},timezoneId:'America/Los_Angeles'});
  const errors=[];p.on('pageerror',e=>{errors.push(e);console.error(e);});
  p.setDefaultTimeout(9000);
  const click=id=>p.click('#orb-'+id),fill=(id,v)=>p.fill('#orb-'+id,v),select=(id,v)=>p.selectOption('#orb-'+id,v);
  const snap=()=>p.evaluate(()=>OrbitView.snapshot());
  const ready=()=>p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))));
  const shot=async name=>{await ready();if(process.env.PREVIEW)await p.locator('#orb-lab').screenshot({path:process.env.PREVIEW+name+'.png'});};
  const download=async id=>{
    const [d]=await Promise.all([p.waitForEvent('download'),click(id)]);
    return fs.readFileSync(await d.path(),'utf8');
  };
  try{
    await p.goto(pathToFileURL(__dirname+'/dist/index.html').href+'#orbital-wells');
    await p.waitForSelector('#orb-data tr');
    await shot('current');await click('eclipse');await shot('eclipse');
    assert.equal((await snap()).ms,Date.UTC(2024,3,8,18));
    await fill('date','2025-06-19');await fill('time','09:35:42');
    assert.equal((await snap()).ms,Date.UTC(2025,5,19,9,35,42));
    const before=await snap();
    await click('play');await p.waitForFunction(ms=>OrbitView.snapshot().ms>ms,before.ms);
    await click('play');await click('prev');await click('next');
    await click('profile');assert.equal((await snap()).origin,5);
    await fill('fraction','90');assert.equal((await snap()).xyz[0],90);
    await click('local');assert.equal((await snap()).origin,0);
    await click('map');
    await p.locator('#orb-local').click();
    const [x,y]=(await snap()).xyz;
    assert.ok(Math.abs(x)<3000&&Math.abs(y)<3000);
    await click('well');
    await click('solar');assert.equal((await snap()).origin,2);
    await select('origin','3');await fill('x','91');assert.ok(await p.isDisabled('#orb-json'));
    await fill('x','35.35');await fill('y','-97.5');await fill('z','0.01');
    await select('focus','earth');await click('tide');await click('map');await shot('map');
    await select('metric','g');await fill('scrub','80');await ready();
    const saved=await snap(),analysis=JSON.parse(await download('json'));
    assert.deepEqual(analysis.settings,saved);assert.equal(analysis.series.length,121);
    assert.equal(analysis.measurement.utc,new Date(saved.ms).toISOString());
    assert.ok(Math.abs(analysis.measurement.parts[0].d-6371.01)<1e-7);
    assert.equal((await download('csv')).split('\n').length,122);
    assert.equal((await download('field')).split('\n').length,10202);
    await click('log');await p.fill('#rn-title','Orbit test');await p.click('#rn-save');
    await p.click('#rn-close');await p.click('#tunnel-mode');await p.reload();
    await p.click('#rn-open');await p.click('#rn-list summary');await p.getByText('Replay & open',{exact:true}).click();
    await p.waitForSelector('#rn-dialog',{state:'hidden'});assert.deepEqual(await snap(),saved);
    await click('reset');
    for(const width of [910,390]){
      await p.setViewportSize({width,height:845});await shot('mobile'+width);
      assert.ok(await p.evaluate(()=>document.body.scrollWidth<=innerWidth+2));
      assert.ok(await p.evaluate(()=>document.querySelector('#orb-lab .controls').getBoundingClientRect().bottom<=document.querySelector('#orb-lab .instrument').getBoundingClientRect().top));
    }
    await p.click('#grav-mode');await click('link');await p.waitForSelector('#orb-lab');
    assert.deepEqual(errors,[]);
    console.log('Orbital gravity desktop, mobile, UTC selection, picking, playback, notebook replay and exports passed.');
  }finally{await browser.close();}
})();
