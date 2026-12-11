// Round 7550: when a remembered practice loop came back, the two typed loop fields stayed empty while
// the loop was running - only the Set A / Set B buttons ever filled them. The fields show the loop that
// came back, so editing it starts from what is actually looping.
// Run: NODE_PATH=/tmp/vp549-deps/node_modules node tests/round7550-lp-loop-typed-boxes-on-restore.browser.cjs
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
  const boxes=()=>p.evaluate(()=>({a:document.querySelector('#lpLoopAT').value,b:document.querySelector('#lpLoopBT').value,
    msg:document.querySelector('#lpLoopMsg').textContent}));
  const seek=t=>p.evaluate(n=>{document.querySelector('#lpVideo').currentTime=n;},t);
  const SAME=1700000000000, OTHER=1700000005000;
  await pickAs('A.mp4',SAME);
  await seek(5);await p.waitForTimeout(200);await p.evaluate(()=>document.querySelector('#lpSetA').click());
  await seek(12);await p.waitForTimeout(200);await p.evaluate(()=>document.querySelector('#lpSetB').click());
  await p.waitForTimeout(300);
  const set=await boxes();
  assert.equal(set.a,'0:05','the typed start field shows the loop start while it is set by hand');
  assert.equal(set.b,'0:12','the typed end field shows the loop end while it is set by hand');
  await p.evaluate(()=>document.querySelector('#lpLoopMem7547').click());
  await p.waitForTimeout(400);
  // clearing the loop by hand empties the fields, so anything they show after the reopen came from the
  // remembered row rather than from what was left on screen
  await p.evaluate(()=>document.querySelector('#lpLoopClear').click());
  await p.waitForTimeout(400);
  const cleared=await boxes();
  assert.equal(cleared.a,'','clearing the loop empties the typed start field');
  assert.equal(cleared.b,'','clearing the loop empties the typed end field');
  await pickAs('B.mp4',OTHER);
  await pickAs('A.mp4',SAME);
  await p.waitForTimeout(1200);
  const back=await boxes();
  assert.match(back.msg,/Loop active/,'the remembered loop is running again');
  assert.equal(back.a,'0:05','the typed start field shows the loop that came back');
  assert.equal(back.b,'0:12','the typed end field shows the loop that came back');
  assert.deepEqual(errors,[]);
  console.log('PASS: a remembered practice loop fills the typed loop fields when it comes back');
});
