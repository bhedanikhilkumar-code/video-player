// Round 7624: the two typed loop boxes kept the previous file's times. Open a second file with no loop and the
// line correctly said "Set A, then set B at least 0.5 seconds later." while the boxes still read the other
// video's 0:02 / 0:04 - two statements about one state, and the boxes were the ones anything would read from
// (Enter in a field, a Halve chip), so a stale pair could arm a loop at the wrong timestamps on the wrong file.
// The boxes follow the loop now: empty when there is none, showing its own times when there is one.
// Run: NODE_PATH=/tmp/vp549-deps/node_modules node tests/round7624-typed-loop-boxes-follow-the-loop.browser.cjs
const assert=require('node:assert/strict'),run=require('./round445-harness.cjs');
run(async({p,boot,bytes,errors})=>{
  await boot();
  const b64=bytes.toString('base64');
  const pick=async(name,mt)=>p.evaluate(async ({b64,name,mt})=>{
    const bin=Uint8Array.from(atob(b64),c=>c.charCodeAt(0));
    const f=new File([bin],name,{type:'video/mp4',lastModified:mt});
    const dt=new DataTransfer(); dt.items.add(f);
    const inp=document.querySelector('#lpFile'); inp.files=dt.files; inp.dispatchEvent(new Event('change',{bubbles:true}));
  },{b64,name,mt});
  const park=async(t)=>p.evaluate(x=>{const v=document.querySelector('#lpVideo');v.pause();v.currentTime=x;},t);
  const snap=()=>p.evaluate(()=>({
    line:((document.getElementById('lpLoopMsg')||{}).textContent||'').replace(/\s+/g,' ').trim(),
    boxes:[...document.querySelectorAll('#lpLoopTypeRow input')].map(i=>i.value)}));

  await pick('A.mp4',1700000000000);
  await p.waitForFunction(()=>document.querySelector('#lpVideo').readyState>=2);
  await p.waitForTimeout(400);
  let s=await snap();
  assert.deepEqual(s.boxes,['',''],'a file with no loop starts with empty boxes: '+JSON.stringify(s.boxes));

  // A real loop: the boxes show its own times.
  await park(2); await p.evaluate(()=>document.getElementById('lpSetA').click()); await p.waitForTimeout(200);
  await park(4); await p.evaluate(()=>document.getElementById('lpSetB').click()); await p.waitForTimeout(400);
  s=await snap();
  assert.match(s.line,/Loop active/,'the loop is armed: "'+s.line+'"');
  assert.deepEqual(s.boxes,['0:02','0:04'],'the boxes show the loop that is armed: '+JSON.stringify(s.boxes));

  // A different file with no loop: the line says there is none, and the boxes agree with it.
  await pick('B.mp4',1700000000001111);
  await p.waitForTimeout(1000);
  s=await snap();
  assert.match(s.line,/Set A, then set B/,'the new file has no loop: "'+s.line+'"');
  assert.deepEqual(s.boxes,['',''],'and its boxes do not carry the other file\'s times: '+JSON.stringify(s.boxes));

  // Back to the first file: the loop is dropped by design (it is only remembered through the memory chip),
  // so the boxes stay empty rather than resurrecting a loop the line says is not there.
  await pick('A.mp4',1700000000000);
  await p.waitForTimeout(1200);
  s=await snap();
  assert.match(s.line,/Set A, then set B/,'the dropped loop is still dropped: "'+s.line+'"');
  assert.deepEqual(s.boxes,['',''],'and nothing is left in the boxes: '+JSON.stringify(s.boxes));

  // Setting a loop on this file again fills them from the loop itself.
  await park(3); await p.evaluate(()=>document.getElementById('lpSetA').click()); await p.waitForTimeout(200);
  await park(5); await p.evaluate(()=>document.getElementById('lpSetB').click()); await p.waitForTimeout(400);
  s=await snap();
  assert.deepEqual(s.boxes,['0:03','0:05'],'a new loop fills the boxes with its own times: '+JSON.stringify(s.boxes));

  // Clearing the loop empties them, in the same press.
  await p.evaluate(()=>document.getElementById('lpLoopClear').click());
  await p.waitForTimeout(400);
  s=await snap();
  assert.match(s.line,/Set A, then set B/,'clearing the loop clears the line: "'+s.line+'"');
  assert.deepEqual(s.boxes,['',''],'and the boxes with it: '+JSON.stringify(s.boxes));

  assert.deepEqual(errors,[]);
  console.log('PASS the typed loop boxes follow the loop - empty without one, its own times with one');
});
