// Round 7559: a ladder that climbs on every pass is the sprint shape. Learning a passage wants the same tempo
// a few times before it moves, so the ladder can hold each speed for 1, 2 or 3 passes. The hold rides the
// remembered loop with the step and the cap.
// Run: NODE_PATH=/tmp/vp549-deps/node_modules node tests/round7559-lp-ladder-hold.browser.cjs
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
  const rate=()=>p.evaluate(()=>Math.round(document.querySelector('#lpVideo').playbackRate*100)/100);
  const line=()=>p.evaluate(()=>(document.querySelector('#lpLadderLine7554')||{}).textContent||'');
  const msg=()=>p.evaluate(()=>document.querySelector('#lpLoopMsg').textContent);
  const SAME=1700000000000, OTHER=1700000005000;
  await pickAs('A.mp4',SAME);
  await p.evaluate(()=>{document.querySelector('#lpVideo').currentTime=5;}); await p.waitForTimeout(250);
  await p.evaluate(()=>document.querySelector('#lpSetA').click());
  await p.evaluate(()=>{document.querySelector('#lpVideo').currentTime=5.6;}); await p.waitForTimeout(250);
  await p.evaluate(()=>document.querySelector('#lpSetB').click());
  await p.evaluate(()=>document.querySelector('#lpLoopCountRow278 .chip[data-n="5"]').click());
  await p.evaluate(()=>document.querySelector('#lpLadderRow7554 .chip[data-step="20"]').click());
  await p.evaluate(()=>document.querySelector('#lpLadderRow7554 .chip[data-cap="2"]').click());
  await p.evaluate(()=>document.querySelector('#lpLadderHoldRow7561 .chip[data-hold="2"]').click());
  await p.waitForTimeout(300);
  const chosen=await line();
  assert.match(chosen,/every 2 passes/,'the ladder line says the speed holds for two passes: '+chosen);
  assert.equal(await p.evaluate(()=>document.querySelector('#lpLadderHoldRow7561 .chip[data-hold="2"]').getAttribute('aria-pressed')),'true','and the 2 chip is the chosen one');
  await p.evaluate(()=>document.querySelector('#lpLoopMem7547').click()); await p.waitForTimeout(300);
  await p.evaluate(()=>{document.querySelector('#lpVideo').currentTime=4.9;});
  await p.evaluate(()=>document.querySelector('#lpVideo').play());
  // watch the speed pass by pass: it must sit still for two passes, then step
  const seen=[]; let passes=[];
  for(let i=0;i<120;i++){
    const r=await rate(), m=await msg();
    if(!seen.length||seen[seen.length-1]!==r) seen.push(r);
    if(!/Pass/.test(m)) break;
    await p.waitForTimeout(100);
  }
  assert.ok(seen.length>=3,'the ladder stepped more than once: '+JSON.stringify(seen));
  assert.ok(seen[1]>seen[0]+0.05,'the first step came after the hold, not on the first pass: '+JSON.stringify(seen));
  assert.ok(seen[1]<=1.21&&seen[1]>=1.19,'the first step is one ladder step, at '+seen[1]);
  await pickAs('B.mp4',OTHER);
  await pickAs('A.mp4',SAME);
  await p.waitForTimeout(1000);
  assert.equal(await p.evaluate(()=>document.querySelector('#lpLadderHoldRow7561 .chip[data-hold="2"]').getAttribute('aria-pressed')),'true','the hold comes back with the remembered loop');
  assert.match(await line(),/every 2 passes/,'and the line says so on the reopened file');
  assert.deepEqual(errors,[]);
  console.log('PASS: a ladder holds each speed for the chosen number of passes and remembers the hold');
});
