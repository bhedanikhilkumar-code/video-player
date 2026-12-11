// Round 3376: "Remember EQ per file" keyed the bass/middle/treble by the file's name alone, so a second
// video that happens to share the name opened with the first one's tone instead of the tone the player
// was set to. The key carries the size and the last-modified time too, like the speed, volume and resume keys.
// Run: NODE_PATH=/tmp/vp549-deps/node_modules node tests/round3376-lp-eq-key-same-name.browser.cjs
const assert=require('node:assert/strict'),run=require('./round445-harness.cjs');
run(async({p,boot,pick,errors,bytes})=>{
  await boot();
  const bass=()=>p.evaluate(()=>Number(document.querySelector('#lpEqB').value));
  const setBass=v=>p.evaluate(n=>{var s=document.querySelector('#lpEqB');s.value=String(n);s.dispatchEvent(new Event('input',{bubbles:true}));},v);
  await pick([{name:'Same.mp4',mimeType:'video/mp4',buffer:bytes}]);
  await p.locator('#lpEqMemBtn302').click();await p.waitForTimeout(200);
  assert.equal(await p.evaluate(()=>document.querySelector('#lpEqMemBtn302').getAttribute('aria-pressed')),'true','per-file EQ memory is on');
  const mm=await p.evaluate(()=>{var s=document.querySelector('#lpEqB');return [Number(s.min),Number(s.max)];});
  const hi=mm[1]-1, lo=mm[0]+2;
  await setBass(hi);await p.waitForTimeout(250);
  assert.equal(await bass(),hi,'the first file takes a high bass setting');
  await pick([{name:'Other.mp4',mimeType:'video/mp4',buffer:bytes}]);
  await setBass(lo);await p.waitForTimeout(250);
  assert.equal(await bass(),lo,'the second file takes a low bass setting, which is where the player now stands');
  // A different video that happens to be called Same.mp4 has no tone of its own.
  await pick([{name:'Same.mp4',mimeType:'video/mp4',buffer:bytes}]);
  await p.waitForTimeout(900);
  assert.equal(await bass(),lo,'a different file with the same name opens at the player\'s own bass, not the other Same.mp4 tone');
  assert.deepEqual(errors,[]);
  console.log('PASS: a remembered tone stays with its own file even when another file shares its name');
});
