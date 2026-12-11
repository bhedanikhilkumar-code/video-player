const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({p,c}) => {
  const cdp=await c.newCDPSession(p);
  const seconds=()=>p.evaluate(()=>document.getElementById('miniSleepBtn304').textContent.match(/\d+(?::\d\d){1,2}/)?.[0].split(':').reduce((s,n)=>s*60+Number(n),0));
  const tap=async id=>{
    const b=await p.locator('#'+id).boundingBox(), x=b.x+b.width/2, y=b.y+b.height/2;
    assert.equal(await p.evaluate(([x,y])=>document.elementFromPoint(x,y)?.closest('button')?.id,[x,y]),id);
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  };
  await p.setViewportSize({width:568,height:320});
  await p.evaluate(()=>{window.__vpCarVideo432=true;dispatchEvent(new Event('scroll'));});
  await p.waitForFunction(()=>playerDock.classList.contains('is-mini'));
  await p.addStyleTag({content:'#playerDock.is-mini{animation:none!important}'});
  const standard=(await p.locator('#playerDock').boundingBox()).width;
  await p.locator('#miniSizeBtn304').click();
  await p.waitForFunction(()=>playerDock.classList.contains('mini-lg304'));
  const fullLandscape = (await p.locator('#playerDock').boundingBox()).width;
  await p.setViewportSize({width:390,height:844});
  const fullPortrait = (await p.locator('#playerDock').boundingBox()).width;
  await p.setViewportSize({width:568,height:320});
  for(const lang of ['en','hi','gu']){
    if(lang!=='en') await p.evaluate(()=>document.getElementById('langBtn').click());
    await p.waitForFunction(lang=>document.documentElement.lang===lang,lang);
    for(const paused of [false,true]){
      await p.evaluate(paused=>{
        const opt=document.getElementById('sleepPlayOnly'); if(opt.checked!==paused) opt.click();
        [...document.querySelectorAll('#sleepChips button')].find(b=>/60/.test(b.textContent)).click();
      },paused);
      const chip=p.locator('#miniSleepBtn304');
      await p.waitForFunction(()=>document.getElementById('miniSleepBtn304').getAttribute('aria-haspopup')==='dialog',null,{timeout:2500});
      // Round 3391: a confirmation note now owns the dock row while it shows, so the
      // countdown chip is hidden for those seconds. Measure the chip once the note has gone.
      await chip.waitFor({state:'visible',timeout:14000});
      const large=await p.locator('#playerDock').boundingBox(), t=await chip.boundingBox();
      assert.equal(large.width, fullLandscape, 'the active timer does not shrink Large');
      assert.ok(large.width >= standard+60, 'Large remains wider than Standard');
      assert.ok(t.width>=44 && t.height>=44 && t.x >= large.x && t.x+t.width <= large.x+large.width && t.y>=large.y && t.y+t.height<=large.y+large.height,'countdown chip fits inside the dock row');
      assert.equal(await p.locator('#sleepPill').isVisible(),false,'no duplicate floating pill');
      const clears = await p.evaluate(() => {
        const timer = document.getElementById('miniSleepBtn304').getBoundingClientRect();
        return ['miniTitle','miniProg280','miniBar'].every(id => {
          const r = document.getElementById(id).getBoundingClientRect();
          return !r.width || !r.height || timer.bottom <= r.top || timer.top >= r.bottom || timer.right <= r.left || timer.left >= r.right;
        });
      });
      assert.ok(clears, 'the in-row timer does not cover the title or either progress bar');
      const initial=await seconds(); assert.ok(initial>3000,'remaining time is visible');
      await p.waitForTimeout(2200);
      const before=await seconds(); assert.ok(paused ? before >= initial-1 : before < initial,'countdown follows running or held timer');
      if(process.env.VP_CAPTURE && lang==='en' && !paused) await p.screenshot({path:'/downloads/large-dock-timer-chip.png'});
      await tap('miniSleepBtn304');
      await p.locator('#miniSleepSheet3390[open]').waitFor();
      if(process.env.VP_CAPTURE && lang==='en' && !paused) await p.screenshot({path:'/downloads/large-dock-timer-sheet.png'});
      assert.equal(await p.locator('#miniSleepPlus3390').textContent(), await p.locator('#sleepExtend').textContent());
      assert.equal(await p.locator('#miniSleepMinus3390').textContent(), await p.locator('#sleepShrink').textContent());
      await tap('miniSleepPlus3390'); assert.ok(await seconds() >= before+540);
      await tap('miniSleepMinus3390'); assert.ok(await seconds() <= before+5);
      await tap('miniSleepClose3390');
    }
  }
  await p.setViewportSize({width:390,height:844});
  await p.locator('#sleepPill').waitFor({state:'visible'});
  assert.equal(await p.locator('#miniSleepBtn304').getAttribute('aria-haspopup'),null);
  assert.ok(await p.locator('#playerDock.mini-lg304').count());
  assert.equal((await p.locator('#playerDock').boundingBox()).width, fullPortrait);
  await p.setViewportSize({width:568,height:320});
  await p.waitForFunction(()=>document.getElementById('miniSleepBtn304').getAttribute('aria-haspopup')==='dialog');
  await p.locator('#miniSleepBtn304').waitFor({state:'visible',timeout:14000});
  await tap('miniSleepBtn304');
  await tap('miniSleepOff3390');
  await p.locator('#miniSleepSheet3390').waitFor({state:'hidden'});
  assert.equal(await p.locator('#miniSleepBtn304').getAttribute('aria-haspopup'),null);
  console.log('PASS Large stays full-width, offers one-tap timer controls in three languages, and restores the floating timer in portrait');
});
