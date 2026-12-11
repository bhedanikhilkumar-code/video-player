// Round 7577: a loop cannot be shorter than half a second, so at that floor Halve and Halve here can do
// nothing - and they did nothing silently, which reads as a broken chip. They now say the loop is as small
// as it can get, and leave it alone.
// Run: NODE_PATH=/tmp/vp549-deps/node_modules node tests/round7577-lp-halve-floor-hint.browser.cjs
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
  await seek(5.5); await p.waitForTimeout(300); await p.evaluate(()=>document.querySelector('#lpSetB').click());
  await p.waitForTimeout(300);
  const len=()=>p.evaluate(()=>{const m=/·\s*([\d.]+)s/.exec(document.querySelector('#lpLoopMsg').textContent);return m?+m[1]:null;});
  const toastText=()=>p.evaluate(()=>{const t=document.querySelector('#vpToast');return t?t.textContent.trim():'';});
  const quiet=async()=>{try{await p.waitForFunction(()=>{const t=document.querySelector('#vpToast');return !t||!t.textContent.trim();},{timeout:6000});}catch(e){}};

  const l0=await len();
  assert.ok(Math.abs(l0-0.5)<=0.11,'the loop is at the half-second floor: '+l0);
  await p.evaluate(()=>document.querySelector('#lpLoopSizeRow7562 .chip[data-size="half"]').click());
  await p.waitForTimeout(400);
  const h1=await toastText();
  assert.match(h1,/as small as it can get/,'Halve says the loop is as small as it can get: "'+h1+'"');
  const l1=await len();
  assert.ok(Math.abs(l1-l0)<=0.11,'and the loop is left alone: '+l0+' -> '+l1);

  await quiet();
  await seek(5.2); await p.waitForTimeout(300);
  await p.evaluate(()=>document.querySelector('#lpLoopSizeRow7562 .chip[data-size="here"]').click());
  await p.waitForTimeout(400);
  const h2=await toastText();
  assert.match(h2,/as small as it can get/,'and Halve here says it too: "'+h2+'"');
  const l2=await len();
  assert.ok(Math.abs(l2-l0)<=0.11,'with the loop still untouched: '+l2);
  console.log('PASS: Halve and Halve here say the loop is as small as it can get instead of doing nothing');
});
