// Round 3365: Speed up a little and Slow down a little must keep the rate they set.
// They set the rate on the video and repainted the chips, but never remembered the rate, so the
// next file opened at the old speed while the chip row claimed the new one.
// Run: NODE_PATH=/tmp/vp549-deps/node_modules node tests/round3365-lp-speed-step-keeps-rate.browser.cjs
const assert=require('node:assert/strict'),run=require('./round445-harness.cjs');
run(async({p,files,boot,pick,errors})=>{
  await boot();await pick(files);
  const rate=()=>p.evaluate(()=>document.querySelector('#lpVideo').playbackRate);
  const on=(t)=>p.evaluate(t=>{const c=[].find.call(document.querySelectorAll('#lpSpeeds .chip'),x=>x.textContent===t);return c&&c.getAttribute('aria-pressed');},t);
  await p.locator('#lpSpeedUpBtn').click();await p.waitForTimeout(150);
  await p.locator('#lpSpeedUpBtn').click();await p.waitForTimeout(150);
  assert.equal(await rate(),1.5,'Speed up a little twice takes the rate to 1.5');
  assert.equal(await on('1.5x'),'true','the 1.5x chip is chosen');
  await pick(files);await p.waitForTimeout(400);
  assert.equal(await rate(),1.5,'the next file opens at the speed Speed up a little chose');
  assert.equal(await on('1.5x'),'true','and the chip row still says 1.5x');
  await p.locator('#lpSpeedDownBtn').click();await p.waitForTimeout(150);
  assert.equal(await rate(),1.25,'Slow down a little drops the rate to 1.25');
  await pick(files);await p.waitForTimeout(400);
  assert.equal(await rate(),1.25,'the next file opens at the speed Slow down a little chose');
  assert.deepEqual(errors,[]);
  console.log('PASS: Speed up a little and Slow down a little keep the speed they set for the next file');
});
