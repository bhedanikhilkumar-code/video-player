// Round 3367: "Remember speed per file" must keep the speed whichever speed control set it.
// The memory only recorded speeds picked from the speed chip row, so a speed chosen with one of the
// preset buttons (Speed to 1.5x, Speed to 0.75x, Speed up a little...) was never remembered and the
// file came back at whatever speed the file before it had left on the video.
// Run: NODE_PATH=/tmp/vp549-deps/node_modules node tests/round3367-lp-per-file-speed-any-button.browser.cjs
const assert=require('node:assert/strict'),run=require('./round445-harness.cjs');
run(async({p,files,boot,pick,errors})=>{
  await boot();await pick(files);
  const rate=()=>p.evaluate(()=>document.querySelector('#lpVideo').playbackRate);
  const name=()=>p.evaluate(()=>document.querySelector('#lpVideo').dataset.fileName276||'');
  const chips=()=>p.evaluate(()=>[].filter.call(document.querySelectorAll('#lpSpeeds .chip'),c=>c.getAttribute('aria-pressed')==='true').map(c=>c.textContent));
  await p.locator('#lpSpdMemBtn299').click();await p.waitForTimeout(200);
  assert.equal(await p.evaluate(()=>document.querySelector('#lpSpdMemBtn299').getAttribute('aria-pressed')),'true','per-file speed memory is on');
  assert.equal(await name(),'Opening.mp4');
  await p.locator('#lpSpeed15Btn').click();await p.waitForTimeout(250);
  assert.equal(await rate(),1.5,'the preset button set 1.5x on the first file');
  await p.locator('#lpNext').click();await p.waitForTimeout(1000);
  assert.equal(await name(),'Middle.mp4','the second file is open');
  await p.locator('#lpSpeed34Btn').click();await p.waitForTimeout(250);
  assert.equal(await rate(),0.75,'the preset button set 0.75x on the second file');
  await p.locator('#lpPrev').click();await p.waitForTimeout(1400);
  assert.equal(await name(),'Opening.mp4','back on the first file');
  assert.equal(await rate(),1.5,'the first file comes back at the 1.5x a preset button gave it');
  assert.deepEqual(await chips(),['1.5x'],'and the chip row says so');
  await p.locator('#lpNext').click();await p.waitForTimeout(1400);
  assert.equal(await name(),'Middle.mp4');
  assert.equal(await rate(),0.75,'the second file comes back at its own 0.75x');
  assert.deepEqual(await chips(),['0.75x'],'and the chip row says so');
  assert.deepEqual(errors,[]);
  console.log('PASS: per-file speed memory keeps a speed set by any speed control, not only by the chip row');
});
