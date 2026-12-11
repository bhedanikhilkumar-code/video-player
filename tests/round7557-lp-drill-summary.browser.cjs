// Round 7557: a counted drill ended with "Practice loop finished: 2 passes", which never said what the ladder
// did. The finish line now carries the speed the drill started at and the speed it reached, and stays the old
// line when the speed never moved.
// Run: NODE_PATH=/tmp/vp549-deps/node_modules node tests/round7557-lp-drill-summary.browser.cjs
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
  const toast=()=>p.evaluate(()=>(document.querySelector('#vpToast')||{}).textContent||'');
  const setLoop=async()=>{
    await p.evaluate(()=>{document.querySelector('#lpVideo').currentTime=5;}); await p.waitForTimeout(250);
    await p.evaluate(()=>document.querySelector('#lpSetA').click());
    await p.evaluate(()=>{document.querySelector('#lpVideo').currentTime=5.6;}); await p.waitForTimeout(250);
    await p.evaluate(()=>document.querySelector('#lpSetB').click());
  };
  const clearToast=async()=>{ await p.evaluate(()=>{const t=document.querySelector('#vpToast'); if(t) t.click();}); await p.waitForTimeout(500); };
  // the drill is over when the loop box stops reporting a running loop, so a stale toast cannot answer for it
  const playAndWait=async(ms)=>{
    await p.evaluate(()=>{document.querySelector('#lpVideo').currentTime=4.9;});
    await p.evaluate(()=>document.querySelector('#lpVideo').play());
    for(let i=0;i<Math.ceil(ms/100);i++){
      await p.waitForTimeout(100);
      // Round 7579: the loop stays after the last pass, so the finish line in the toast is the end signal.
      const fin=await toast();
      if(fin&&/finished/.test(fin)) { await p.waitForTimeout(200); return; }
    }
  };
  await pickAs('A.mp4',1700000000000);
  // a ladder drill: the summary names the speed it climbed to
  await setLoop();
  await p.evaluate(()=>document.querySelector('#lpLoopCountRow278 .chip[data-n="2"]').click());
  await p.evaluate(()=>document.querySelector('#lpLadderRow7554 .chip[data-step="20"]').click());
  await p.evaluate(()=>document.querySelector('#lpLadderRow7554 .chip[data-cap="2"]').click());
  await p.waitForTimeout(200);
  await playAndWait(6000);
  const withLadder=await toast();
  await clearToast();
  assert.match(withLadder,/Practice loop finished: 2 passes/,'the finish line still says how many passes ran: '+withLadder);
  assert.match(withLadder,/Speed 1x to 1\.44x/,'and it names the speed the drill reached: '+withLadder);
  // no ladder: the old line, with no speed noise. The loop stays after a finish now, so the same one runs again.
  await clearToast();
  await setLoop();
  await p.evaluate(()=>document.querySelector('#lpLadderRow7554 .chip[data-step="0"]').click());
  await p.evaluate(()=>document.querySelector('#lpLoopCountRow278 .chip[data-n="2"]').click());
  await p.waitForTimeout(300);
  await p.evaluate(()=>{document.querySelector('#lpVideo').currentTime=4.9;});
  await p.evaluate(()=>document.querySelector('#lpVideo').play());
  let plain='';
  for(let i=0;i<60;i++){
    await p.waitForTimeout(100);
    const t=await toast();
    if(t&&t!==withLadder&&/finished/.test(t)){ plain=t; break; }
  }
  assert.match(plain,/Practice loop finished: 2 passes/,'a drill without a ladder still reports its passes: '+plain);
  assert.ok(!/Speed/.test(plain),'and says nothing about speed when the speed never moved: '+plain);
  assert.deepEqual(errors,[]);
  console.log('PASS: a counted drill reports the speed it climbed to, and stays quiet when the speed never moved');
});
