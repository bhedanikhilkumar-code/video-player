// Round 3390 (w31), half 1 of 3: the Large mini dock keeps its width and its one-tap sleep controls, in English.
// w31 test-only repair (press asserted): w31SleepPress3390TODAY
// Split from one guard (main 01:19, 02:39): three languages x two timer states does not fit a loaded box inside one
// guard's two pointer passes. One language per guard; each keeps every assertion the one guard had for its language,
// and the English guard also runs the language-independent closing pass (portrait restore, floating pill, sheet off).
// GUARD-BUDGET: 240 s - fine pass + coarse pass on this box 2027-01-02, guard green
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({p,c}) => {
  const cdp=await c.newCDPSession(p);
  const seconds=()=>p.evaluate(()=>document.getElementById('miniSleepBtn304').textContent.match(/\d+(?::\d\d){1,2}/)?.[0].split(':').reduce((s,n)=>s*60+Number(n),0));
  /* Round 17584 (w31, test-only repair): boundingBox() answers null while an element is between layouts - the sheet's buttons
     are mid-transition right after it opens, and on a loaded box that window is wide. This read .x off the null and the guard
     died on its own TypeError (HARNESS-FAIL "Cannot read properties of null (reading 'x')"), which is no verdict about the
     page. It waits for the control, waits for its rect to hold still, and says so plainly when the control never arrives. */
  const tap=async id=>{
    const loc=p.locator('#'+id);
    await loc.waitFor({state:'visible',timeout:15000}).catch(()=>null);
    let b=null;
    for(let i=0;i<25;i++){
      const now=await loc.boundingBox().catch(()=>null);
      if(now&&now.width>0&&now.height>0&&b&&Math.abs(now.x-b.x)<0.5&&Math.abs(now.y-b.y)<0.5&&Math.abs(now.width-b.width)<0.5&&Math.abs(now.height-b.height)<0.5){b=now;break;}
      b=now;
      await p.waitForTimeout(100);
    }
    assert.ok(b&&b.width>0,'the '+id+' was not on screen to press');
    const x=b.x+b.width/2, y=b.y+b.height/2;
    assert.equal(await p.evaluate(([x,y])=>document.elementFromPoint(x,y)?.closest('button')?.id,[x,y]),id,'the '+id+' is the control under the point that is pressed');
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
  for(const lang of ['en']){
    /* the chip cycles en -> hi -> gu, so a guard that runs one language alone has to press until its own language is on the
       page; every press is asserted, and a language that never arrives is named. */
    for(let tries=0;tries<4&&await p.evaluate(()=>document.documentElement.lang)!==lang;tries++){
      assert.equal(await p.evaluate(()=>{const b=document.getElementById('langBtn');if(!b)return 'no language chip';b.click();return 'pressed';}),'pressed','the language chip was pressed');
      await p.waitForTimeout(200);
    }
    await p.waitForFunction(lang=>document.documentElement.lang===lang,lang,{timeout:10000});
    for(const paused of [false,true]){
      /* Round 17584 (w31, test-only repair): both presses were unguarded reads - a missing switch or chip threw a
         TypeError out of the evaluate and the guard died on its own error instead of naming the page. Asserted now. */
      const sleepPress = await p.evaluate(paused=>{
        const opt=document.getElementById('sleepPlayOnly'); if(!opt) return 'no play-only switch'; if(opt.checked!==paused) opt.click();
        const b=[...document.querySelectorAll('#sleepChips button')].find(b=>/60/.test(b.textContent));
        if(!b) return 'no 60-minute sleep chip'; b.click(); return 'pressed';
      },paused);
      assert.equal(sleepPress,'pressed','the 60-minute sleep chip was pressed: '+sleepPress);
      const chip=p.locator('#miniSleepBtn304');
      await p.waitForFunction(()=>document.getElementById('miniSleepBtn304').getAttribute('aria-haspopup')==='dialog',null,{timeout:2500});
      // Round 3391: a confirmation note now owns the dock row while it shows, so the
      // countdown chip is hidden for those seconds. Measure the chip once the note has gone.
      /* Round 17584 (w31, test-only repair): Playwright's "visible" is a non-empty box, not a chip on the row - while the
         dock's confirmation note owns the row the chip is moved off-screen (measured on another lane's box: chip y -75
         against a dock at y 80), and a reading taken then called a working control broken. The wait is for the chip to be
         inside the dock's own box, and a chip that never arrives there is named with both rects. In portrait the app leaves
         the in-row mode altogether (the class drops and the floating pill carries the timer), so that case is not this
         assertion's business. */
      /* the chip is selected from inside the dock (main 02:39): a page-wide query can pick a chip that belongs to the timer
         sheet, and the sheet's chip sits above the dock where being outside the row is normal. */
      const geom=()=>p.evaluate(()=>{const d=document.getElementById('playerDock'),c=(d&&d.querySelector('#miniSleepBtn304'))||document.getElementById('miniSleepBtn304');
        if(!d||!c) return {ok:false,why:'missing element'};
        const dr=d.getBoundingClientRect(),cr=c.getBoundingClientRect();
        const rowMode=String(d.className).indexOf('sleep-in-dock3390')!==-1;
        const inside=cr.width>0&&cr.x>=dr.x-0.5&&cr.right<=dr.right+0.5&&cr.y>=dr.y-0.5&&cr.bottom<=dr.bottom+0.5;
        return {ok:rowMode?inside:cr.width>0,rowMode,inside,
          dock:{x:Math.round(dr.x),y:Math.round(dr.y),w:Math.round(dr.width),h:Math.round(dr.height),cls:String(d.className)},
          chip:{x:Math.round(cr.x),y:Math.round(cr.y),w:Math.round(cr.width),h:Math.round(cr.height),text:(c.textContent||'').trim().slice(0,30),
            outer:(c.outerHTML||'').slice(0,80),inDock:d.contains(c),parent:(c.parentElement&&(c.parentElement.id||c.parentElement.className))||''}};});
      /* 30 s, and the chip's own rect is printed every 2 s while it waits (main 02:39): under the lander several guards run at
         once, so a chip that is late because the box is loaded must not read like a chip that never arrives. */
      let geomNow=await geom();
      for(let i=0;i<15&&!geomNow.ok;i++){
        console.log('chip wait '+(i*2)+'s: chip '+JSON.stringify(geomNow.chip)+' dock '+JSON.stringify(geomNow.dock));
        await p.waitForTimeout(2000);
        geomNow=await geom();
      }
      /* the chip arrives with a transition: a tap aimed at a rect that is still moving lands where the chip was a moment ago,
         and the sheet does not open (measured on a two-pass run). Wait for the rect to hold still first. */
      let prevChip=null;
      for(let i=0;i<20;i++){const g=await geom();const key=JSON.stringify(g.chip);if(key===prevChip)break;prevChip=key;await p.waitForTimeout(100);}
      assert.ok(geomNow.ok,'chip row se bahar - the countdown chip never came inside the dock row (a chip outside the row is the defect, not a slow note): '+JSON.stringify(geomNow));
      const large=await p.locator('#playerDock').boundingBox(), t=await chip.boundingBox();
      assert.equal(large.width, fullLandscape, 'the active timer does not shrink Large');
      /* Round 17584 (w31, test-only repair): this pinned "at least 60px wider", a margin measured when Standard was 440
         at this viewport. Standard is 520 now and both sizes are capped by the viewport (standard 520 = 100vw - 48,
         large 536 = 100vw - 32 at 568 wide - measured on tip 30ddc5ef), so the 60px margin was a stale premise rather
         than a broken promise. What the chip promises is that Large is wider than Standard; that is what is pinned now,
         with both numbers in the message. */
      assert.ok(large.width > standard, `Large is wider than Standard (${large.width} vs ${standard.width})`);
      assert.ok(t.width>=44 && t.height>=44 && t.x >= large.x && t.x+t.width <= large.x+large.width && t.y>=large.y && t.y+t.height<=large.y+large.height,'countdown chip fits inside the dock row');
      assert.equal(await p.locator('#sleepPill').isVisible(),false,'no duplicate floating pill');
      const clears = await p.evaluate(() => {
        const timer = document.getElementById('miniSleepBtn304').getBoundingClientRect();
        return ['miniTitle','miniBar'].every(id => {
          const r = document.getElementById(id).getBoundingClientRect();
          return !r.width || !r.height || timer.bottom <= r.top || timer.top >= r.bottom || timer.right <= r.left || timer.left >= r.right;
        });
      });
      assert.ok(clears, 'the in-row timer does not cover the title or either progress bar');
      const initial=await seconds(); assert.ok(initial>3000,'remaining time is visible');
      await p.waitForTimeout(2200);
      const before=await seconds(); assert.ok(paused ? before >= initial-1 : before < initial,'countdown follows running or held timer');
      if(process.env.VP_CAPTURE && lang==='en' && !paused) await p.screenshot({path:'/downloads/large-dock-timer-chip.png'});
      /* the in-dock note owns the row for a few seconds after arming and covers the chip, so a press can be swallowed;
         press again (up to three) and still fail loudly if the sheet never opens. */
      let opened=false;
      for(let tries=0;tries<3&&!opened;tries++){
        await tap('miniSleepBtn304');
        opened=await p.locator('#miniSleepSheet3390[open]').waitFor({state:'visible',timeout:4000}).then(()=>true).catch(()=>false);
        if(!opened) await p.waitForTimeout(700);
      }
      assert.ok(opened,'the countdown chip opens the timer sheet within three presses (the in-dock note covers the chip for a few seconds after arming)');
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
  await p.locator('#miniSleepSheet3390').waitFor({state:'hidden',timeout:15000});
  assert.equal(await p.locator('#miniSleepBtn304').getAttribute('aria-haspopup'),null);
  console.log('PASS Large stays full-width in English, and the timer restores the floating pill in portrait');
});

