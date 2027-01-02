// GUARD-BUDGET: 90 s - four choices on one page (30 s, 1 min, 2 min and Off), each measured with two clock jumps and a
// touch, measured 31 s alone on this box.
// Round 17495 (w12, timers lane): "Auto-dim when idle" offers Off / 30 s / 1 min / 2 min (prefs.autoDim285) and promises
// "While a video plays and you stop touching the screen, the light slowly sinks after the time you pick; any touch or key
// brings it back." Three guards mention autoDim285 and the one that uses a value uses 30; the 1 minute and 2 minute choices
// were never measured at their fire points.
// Measured on the tip with the wait fixed at 30000 (so 1 min and 2 min dimmed at 30 s): RED in 24 s, "with auto-dim at 60 s,
// 55 s of no touch leaves the light on". And with wake() no longer undimming: RED in 23 s, "a touch brings the light straight
// back".
// Clean: 31 s, four choices, 0 wrong.
// Run: NODE_PATH=<node_modules> node tests/round17495-auto-dim-waits-the-seconds-each-chip-names.browser.cjs
const assert=require('node:assert/strict');
const run=require('./round445-harness.cjs');
const S=Date.now(); const T=m=>console.error('t '+((Date.now()-S)/1000).toFixed(1)+' '+m);
run(async({p,boot,pick,files})=>{
  const dim=()=>p.evaluate(()=>{const v=document.getElementById('vpAutoDimVeil285');return !!(v&&v.classList.contains('on'));});
  const stored=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('vp-prefs.v1')||'{}').autoDim285);
  await boot();
  await p.clock.install({time:new Date('2026-12-19T12:00:00')});
  await p.reload({waitUntil:'domcontentloaded'});
  await p.waitForFunction(()=>window.__vpMainOk325,null,{timeout:60000});
  await pick([files[0]]);
  await p.evaluate(()=>{const v=document.querySelector('#lpVideo');v.volume=0;return v.play();});
  await p.waitForTimeout(600);
  T('playing');
  const cases=[[2,30],[3,60],[4,120]];
  for(const [idx,sec] of cases){
    await p.locator('#autoDimChips285 button:nth-child('+idx+')').click();
    await p.waitForTimeout(200);
    assert.equal(await stored(),sec,'the chip at position '+idx+' writes '+sec+' to the prefs (got '+(await stored())+')');
    await p.clock.fastForward((sec-5)*1000);
    assert.equal(await dim(),false,'with auto-dim at '+sec+' s, '+(sec-5)+' s of no touch leaves the light on');
    await p.clock.fastForward(10000);
    assert.equal(await dim(),true,'and at '+(sec+5)+' s the veil is down');
    await p.evaluate(()=>{window.dispatchEvent(new Event('pointerdown'));});
    await p.waitForTimeout(150);
    assert.equal(await dim(),false,'a touch brings the light straight back');
    T('case '+sec+' ok');
  }
  await p.locator('#autoDimChips285 button:nth-child(1)').click();
  await p.waitForTimeout(200);
  assert.equal(await stored(),0,'the Off chip writes 0');
  await p.clock.fastForward(300*1000);
  assert.equal(await dim(),false,'and with Off the veil never comes, however long the hands are still');
  T('off ok');
  console.log('PASS auto-dim waits the seconds each chip names, and Off never dims');
}).catch(e=>{console.error('FAIL '+String(e.message||e).split('\n')[0]);process.exitCode=1;});

