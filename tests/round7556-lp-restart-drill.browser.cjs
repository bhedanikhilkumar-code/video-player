// Round 7556: Restart drill. A drill that has climbed a ladder needs to start over from the top: playhead on
// A, pass count back to the first pass, speed back to where the ladder began, and playing again. Before this
// that was three separate corrections by hand, each one easy to forget between passes.
// Run: NODE_PATH=/tmp/vp549-deps/node_modules node tests/round7556-lp-restart-drill.browser.cjs
const assert=require('node:assert/strict'),run=require('./round445-harness.cjs');
run(async({p,boot,errors,bytes})=>{
  await boot();
  const b64=bytes.toString('base64');
  const pickAs=async(name,modified)=>{
    await p.evaluate(async ({b64,name,modified})=>{
      const bin=Uint8Array.from(atob(b64),c=>c.charCodeAt(0));
      const f=new File([bin],name,{type:'video/mp4',lastModified:modified});
      const dt=new DataTransfer(); dt.items.add(f);
      const inp=document.querySelector('#lpFile'); inp.files=dt.files; inp.dispatchEvent(new Event('change',{bubbles:true}));
    },{b64,name,modified});
    await p.waitForFunction(()=>document.querySelector('#lpVideo').readyState>=2);
    await p.waitForTimeout(500);
  };
  const st=()=>p.evaluate(()=>({t:Math.round(document.querySelector('#lpVideo').currentTime*10)/10,
    rate:Math.round(document.querySelector('#lpVideo').playbackRate*100)/100,
    paused:document.querySelector('#lpVideo').paused,
    msg:document.querySelector('#lpLoopMsg').textContent,
    label:document.querySelector('#lpRestartDrill7556').textContent,
    disabled:document.querySelector('#lpRestartDrill7556').disabled}));
  await pickAs('A.mp4',1700000000000);
  const fresh=await st();
  assert.equal(fresh.label,'Restart drill','the loop box has a Restart drill chip');
  assert.equal(fresh.disabled,true,'it is dead until a loop exists');
  await p.evaluate(()=>{document.querySelector('#lpVideo').currentTime=5;}); await p.waitForTimeout(250);
  await p.evaluate(()=>document.querySelector('#lpSetA').click());
  await p.evaluate(()=>{document.querySelector('#lpVideo').currentTime=5.6;}); await p.waitForTimeout(250);
  await p.evaluate(()=>document.querySelector('#lpSetB').click());
  await p.evaluate(()=>document.querySelector('#lpLoopCountRow278 .chip[data-n="5"]').click());
  await p.evaluate(()=>document.querySelector('#lpLadderRow7554 .chip[data-step="20"]').click());
  await p.evaluate(()=>document.querySelector('#lpLadderRow7554 .chip[data-cap="2"]').click());
  await p.waitForTimeout(200);
  await p.evaluate(()=>{document.querySelector('#lpVideo').currentTime=4.9;});
  await p.evaluate(()=>document.querySelector('#lpVideo').play());
  for(let i=0;i<40;i++){ const s=await st(); if(s.rate>1.1) break; await p.waitForTimeout(100); }
  const climbed=await st();
  assert.ok(climbed.rate>1.1,'the ladder climbed before the restart, now '+climbed.rate);
  assert.match(climbed.msg,/Pass [2-5] of 5/,'and the pass count moved on: '+climbed.msg);
  await p.evaluate(()=>document.querySelector('#lpRestartDrill7556').click());
  await p.waitForTimeout(500);
  const back=await st();
  assert.ok(Math.abs(back.rate-1)<0.06,'the speed went back to where the ladder began, now '+back.rate);
  assert.match(back.msg,/Pass 1 of 5/,'the pass count is back on the first pass: '+back.msg);
  assert.ok(Math.abs(back.t-5)<0.6,'the playhead is back on A, at '+back.t);
  assert.equal(back.paused,false,'and the drill is running again');
  await p.evaluate(()=>document.querySelector('#lpLoopClear').click()); await p.waitForTimeout(300);
  assert.equal((await st()).disabled,true,'clearing the loop makes Restart drill dead again');
  assert.deepEqual(errors,[]);
  console.log('PASS: Restart drill puts the playhead on A, resets the pass count and the ladder, and plays');
});
