// Round 3362: the "Loop this file" button must show the file's real loop state.
// The o key (and a key the reader bound to the loop action) flips video.loop without
// touching the button, so the button went on saying "not pressed" while the file repeated.
// Run: NODE_PATH=/tmp/vp549-deps/node_modules node tests/round3361-lp-loop-file-follows-loop.browser.cjs
const assert=require('node:assert/strict'),run=require('./round445-harness.cjs');
run(async({p,files,boot,pick,errors})=>{
  await boot();await pick(files);
  const btn=p.locator('#lpLoopFileBtn');
  const pressed=()=>btn.getAttribute('aria-pressed');
  const loop=()=>p.evaluate(()=>document.querySelector('#lpVideo').loop);
  const settle=()=>p.waitForTimeout(180);
  assert.equal(await loop(),false,'a fresh file does not loop');
  assert.equal(await pressed(),'false','the button starts unpressed');
  await p.evaluate(()=>{if(document.activeElement)document.activeElement.blur();});
  await p.keyboard.press('o');await settle();
  assert.equal(await loop(),true,'o turns repeating on');
  assert.equal(await pressed(),'true','the button says the file repeats after the o key');
  await p.keyboard.press('o');await settle();
  assert.equal(await loop(),false,'o turns repeating off again');
  assert.equal(await pressed(),'false','the button says the file stopped repeating');
  await btn.click();await settle();
  assert.equal(await loop(),true,'the button still turns repeating on');
  assert.equal(await pressed(),'true','and shows it pressed');
  await p.evaluate(()=>{document.querySelector('#lpVideo').loop=false;});await settle();
  assert.equal(await pressed(),'false','a loop change made outside the button shows on it too');
  await p.evaluate(()=>{document.querySelector('#lpVideo').loop=true;});await settle();
  assert.equal(await pressed(),'true','and so does one that turns repeating back on');
  assert.deepEqual(errors,[]);
  console.log('PASS: the Loop this file button follows the real loop state, including the o key and changes made outside the button');
});
