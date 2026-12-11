// Round 7610: a recording could only be cancelled, which threw away everything captured so far. There is now a
// stop that keeps the part already recorded and says how much of the span it kept. Cancel still discards.
// Run: NODE_PATH=/tmp/vp549-deps/node_modules node tests/round7610-clip-stop-keeps-what-was-recorded.browser.cjs
const assert=require('node:assert/strict'),run=require('./round445-harness.cjs');
run(async({p,boot,bytes,errors})=>{
  await boot();
  const b64=bytes.toString('base64');
  await p.evaluate(async ({b64})=>{
    const bin=Uint8Array.from(atob(b64),c=>c.charCodeAt(0));
    const f=new File([bin],'A.mp4',{type:'video/mp4',lastModified:1700000000000});
    const dt=new DataTransfer(); dt.items.add(f);
    const inp=document.querySelector('#lpFile'); inp.files=dt.files; inp.dispatchEvent(new Event('change',{bubbles:true}));
  },{b64});
  await p.waitForFunction(()=>document.querySelector('#lpVideo').readyState>=2);
  await p.waitForTimeout(400);
  await p.evaluate(()=>document.querySelector('#lpVideo').pause());

  const st=()=>p.evaluate(()=>({stopHidden:document.querySelector('#clipStop7610').hidden,
    state:document.querySelector('#clipState277').textContent,
    saveHidden:document.querySelector('#clipSave277').hidden,
    href:(document.querySelector('#clipSave277').href||'').slice(0,5),
    paused:document.querySelector('#lpVideo').paused}));

  const before=await st();
  assert.equal(before.stopHidden,true,'the stop button is not there before a recording starts');

  // Mark a six second span, 1 s to 7 s.
  await p.evaluate(()=>{const v=document.querySelector('#lpVideo');v.currentTime=1;});
  await p.waitForTimeout(200);
  await p.evaluate(()=>document.querySelector('#clipA277').click());
  await p.evaluate(()=>{const v=document.querySelector('#lpVideo');v.currentTime=7;});
  await p.waitForTimeout(200);
  await p.evaluate(()=>document.querySelector('#clipB277').click());
  await p.waitForTimeout(200);
  await p.evaluate(()=>document.querySelector('#clipGo277').click());
  await p.waitForTimeout(300);
  const running=await st();
  assert.equal(running.stopHidden,false,'while it records there is a way to stop it');
  assert.match(running.state,/Recording clip/,'and it says it is recording: "'+running.state+'"');

  // Stop well before the end of the span.
  await p.waitForTimeout(1400);
  await p.evaluate(()=>document.querySelector('#clipStop7610').click());
  await p.waitForFunction(()=>/Stopped early/.test((document.querySelector('#clipState277')||{}).textContent||''),null,{timeout:15000});
  const stopped=await st();
  assert.match(stopped.state,/Stopped early: kept \d+:\d\d \/ 0:06/,'the stopped clip says how much of the span it kept: "'+stopped.state+'"');
  const kept=(stopped.state.match(/kept (\d+):(\d\d) \//)||[]);
  const keptSec=Number(kept[1])*60+Number(kept[2]);
  assert.ok(keptSec>=1&&keptSec<6,'what it kept is the part recorded before the stop, not the whole span: '+keptSec+' s');
  assert.equal(stopped.saveHidden,false,'and the part it kept is offered as a file');
  assert.equal(stopped.href,'blob:','a real blob, not a link to nothing');
  assert.equal(stopped.paused,true,'the file stops playing when the recording stops');
  assert.equal(stopped.stopHidden,true,'and the stop button goes away once it has been used');

  assert.deepEqual(errors,[]);
  console.log('PASS: stopping a clip keeps '+keptSec+' s of the 6 s span and says so, and the file is offered');
});
