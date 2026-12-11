// Round 7615: jumping to a loop end set the playhead and left the file playing, so with the loop armed the loop
// pulled it straight back to A; it also landed wherever the time fell rather than on the frame the end was set on,
// and said nothing about where it went. The chips pause, land on that frame, and name it.
// Run: NODE_PATH=/tmp/vp549-deps/node_modules node tests/round7615-jump-to-loop-ends-frame-exact.browser.cjs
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
  // Play a moment so the frame size is measured: this clip is 12 frames a second, so a frame is 83 ms.
  await p.evaluate(()=>{const v=document.querySelector('#lpVideo');v.muted=true;v.play();});
  await p.waitForFunction(()=>/own frame, measured/.test((document.querySelector('#lpFrameHint')||{}).textContent||''),null,{timeout:10000});
  await p.evaluate(()=>document.querySelector('#lpVideo').pause());

  const msg=()=>p.evaluate(()=>document.querySelector('#lpLoopMsg').textContent.trim());
  const why=()=>p.evaluate(()=>document.querySelector('#lpJumpWhy7615').textContent.trim());
  const at=()=>p.evaluate(()=>({t:document.querySelector('#lpVideo').currentTime,paused:document.querySelector('#lpVideo').paused}));

  assert.match(await why(),/Set both ends/, 'with no loop the row says why it cannot jump: "'+await why()+'"');

  // A at 2.0 s, B at 4.0 s.
  await p.evaluate(()=>{const v=document.querySelector('#lpVideo');v.currentTime=2;});
  await p.waitForTimeout(150);
  await p.evaluate(()=>document.querySelector('#lpSetA').click());
  await p.evaluate(()=>{const v=document.querySelector('#lpVideo');v.currentTime=4;});
  await p.waitForTimeout(150);
  await p.evaluate(()=>document.querySelector('#lpSetB').click());
  await p.waitForTimeout(150);
  assert.equal(await why(),'','with both ends set the row says nothing');

  // Play, then jump to B: it must land on B and stay there instead of being pulled back to A.
  await p.evaluate(()=>{const v=document.querySelector('#lpVideo');v.currentTime=3;v.play();});
  await p.waitForTimeout(200);
  await p.evaluate(()=>document.querySelector('#lpJumpB7555').click());
  await p.waitForTimeout(600);
  const bState=await at();
  assert.equal(bState.paused,true,'jumping stops the file so the moment can be looked at');
  assert.ok(Math.abs(bState.t-4)<0.05,'and it stays on B, not pulled back to A: '+bState.t.toFixed(3));
  assert.match(await msg(),/At B, frame 48/,'and says which end and which frame: "'+await msg()+'"');

  // Jump to A, from B, while playing again.
  await p.evaluate(()=>{const v=document.querySelector('#lpVideo');v.currentTime=3;v.play();});
  await p.waitForTimeout(200);
  await p.evaluate(()=>document.querySelector('#lpJumpA7555').click());
  await p.waitForTimeout(400);
  const aState=await at();
  assert.equal(aState.paused,true,'and a jump to A stops it too');
  assert.ok(Math.abs(aState.t-2)<0.05,'landing on A: '+aState.t.toFixed(3));
  assert.match(await msg(),/At A, frame 24/,'naming A and its frame: "'+await msg()+'"');

  // Frame-exact: an A that falls inside a frame lands on that frame, not on the nearest second or keyframe.
  await p.evaluate(()=>{const v=document.querySelector('#lpVideo');v.currentTime=2.03;});
  await p.waitForTimeout(150);
  await p.evaluate(()=>document.querySelector('#lpSetA').click());
  await p.evaluate(()=>{const v=document.querySelector('#lpVideo');v.currentTime=3;});
  await p.evaluate(()=>document.querySelector('#lpJumpA7555').click());
  await p.waitForTimeout(300);
  const snapped=await at();
  assert.ok(Math.abs(snapped.t-2.0)<0.01,'A set inside a frame lands on that frame\'s start: '+snapped.t.toFixed(3));
  assert.match(await msg(),/At A, frame 24/,'and the frame number is the one A sits in: "'+await msg()+'"');

  assert.deepEqual(errors,[]);
  console.log('PASS: the jump pauses, holds against the armed loop, lands on the frame the end was set on, and names it ('+await msg()+')');
});
