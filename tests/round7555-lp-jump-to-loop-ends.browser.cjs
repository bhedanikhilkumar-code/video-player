// Round 7555: the loop box gets Jump to A and Jump to B, so the playhead can be put exactly on a boundary
// instead of hunted by hand - the thing you want every time a drill restarts or a loop end is adjusted.
// The chips are dead until that end exists, and they keep up with the loop as it changes.
// Run: NODE_PATH=/tmp/vp549-deps/node_modules node tests/round7555-lp-jump-to-loop-ends.browser.cjs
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
  const state=()=>p.evaluate(()=>({t:Math.round(document.querySelector('#lpVideo').currentTime*10)/10,
    paused:document.querySelector('#lpVideo').paused,
    aDisabled:document.querySelector('#lpJumpA7555').disabled,
    bDisabled:document.querySelector('#lpJumpB7555').disabled,
    aText:document.querySelector('#lpJumpA7555').textContent,
    bText:document.querySelector('#lpJumpB7555').textContent}));
  await pickAs('A.mp4',1700000000000);
  const fresh=await state();
  assert.equal(fresh.aText,'Jump to A','the loop box has a Jump to A chip');
  assert.equal(fresh.bText,'Jump to B','and a Jump to B chip');
  assert.equal(fresh.aDisabled,true,'Jump to A is dead until a loop start exists');
  assert.equal(fresh.bDisabled,true,'Jump to B is dead until a loop end exists');
  await p.evaluate(()=>{document.querySelector('#lpVideo').currentTime=5;}); await p.waitForTimeout(250);
  await p.evaluate(()=>document.querySelector('#lpSetA').click());
  const withA=await state();
  assert.equal(withA.aDisabled,false,'Jump to A comes alive once A is set');
  assert.equal(withA.bDisabled,true,'Jump to B still waits for B');
  await p.evaluate(()=>{document.querySelector('#lpVideo').currentTime=12;}); await p.waitForTimeout(250);
  await p.evaluate(()=>document.querySelector('#lpSetB').click()); await p.waitForTimeout(200);
  await p.evaluate(()=>{document.querySelector('#lpVideo').currentTime=20;}); await p.waitForTimeout(300);
  await p.evaluate(()=>document.querySelector('#lpJumpA7555').click()); await p.waitForTimeout(300);
  const atA=await state();
  assert.ok(Math.abs(atA.t-5)<0.2,'Jump to A puts the playhead on the loop start, at '+atA.t);
  assert.equal(atA.paused,true,'and does not start playing on its own');
  await p.evaluate(()=>document.querySelector('#lpJumpB7555').click()); await p.waitForTimeout(300);
  const atB=await state();
  assert.ok(Math.abs(atB.t-12)<0.2,'Jump to B puts the playhead on the loop end, at '+atB.t);
  await p.evaluate(()=>document.querySelector('#lpLoopClear').click()); await p.waitForTimeout(300);
  const cleared=await state();
  assert.equal(cleared.aDisabled,true,'clearing the loop makes Jump to A dead again');
  assert.equal(cleared.bDisabled,true,'and Jump to B too');
  assert.deepEqual(errors,[]);
  console.log('PASS: Jump to A and Jump to B put the playhead on the loop ends and follow the loop state');
});
