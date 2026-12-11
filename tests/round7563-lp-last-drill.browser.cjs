// Round 7563: the finish line was a toast, so how many passes a drill ran and what speed it reached was gone a
// few seconds later. The loop box keeps the last result on screen until the next drill starts or another file
// opens.
// Run: NODE_PATH=/tmp/vp549-deps/node_modules node tests/round7563-lp-last-drill.browser.cjs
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
  const last=()=>p.evaluate(()=>{const e=document.querySelector('#lpDrillLast7563');return {exists:!!e,hidden:e?e.hidden:null,text:e?e.textContent:''};});
  const msg=()=>p.evaluate(()=>document.querySelector('#lpLoopMsg').textContent);
  const SAME=1700000000000, OTHER=1700000005000;
  await pickAs('A.mp4',SAME);
  const before=await last();
  assert.equal(before.exists,true,'the loop box has a line for the last drill');
  assert.equal(before.hidden,true,'and it is hidden before any drill has run');
  await p.evaluate(()=>{document.querySelector('#lpVideo').currentTime=5;}); await p.waitForTimeout(250);
  await p.evaluate(()=>document.querySelector('#lpSetA').click());
  await p.evaluate(()=>{document.querySelector('#lpVideo').currentTime=5.6;}); await p.waitForTimeout(250);
  await p.evaluate(()=>document.querySelector('#lpSetB').click());
  await p.evaluate(()=>document.querySelector('#lpLoopCountRow278 .chip[data-n="2"]').click());
  await p.evaluate(()=>document.querySelector('#lpLadderRow7554 .chip[data-step="20"]').click());
  await p.waitForTimeout(200);
  await p.evaluate(()=>{document.querySelector('#lpVideo').currentTime=4.9;});
  await p.evaluate(()=>document.querySelector('#lpVideo').play());
  // Round 7579: the drill now ends with the loop still in place, so the result line is what says it finished.
  for(let i=0;i<120;i++){ await p.waitForTimeout(100); if(!(await p.evaluate(()=>document.querySelector('#lpDrillLast7563').hidden))) break; }
  await p.waitForTimeout(300);
  const after=await last();
  assert.equal(after.hidden,false,'the result stays on screen after the drill ends');
  assert.match(after.text,/Practice loop finished: 2 passes/,'and it says how many passes ran: '+after.text);
  assert.match(after.text,/1x to 1\.44x/,'and the speed it climbed to: '+after.text);
  await p.evaluate(()=>{document.querySelector('#lpVideo').currentTime=6;}); await p.waitForTimeout(250);
  await p.evaluate(()=>document.querySelector('#lpSetA').click());
  await p.evaluate(()=>{document.querySelector('#lpVideo').currentTime=9;}); await p.waitForTimeout(250);
  await p.evaluate(()=>document.querySelector('#lpSetB').click()); await p.waitForTimeout(300);
  assert.equal((await last()).hidden,true,'setting a new drill clears the last result');
  await p.evaluate(()=>{document.querySelector('#lpVideo').currentTime=4.9;});
  await p.evaluate(()=>document.querySelector('#lpVideo').play());
  // Round 7579: the drill now ends with the loop still in place, so the result line is what says it finished.
  for(let i=0;i<120;i++){ await p.waitForTimeout(100); if(!(await p.evaluate(()=>document.querySelector('#lpDrillLast7563').hidden))) break; }
  await p.waitForTimeout(300);
  assert.equal((await last()).hidden,false,'a second drill leaves its own result');
  await pickAs('B.mp4',OTHER);
  await pickAs('A.mp4',SAME);
  await p.waitForTimeout(800);
  assert.equal((await last()).hidden,true,'another file starts with no last drill');
  assert.deepEqual(errors,[]);
  console.log('PASS: the last drill result stays in the loop box until a new drill or another file');
});
