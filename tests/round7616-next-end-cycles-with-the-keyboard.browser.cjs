// Round 7616: one control that walks A, then B, then A again, for comparing the two ends by eye. It is a plain
// button that keeps its focus, so a keyboard reader Tabs to it once and presses Enter or Space to keep cycling.
// There is no new key: every letter and nearly every punctuation key on the page is already bound.
// Run: NODE_PATH=/tmp/vp549-deps/node_modules node tests/round7616-next-end-cycles-with-the-keyboard.browser.cjs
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
  await p.evaluate(()=>{const v=document.querySelector('#lpVideo');v.muted=true;v.play();});
  await p.waitForFunction(()=>/own frame, measured/.test((document.querySelector('#lpFrameHint')||{}).textContent||''),null,{timeout:10000});
  await p.evaluate(()=>document.querySelector('#lpVideo').pause());

  const state=()=>p.evaluate(()=>({t:document.querySelector('#lpVideo').currentTime,
    paused:document.querySelector('#lpVideo').paused,
    msg:document.querySelector('#lpLoopMsg').textContent.trim(),
    focus:document.activeElement?document.activeElement.id:null,
    disabled:document.querySelector('#lpNextEnd7616')?document.querySelector('#lpNextEnd7616').disabled:null}));

  const cold=await state();
  assert.equal(cold.disabled,true,'with no loop the next-end chip is disabled: '+cold.disabled);

  await p.evaluate(()=>{const v=document.querySelector('#lpVideo');v.currentTime=2;});
  await p.waitForTimeout(150);
  await p.evaluate(()=>document.querySelector('#lpSetA').click());
  await p.evaluate(()=>{const v=document.querySelector('#lpVideo');v.currentTime=4;});
  await p.waitForTimeout(150);
  await p.evaluate(()=>document.querySelector('#lpSetB').click());
  await p.waitForTimeout(150);

  const sheet=await p.evaluate(()=>{const li=document.querySelector('#sc7616');return li?li.textContent:null;});
  assert.ok(sheet&&/Next end/.test(sheet),'the shortcut sheet lists it: "'+sheet+'"');
  assert.match(sheet,/no key of its own/,'and says plainly that it has no key: "'+sheet+'"');

  await p.evaluate(()=>{document.querySelector('#lpVideo').currentTime=3;document.querySelector('#lpNextEnd7616').focus();});
  const seen=[];
  for (let i=0;i<3;i++){
    await p.keyboard.press('Enter');
    await p.waitForTimeout(350);
    const s=await state();
    seen.push({t:Number(s.t.toFixed(3)),paused:s.paused,msg:s.msg,focus:s.focus});
    assert.equal(s.focus,'lpNextEnd7616','focus stays on the chip after press '+(i+1)+': '+s.focus);
    assert.equal(s.paused,true,'each landing pauses the file');
  }
  assert.ok(Math.abs(seen[0].t-2)<0.05&&/At A, frame 24/.test(seen[0].msg),'first press lands on A and names it: '+seen[0].t+' "'+seen[0].msg+'"');
  assert.ok(Math.abs(seen[1].t-4)<0.05&&/At B, frame 48/.test(seen[1].msg),'second press lands on B and names it: '+seen[1].t+' "'+seen[1].msg+'"');
  assert.ok(Math.abs(seen[2].t-2)<0.05&&/At A, frame 24/.test(seen[2].msg),'third press comes back to A: '+seen[2].t+' "'+seen[2].msg+'"');

  await p.keyboard.press('Space');
  await p.waitForTimeout(350);
  const spaced=await state();
  assert.ok(Math.abs(spaced.t-4)<0.05,'Space cycles too: '+spaced.t.toFixed(3));
  assert.equal(spaced.focus,'lpNextEnd7616','and focus is still on it');

  assert.deepEqual(errors,[]);
  console.log('PASS: Next end cycles A, B, A from the keyboard (Enter and Space), pausing and naming each end, with focus held');
});
