// Round 7549: a remembered practice loop brought back A and B but not the repeat count, so a passage
// drilled ten times came back as an endless loop. The count is now part of the remembered row, changing
// it while the loop is remembered updates that row, and a row saved before this round (no count) comes
// back as an endless loop rather than a broken one.
// Run: NODE_PATH=/tmp/vp549-deps/node_modules node tests/round7549-lp-loop-count-remembered.browser.cjs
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
  const chip=n=>p.locator('#lpLoopCountRow278 .chip[data-n="'+n+'"]');
  const activeN=()=>p.evaluate(()=>[...document.querySelectorAll('#lpLoopCountRow278 .chip')].filter(c=>c.getAttribute('aria-pressed')==='true').map(c=>c.dataset.n));
  const seek=t=>p.evaluate(n=>{document.querySelector('#lpVideo').currentTime=n;},t);
  const SAME=1700000000000, OTHER=1700000005000;
  await pickAs('Same.mp4',SAME);
  await seek(5);await p.locator('#lpSetA').click();await p.waitForTimeout(200);
  await seek(12);await p.locator('#lpSetB').click();await p.waitForTimeout(300);
  await chip(3).click();await p.waitForTimeout(200);
  await p.locator('#lpLoopMem7547').click();await p.waitForTimeout(400);
  assert.match(await msg(),/Pass 1 of 3/,'the count is running on the open file');
  // switch away and put the session count back to endless, so a restored count can only come from the row
  await pickAs('Other.mp4',OTHER);
  await chip(0).click();await p.waitForTimeout(200);
  assert.deepEqual(await activeN(),['0'],'the other file starts endless');
  await pickAs('Same.mp4',SAME);
  await p.waitForTimeout(1200);
  assert.match(await msg(),/Pass 1 of 3/,'the remembered loop comes back with its repeat count');
  assert.deepEqual(await activeN(),['3'],'and the 3x chip is the one shown as chosen');
  // changing the count while the loop is remembered updates the stored row
  await chip(5).click();await p.waitForTimeout(300);
  assert.match(await msg(),/Pass 1 of 5/,'the new count applies at once');
  await pickAs('Other.mp4',OTHER);
  await chip(0).click();await p.waitForTimeout(200);
  await pickAs('Same.mp4',SAME);
  await p.waitForTimeout(1200);
  assert.match(await msg(),/Pass 1 of 5/,'the count changed on the remembered loop is the one that comes back');
  // a row saved before this round has no count: endless, not broken
  await p.evaluate(()=>{
    const o=JSON.parse(localStorage.getItem('vp-lploops.v1')||'{}');
    const k=Object.keys(o)[0];
    o[k]={a:o[k].a,b:o[k].b};
    localStorage.setItem('vp-lploops.v1',JSON.stringify(o));
  });
  await pickAs('Other.mp4',OTHER);
  await chip(0).click();await p.waitForTimeout(200);
  await pickAs('Same.mp4',SAME);
  await p.waitForTimeout(1200);
  assert.match(await msg(),/Loop active/,'an older remembered loop still comes back');
  assert.deepEqual(await activeN(),['0'],'and it comes back endless, with no count chosen');
  assert.deepEqual(errors,[]);
  console.log('PASS: a remembered practice loop brings back its repeat count, and an older row comes back endless');
});
