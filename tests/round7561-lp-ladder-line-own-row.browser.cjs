// Round 7561: with the hold chips in the same row, the ladder row wrapped mid-group (the "2" chip alone on a
// line) and the ladder's own line flowed inline after the chips, reading as part of the chip list. The hold
// gets its own row and the ladder line a full row under it, so neither wraps into the chips at any width.
// Run: NODE_PATH=/tmp/vp549-deps/node_modules node tests/round7561-lp-ladder-line-own-row.browser.cjs
const assert=require('node:assert/strict'),run=require('./round445-harness.cjs');
run(async({p,boot,errors,bytes})=>{
  await boot();
  const b64=bytes.toString('base64');
  await p.evaluate(async ({b64})=>{
    const bin=Uint8Array.from(atob(b64),c=>c.charCodeAt(0));
    const f=new File([bin],'A.mp4',{type:'video/mp4',lastModified:1700000000000});
    const dt=new DataTransfer(); dt.items.add(f);
    const inp=document.querySelector('#lpFile'); inp.files=dt.files; inp.dispatchEvent(new Event('change',{bubbles:true}));
  },{b64});
  await p.waitForFunction(()=>document.querySelector('#lpVideo').readyState>=2);
  await p.waitForTimeout(700);
  assert.equal(await p.evaluate(()=>!!document.querySelector('#lpLadderHoldRow7561')),true,'the hold chips have a row of their own');
  const measure=()=>p.evaluate(()=>{
    const row=document.querySelector('#lpLadderRow7554');
    const line=document.querySelector('#lpLadderLine7554');
    const chips=[...row.querySelectorAll('.chip')].map(c=>c.getBoundingClientRect());
    const hold=[...document.querySelectorAll('#lpLadderHoldRow7561 .chip')].map(c=>c.getBoundingClientRect());
    const tops=a=>[...new Set(a.map(r=>Math.round(r.top)))];
    return {lineTop:Math.round(line.getBoundingClientRect().top),
      lastStepChipBottom:Math.round(Math.max.apply(null,chips.map(r=>r.bottom))),
      holdRows:tops(hold).length, holdTop:Math.round(Math.min.apply(null,hold.map(r=>r.top))),
      stepChipRows:tops(chips).length,
      lineWidth:Math.round(line.getBoundingClientRect().width),
      holdRowWidth:Math.round(document.querySelector('#lpLadderHoldRow7561').getBoundingClientRect().width)};
  });
  let a=await measure(), b=a;
  for(let i=0;i<12;i++){ await p.waitForTimeout(80); b=await measure(); if(JSON.stringify(a)===JSON.stringify(b)) break; a=b; }
  assert.equal(b.stepChipRows,1,'the step and cap chips stay on one line, not wrapped');
  assert.equal(b.holdRows,1,'the hold chips sit on one line of their own: '+b.holdRows+' rows');
  assert.ok(b.holdTop>=b.lastStepChipBottom,'the hold row starts below the step chips');
  assert.ok(b.lineTop>=b.holdTop,'and the ladder line starts below the hold chips');
  assert.ok(b.lineWidth>b.holdRowWidth*0.9,'the ladder line takes the full width of its row ('+b.lineWidth+' of '+b.holdRowWidth+')');
  assert.deepEqual(errors,[]);
  console.log('PASS: the hold chips and the ladder line each get their own row instead of wrapping into the chip list');
});
