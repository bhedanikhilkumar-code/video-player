// Round 7560: trimming an end a quarter second at a time is shaping the length of the passage, so the loop
// line now says that length ("A 0:05 / B 0:12 - 7s - Loop active"), and it follows every trim.
// Run: NODE_PATH=/tmp/vp549-deps/node_modules node tests/round7560-lp-loop-length.browser.cjs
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
  const msg=()=>p.evaluate(()=>document.querySelector('#lpLoopMsg').textContent);
  const click=async d=>{await p.evaluate(s=>document.querySelector(s).click(),'#lpTrimRow7558 .chip[data-trim="'+d+'"]'); await p.waitForTimeout(150);};
  await pickAs('A.mp4',1700000000000);
  await p.evaluate(()=>{document.querySelector('#lpVideo').currentTime=5;}); await p.waitForTimeout(250);
  await p.evaluate(()=>document.querySelector('#lpSetA').click());
  await p.evaluate(()=>{document.querySelector('#lpVideo').currentTime=12;}); await p.waitForTimeout(250);
  await p.evaluate(()=>document.querySelector('#lpSetB').click()); await p.waitForTimeout(250);
  const seven=await msg();
  assert.match(seven,/7s/,'the loop line says the passage is seven seconds long: '+seven);
  assert.ok(seven.indexOf('7s')<seven.indexOf('Loop active'),'the length sits before the state: '+seven);
  await click('b+'); await click('b+');
  const longer=await msg();
  assert.match(longer,/7\.5s/,'and it follows a half second of trimming: '+longer);
  await click('a+');
  const tighter=await msg();
  assert.match(tighter,/7\.3s/,'and another quarter second: '+tighter);
  await p.evaluate(()=>document.querySelector('#lpLoopClear').click()); await p.waitForTimeout(300);
  const cleared=await msg();
  assert.ok(!/7\.\ds/.test(cleared),'clearing the loop takes the length away: '+cleared);
  assert.deepEqual(errors,[]);
  console.log('PASS: the loop line reports the length of the passage and follows every trim');
});
