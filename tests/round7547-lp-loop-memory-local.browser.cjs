// Round 7547: the local practice loop was forgotten the moment the file closed, so a passage being
// drilled had to be found again every time. The loop box's "Remember this loop" chip keeps it per file,
// keyed by name, size and last-modified time like the other per-file memories, and brings it back.
// The files are handed to the picker with a fixed last-modified time so "the same file" is the same file.
// Run: NODE_PATH=/tmp/vp549-deps/node_modules node tests/round7547-lp-loop-memory-local.browser.cjs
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
  const pressed=()=>p.evaluate(()=>document.querySelector('#lpLoopMem7547').getAttribute('aria-pressed'));
  const seek=t=>p.evaluate(n=>{document.querySelector('#lpVideo').currentTime=n;},t);
  const SAME=1700000000000, OTHER=1700000005000;
  await pickAs('Same.mp4',SAME);
  assert.equal(await p.evaluate(()=>!!document.querySelector('#lpLoopMem7547')),true,'the local practice loop box has a remember chip');
  await seek(5);await p.locator('#lpSetA').click();await p.waitForTimeout(200);
  await seek(12);await p.locator('#lpSetB').click();await p.waitForTimeout(300);
  assert.match(await msg(),/A /,'the loop is set on the open file');
  await p.locator('#lpLoopMem7547').click();await p.waitForTimeout(400);
  assert.equal(await pressed(),'true','the chip remembers the loop for this file');
  await pickAs('Other.mp4',OTHER);
  assert.equal(await pressed(),'false','a different file starts with no remembered loop');
  assert.ok(!/Loop active/.test(await msg()),'and no loop is running on it');
  await pickAs('Same.mp4',SAME);
  await p.waitForTimeout(1200);
  assert.equal(await pressed(),'true','the same file shows its loop remembered again');
  assert.match(await msg(),/Loop active/,'and the loop is running on the player again');
  await pickAs('Same.mp4',1700000009000);
  assert.equal(await pressed(),'false','a different file with the same name starts with no loop');
  assert.deepEqual(errors,[]);
  console.log('PASS: a practice loop is remembered for a local file and comes back when it reopens');
});
