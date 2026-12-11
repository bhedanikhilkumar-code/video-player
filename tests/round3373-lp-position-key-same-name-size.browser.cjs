// Round 3373: the local resume position was keyed by the file's name and byte size only, so two
// different videos that happen to share both (a "video.mp4" downloaded twice, same length) shared
// one resume point: opening the second jumped to where the first was left. The key carries the
// file's last-modified time too, so the same file still resumes and a different file does not.
// Run: NODE_PATH=/tmp/vp549-deps/node_modules node tests/round3373-lp-position-key-same-name-size.browser.cjs
const assert=require('node:assert/strict'),run=require('./round445-harness.cjs');
run(async({p,boot,pick,errors,bytes})=>{
  await boot();
  const one={name:'Same.mp4',mimeType:'video/mp4',buffer:bytes};
  await pick([one]);
  const time=()=>p.evaluate(()=>document.querySelector('#lpVideo').currentTime);
  const dur=()=>p.evaluate(()=>document.querySelector('#lpVideo').duration);
  assert.ok(await dur()>25,'the sample file is long enough to hold a resume point');
  await p.evaluate(()=>{var v=document.querySelector('#lpVideo');v.pause();v.currentTime=20;});
  await p.waitForTimeout(1200);
  assert.ok(Math.abs(await time()-20)<2,'the first file is sitting at 20 s, so a position is saved');
  // A different file that shares the name and the byte size, picked now, must not inherit that 20 s.
  await pick([{name:'Same.mp4',mimeType:'video/mp4',buffer:bytes}]);
  await p.waitForTimeout(1200);
  const t=await time();
  assert.ok(t<5,'a different file with the same name and size opens at the start, not at the first file\'s 20 s (got '+t.toFixed(1)+' s)');
  assert.deepEqual(errors,[]);
  console.log('PASS: a resume point stays with its own file even when another file shares its name and byte size');
});
