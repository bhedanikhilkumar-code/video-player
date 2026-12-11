// Round 7565: the half a drill wants is the one you are standing in. Halve here narrows the loop to the half
// that contains the playhead, so a mistake heard at 0:08 inside a 0:05-0:13 loop becomes a 0:05-0:09 drill
// instead of the centre of the passage.
// Run: NODE_PATH=/tmp/vp549-deps/node_modules node tests/round7565-lp-halve-at-playhead.browser.cjs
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
  const box=()=>p.evaluate(()=>({a:document.querySelector('#lpLoopAT').value,b:document.querySelector('#lpLoopBT').value,
    msg:document.querySelector('#lpLoopMsg').textContent}));
  const click=async s=>{await p.evaluate(x=>document.querySelector(x).click(),'#lpLoopSizeRow7562 .chip[data-size="'+s+'"]'); await p.waitForTimeout(200);};
  const seek=t=>p.evaluate(n=>{document.querySelector('#lpVideo').currentTime=n;},t);
  await pickAs('A.mp4',1700000000000);
  assert.equal(await p.evaluate(()=>!!document.querySelector('#lpLoopSizeRow7562 .chip[data-size="here"]')),true,'the size row has a Halve here chip');
  await seek(5); await p.waitForTimeout(250);
  await p.evaluate(()=>document.querySelector('#lpSetA').click());
  await seek(13); await p.waitForTimeout(250);
  await p.evaluate(()=>document.querySelector('#lpSetB').click()); await p.waitForTimeout(250);
  await seek(8); await p.waitForTimeout(250);
  await click('here');
  const first=await box();
  assert.equal(first.a,'0:05','the loop still starts where it did: '+first.a);
  assert.equal(first.b,'0:09','and now ends at the centre, 0:09: '+first.b);
  await p.evaluate(()=>document.querySelector('#lpLoopClear').click()); await p.waitForTimeout(200);
  await seek(5); await p.waitForTimeout(200); await p.evaluate(()=>document.querySelector('#lpSetA').click());
  await seek(13); await p.waitForTimeout(200); await p.evaluate(()=>document.querySelector('#lpSetB').click()); await p.waitForTimeout(200);
  await seek(12); await p.waitForTimeout(250);
  await click('here');
  const second=await box();
  assert.equal(second.a,'0:09','a playhead past the centre keeps the second half, from 0:09: '+second.a);
  assert.equal(second.b,'0:13','to 0:13: '+second.b);
  await seek(20); await p.waitForTimeout(250);
  await click('here');
  const outside=await box();
  assert.equal(outside.a,'0:09','a playhead outside the loop leaves the start alone: '+outside.a);
  assert.equal(outside.b,'0:13','and the end alone: '+outside.b);
  assert.deepEqual(errors,[]);
  console.log('PASS: Halve here keeps the half of the loop the playhead is standing in');
});
