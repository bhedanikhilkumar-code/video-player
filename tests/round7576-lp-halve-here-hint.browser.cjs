// Round 7576: Halve here narrows the loop around the playhead, so with the playhead outside the loop it can
// do nothing - and it did nothing silently, which reads as a broken chip. It now says where the playhead has
// to be, and the loop is left exactly as it was.
// Run: NODE_PATH=/tmp/vp549-deps/node_modules node tests/round7576-lp-halve-here-hint.browser.cjs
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
  await seek(12); await p.waitForTimeout(300); await p.evaluate(()=>document.querySelector('#lpSetB').click());
  await p.waitForTimeout(300);
  const len=()=>p.evaluate(()=>{const m=/·\s*([\d.]+)s/.exec(document.querySelector('#lpLoopMsg').textContent);return m?+m[1]:null;});
  const toastText=()=>p.evaluate(()=>{const t=document.querySelector('#vpToast');return t?t.textContent.trim():'';});
  const here=()=>p.evaluate(()=>document.querySelector('#lpLoopSizeRow7562 .chip[data-size="here"]').click());

  await seek(8); await p.waitForTimeout(300);
  await here(); await p.waitForTimeout(300);
  const inside=await len();
  assert.ok(Math.abs(inside-3.5)<=0.11,'the loop halves around the playhead when it is inside: '+inside);

  await seek(20); await p.waitForTimeout(300);
  await here(); await p.waitForTimeout(400);
  const hint=await toastText();
  assert.match(hint,/playhead inside the loop/,'the chip says where the playhead has to be: "'+hint+'"');
  const after=await len();
  assert.ok(Math.abs(after-inside)<=0.11,'and the loop is left as it was: '+inside+' -> '+after);
  console.log('PASS: Halve here says where the playhead has to be instead of doing nothing silently');
});
