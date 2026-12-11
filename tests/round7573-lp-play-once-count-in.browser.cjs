// Round 7573: Count in is a setting the user turns on for a pass, and Play once was the one control in the
// loop box that ignored it - it jumped to A and played at once. Play once now waits for the count like
// Restart drill does, and the single pass still stops at B and clears the chip.
// Run: NODE_PATH=/tmp/vp549-deps/node_modules node tests/round7573-lp-play-once-count-in.browser.cjs
const assert=require('node:assert/strict'),run=require('./round445-harness.cjs');
run(async({p,boot,bytes})=>{
  await boot();
  const b64=bytes.toString('base64');
  await p.evaluate(async ({b64})=>{
    const bin=Uint8Array.from(atob(b64),c=>c.charCodeAt(0));
    const f=new File([bin],'A.mp4',{type:'video/mp4',lastModified:1700000000000});
    const dt=new DataTransfer(); dt.items.add(f);
    const inp=document.querySelector('#lpFile'); inp.files=dt.files; inp.dispatchEvent(new Event('change',{bubbles:true}));
  },{b64});
  await p.waitForFunction(()=>document.querySelector('#lpVideo').readyState>=2);
  await p.waitForTimeout(500);
  const seek=t=>p.evaluate(n=>{document.querySelector('#lpVideo').currentTime=n;},t);
  await seek(5); await p.waitForTimeout(300); await p.evaluate(()=>document.querySelector('#lpSetA').click());
  await seek(7); await p.waitForTimeout(300); await p.evaluate(()=>document.querySelector('#lpSetB').click());
  await p.waitForTimeout(400);
  await p.evaluate(()=>document.querySelector('#lpCountIn7566').click());
  await p.waitForTimeout(200);
  const on=await p.evaluate(()=>document.querySelector('#lpCountIn7566').getAttribute('aria-pressed'));
  assert.equal(on,'true','Count in is on before the pass: '+on);

  await p.evaluate(()=>document.querySelector('#lpPlayOnce7567').click());
  await p.waitForTimeout(300);
  const early=await p.evaluate(()=>{const v=document.querySelector('#lpVideo'),m=document.querySelector('#lpCountInMsg7566');
    return {msg:m.hidden?null:m.textContent.trim(),paused:v.paused,t:v.currentTime,once:document.querySelector('#lpPlayOnce7567').getAttribute('aria-pressed')};});
  assert.ok(early.msg&&/Count in/.test(early.msg),'Play once waits for the count in instead of playing at once: '+(early.msg||'(no count in shown)'));
  assert.equal(early.paused,true,'and the video is still paused while it counts');
  assert.ok(Math.abs(early.t-5)<0.2,'with the playhead on A: '+early.t.toFixed(2));
  assert.equal(early.once,'true','and Play once still armed: '+early.once);

  await p.waitForFunction(()=>!document.querySelector('#lpVideo').paused,{timeout:6000});
  const playing=await p.evaluate(()=>({t:document.querySelector('#lpVideo').currentTime,msg:document.querySelector('#lpCountInMsg7566').hidden}));
  assert.equal(playing.msg,true,'the count in clears when the pass starts');
  assert.ok(playing.t>=4.9&&playing.t<6.2,'and the pass starts from A, not from the beginning: '+playing.t.toFixed(2));

  await p.waitForFunction(()=>document.querySelector('#lpVideo').paused,{timeout:6000});
  const done=await p.evaluate(()=>({t:document.querySelector('#lpVideo').currentTime,once:document.querySelector('#lpPlayOnce7567').getAttribute('aria-pressed')}));
  assert.ok(Math.abs(done.t-7)<0.25,'the single pass stops at B: '+done.t.toFixed(2));
  assert.equal(done.once,'false','and Play once is spent: '+done.once);
  console.log('PASS: Play once waits for the count in, plays the single pass from A and stops at B');
});
