// Round 10742 (w12): the sleep timer's session line says "This session: N min, N videos". The minutes are computed
// from the moment the timer was set to the moment it fired - the page's clock, not the watching. A person who sets a
// ten-minute timer, watches for a few seconds and leaves the page paused for the ten minutes is told they watched ten
// minutes. This guard says the number must be the watching, not the clock.
const assert=require('node:assert/strict');
require('./round445-harness.cjs')(async({p,pick,files})=>{
  const label=()=>p.locator('#sleepLabel').innerText();
  await p.locator('#linkInput').fill('https://youtube.com/watch?v=dQw4w9WgXcQ');
  await p.locator('#loadBtn').click();
  await p.locator('#ctl-sleep').evaluate(e=>{e.open=true;});
  await pick(files.slice(0,1));
  await p.locator('#lpVideo').evaluate(v=>{v.volume=0;return v.play();});
  await p.waitForTimeout(2500);
  await p.locator('#sleepMinutes').fill('10');
  await p.locator('#sleepStart').click();
  await p.waitForTimeout(500);
  // the person stops watching a moment after arming, and the page sits paused for the whole ten minutes
  await p.locator('#lpVideo').evaluate(v=>v.pause());
  await p.evaluate(()=>{window.__n742=Date.now;window.__d742=0;Date.now=()=>window.__n742()+window.__d742;});
  await p.evaluate(()=>{window.__d742=11*60000;});
  await p.waitForTimeout(2500);
  const said=await label();
  assert.match(said,/Sleep timer finished/,'the timer fired and said so: '+said);
  assert.match(said,/This session: /,'and the session line is there: '+said);
  const mins=Number((said.match(/This session: (\d+) min/)||[])[1]);
  assert.ok(Number.isFinite(mins),'the session line names minutes: '+said);
  assert.ok(mins<=1,'the session line counts watching, not the clock: a paused page for ten minutes and a few seconds of watching is not ten minutes - it said '+mins);
  console.log('PASS: the session line counts watching (' + mins + ' min for a few seconds of play and ten minutes of a paused page).');
}).catch(e=>{console.error(e);process.exitCode=1;});
