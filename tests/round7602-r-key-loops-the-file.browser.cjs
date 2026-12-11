// Round 7602: R clicked the player card's loop chip, which only flips the YouTube preference, so with a local
// file open the chip read "Loop on" while the file played through once. R now acts on the file that is open.
// Run: NODE_PATH=/tmp/vp549-deps/node_modules node tests/round7602-r-key-loops-the-file.browser.cjs
const assert=require('node:assert/strict'),run=require('./round445-harness.cjs');
run(async({p,boot,bytes,errors})=>{
  await boot();
  const toastText=()=>p.evaluate(()=>{const t=document.querySelector('#vpToast');return t?t.textContent.trim():'';});
  const state=()=>p.evaluate(()=>({loop:document.querySelector('#lpVideo').loop,
    chip:document.querySelector('#lpLoopFileBtn').getAttribute('aria-pressed'),
    card:document.querySelector('#loopBtn').getAttribute('aria-pressed')}));
  const b64=bytes.toString('base64');
  await p.evaluate(async ({b64})=>{
    const bin=Uint8Array.from(atob(b64),c=>c.charCodeAt(0));
    const f=new File([bin],'A.mp4',{type:'video/mp4',lastModified:1700000000000});
    const dt=new DataTransfer(); dt.items.add(f);
    const inp=document.querySelector('#lpFile'); inp.files=dt.files; inp.dispatchEvent(new Event('change',{bubbles:true}));
  },{b64});
  await p.waitForFunction(()=>document.querySelector('#lpVideo').readyState>=2);
  await p.waitForTimeout(500);
  const before=await state();
  assert.equal(before.loop,false,'the file does not repeat to begin with');
  await p.keyboard.press('r');
  await p.waitForTimeout(400);
  const on=await state();
  assert.equal(on.loop,true,'R makes the open file repeat: '+on.loop);
  assert.equal(on.chip,'true','and the file repeat chip says so: '+on.chip);
  assert.match(await toastText(),/Repeat file: on/,'with the file repeat note: "'+await toastText()+'"');
  assert.equal(on.card,before.card,'and the player card loop is left alone: '+on.card);
  await p.evaluate(()=>{const v=document.querySelector('#lpVideo');v.currentTime=(v.duration||35)-0.3;v.play();});
  await p.waitForFunction(()=>{const v=document.querySelector('#lpVideo');return v.currentTime<2&&!v.paused;},null,{timeout:6000});
  const wrapped=await p.evaluate(()=>{const v=document.querySelector('#lpVideo');return {t:v.currentTime,paused:v.paused};});
  assert.ok(wrapped.t<2&&!wrapped.paused,'and it really loops back to the start: '+wrapped.t.toFixed(2));
  await p.evaluate(()=>document.querySelector('#lpVideo').pause());
  await p.keyboard.press('r');
  await p.waitForTimeout(400);
  const off=await state();
  assert.equal(off.loop,false,'R again stops the repeat: '+off.loop);
  assert.equal(off.chip,'false','and the chip says so: '+off.chip);
  assert.match(await toastText(),/Repeat file: off/,'with the note: "'+await toastText()+'"');
  assert.deepEqual(errors,[]);
  console.log('PASS: R repeats the open file and stops repeating it, with the chip agreeing both times');
});
