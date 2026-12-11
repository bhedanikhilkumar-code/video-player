// Round 7603: the player had no idea how long a frame was, so a "step one frame" control would have had to
// guess 1/30 s - wrong on the 12 frame a second clip this test uses. The chips measure the frame size from the
// file while it plays, step by that, and before anything has been measured they say so and do not move the
// playhead at all. Run: NODE_PATH=/tmp/vp549-deps/node_modules node tests/round7603-frame-step.browser.cjs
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
  await p.waitForTimeout(300);

  const chips=await p.evaluate(()=>({back:!!document.querySelector('#lpFrameBack7603'),
    fwd:!!document.querySelector('#lpFrameFwd7603'),hint:(document.querySelector('#lpFrameHint7603')||{}).textContent||''}));
  assert.ok(chips.back&&chips.fwd,'the frame step chips are on the page');
  assert.match(chips.hint,/play a moment/i,'before anything has played the hint says what it needs: "'+chips.hint+'"');

  // Nothing measured yet: the chips must say so and leave the playhead alone.
  await p.evaluate(()=>{const v=document.querySelector('#lpVideo');v.pause();v.currentTime=5;});
  await p.waitForTimeout(200);
  const t0=await p.evaluate(()=>document.querySelector('#lpVideo').currentTime);
  await p.evaluate(()=>document.querySelector('#lpFrameFwd7603').click());
  await p.waitForTimeout(250);
  const t1=await p.evaluate(()=>document.querySelector('#lpVideo').currentTime);
  const toast1=await p.evaluate(()=>{const t=document.querySelector('#vpToast');return t?t.textContent.trim():'';});
  assert.ok(Math.abs(t1-t0)<0.001,'an unmeasured frame step does not move the playhead: '+t0.toFixed(3)+' -> '+t1.toFixed(3));
  assert.match(toast1,/Play a moment first/i,'and it says why instead of jumping: "'+toast1+'"');

  // Play a moment so the frame size can be measured, then pause.
  await p.evaluate(()=>{const v=document.querySelector('#lpVideo');v.muted=true;v.play();});
  await p.waitForFunction(()=>/Frame step: \d+ ms/.test((document.querySelector('#lpFrameHint7603')||{}).textContent||''),null,{timeout:10000});
  await p.evaluate(()=>document.querySelector('#lpVideo').pause());
  const hint=await p.evaluate(()=>document.querySelector('#lpFrameHint7603').textContent);
  const stepMs=Number((hint.match(/Frame step: (\d+) ms/)||[])[1]);
  assert.ok(stepMs>=60&&stepMs<=110,'the measured frame size comes from the 12 frame a second clip, not a 33 ms guess: '+hint);
  const step=stepMs/1000;

  const before=await p.evaluate(()=>document.querySelector('#lpVideo').currentTime);
  await p.evaluate(()=>document.querySelector('#lpFrameFwd7603').click());
  await p.waitForTimeout(250);
  const after=await p.evaluate(()=>{const v=document.querySelector('#lpVideo');return {t:v.currentTime,paused:v.paused};});
  const moved=after.t-before;
  assert.ok(moved>step*0.5&&moved<step*1.6,'one frame forward moves the playhead about one frame: '+moved.toFixed(4)+' vs '+step.toFixed(4));
  assert.ok(after.paused,'and stepping holds the picture still: '+(after.paused?'paused':'still playing'));
  const toast2=await p.evaluate(()=>{const t=document.querySelector('#vpToast');return t?t.textContent.trim():'';});
  assert.match(toast2,/One frame forward \(/,'and names the distance it used: "'+toast2+'"');

  await p.evaluate(()=>document.querySelector('#lpFrameBack7603').click());
  await p.waitForTimeout(250);
  const backT=await p.evaluate(()=>document.querySelector('#lpVideo').currentTime);
  const backBy=after.t-backT;
  assert.ok(backBy>step*0.5&&backBy<step*1.6,'one frame back returns the playhead about one frame: '+backBy.toFixed(4));

  // A frame back at the very start stays at the start rather than going negative.
  await p.evaluate(()=>{document.querySelector('#lpVideo').currentTime=0;document.querySelector('#lpFrameBack7603').click();});
  await p.waitForTimeout(200);
  const atZero=await p.evaluate(()=>document.querySelector('#lpVideo').currentTime);
  assert.ok(atZero>=0&&atZero<0.001,'stepping back at the start stays at the start: '+atZero);

  assert.deepEqual(errors,[]);
  console.log('PASS: the frame step chips measure the file\'s own frame size ('+stepMs+' ms), step by it, and say so before they can');
});
