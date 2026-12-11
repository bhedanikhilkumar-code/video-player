// Round 7554: a practice ladder on the loop. Every pass of the A-B loop can step the speed up (here +20%)
// until a cap (here 2x), so a drill gets faster on its own; the step and the cap are shown in the loop box,
// they come back with the remembered loop, and the speed returns to where the drill started when it ends.
// Run: NODE_PATH=/tmp/vp549-deps/node_modules node tests/round7554-lp-practice-ladder.browser.cjs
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
  const line=()=>p.evaluate(()=>({text:(document.querySelector('#lpLadderLine7554')||{}).textContent||'',
    msg:document.querySelector('#lpLoopMsg').textContent}));
  const SAME=1700000000000, OTHER=1700000005000;
  await pickAs('A.mp4',SAME);
  assert.equal(await p.evaluate(()=>!!document.querySelector('#lpLadderRow7554')),true,'the loop box has a practice ladder');
  await p.evaluate(()=>{document.querySelector('#lpVideo').currentTime=5;}); await p.waitForTimeout(250);
  await p.evaluate(()=>document.querySelector('#lpSetA').click());
  await p.evaluate(()=>{document.querySelector('#lpVideo').currentTime=5.6;}); await p.waitForTimeout(250);
  await p.evaluate(()=>document.querySelector('#lpSetB').click());
  await p.evaluate(()=>document.querySelector('#lpLoopCountRow278 .chip[data-n="5"]').click());
  await p.evaluate(()=>document.querySelector('#lpLadderRow7554 .chip[data-step="20"]').click());
  await p.evaluate(()=>document.querySelector('#lpLadderRow7554 .chip[data-cap="2"]').click());
  await p.waitForTimeout(300);
  const set=await line();
  assert.match(set.text,/\+20%/,'the ladder line shows the step that was chosen');
  assert.match(set.text,/2x/,'and the cap');
  await p.evaluate(()=>document.querySelector('#lpLoopMem7547').click());
  await p.waitForTimeout(300);
  await p.evaluate(()=>{document.querySelector('#lpVideo').currentTime=4.9;});
  await p.evaluate(()=>document.querySelector('#lpVideo').play());
  const seen=[];
  for(let i=0;i<90;i++){
    const r=await rate(); if(!seen.length||seen[seen.length-1]!==r) seen.push(r);
    const m=(await line()).msg;
    if(!/Pass/.test(m)&&seen.length>1) break;
    await p.waitForTimeout(100);
  }
  const peak=Math.max.apply(null,seen);
  assert.ok(seen.length>=3,'the speed stepped up on more than one pass: '+JSON.stringify(seen));
  assert.ok(peak>=1.9&&peak<=2.01,'the ladder stopped at its cap, peak '+peak);
  assert.ok(Math.abs((await rate())-1)<0.06,'the speed went back to where the drill started, now '+await rate());
  await pickAs('B.mp4',OTHER);
  await pickAs('A.mp4',SAME);
  await p.waitForTimeout(1000);
  const back=await p.evaluate(()=>({step:document.querySelector('#lpLadderRow7554 .chip[data-step="20"]').getAttribute('aria-pressed'),
    cap:document.querySelector('#lpLadderRow7554 .chip[data-cap="2"]').getAttribute('aria-pressed'),
    line:(document.querySelector('#lpLadderLine7554')||{}).textContent||''}));
  assert.equal(back.step,'true','the remembered loop brings its ladder step back');
  assert.equal(back.cap,'true','and its cap');
  assert.match(back.line,/\+20%/,'the ladder line says so on the reopened file');
  assert.deepEqual(errors,[]);
  console.log('PASS: a practice ladder steps the speed up each pass, stops at its cap, and comes back with the loop');
});
