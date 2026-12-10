const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
// Round 3391: the storage keys in the app-data card (vp-prefs.v1, vp-tour.v1) were pinned at 12px by
// an inline style on the element, so no stylesheet rule could ever scale them with the Larger text
// setting - they stayed 12px on a page that had grown. The size and the wrapping live in a class now,
// so they follow the setting (14px) without clipping or spilling out of their row.
const read=async(w,big)=>{
 await p.setViewportSize({width:w,height:844});await p.waitForTimeout(400);
 await p.evaluate(b=>document.documentElement.classList.toggle('big-text',b),big);
 await p.waitForTimeout(500);
 return p.evaluate(()=>[...document.querySelectorAll('code')]
  .filter(c=>/^vp-/.test(c.textContent.trim()))
  .map(c=>{
   const cs=getComputedStyle(c),r=c.getBoundingClientRect(),row=c.parentElement.getBoundingClientRect();
   return {key:c.textContent.trim().slice(0,16),fs:+parseFloat(cs.fontSize).toFixed(1),
    line:+r.height.toFixed(1),clip:c.scrollWidth>c.clientWidth+1,
    out:r.right>row.right+1.5,docOver:document.documentElement.scrollWidth-window.innerWidth};
  }));
};
for(const w of [390,320]){
 const off=await read(w,false),on=await read(w,true);
 assert.ok(off.length>=2,'the storage keys are rendered at '+w+'px ('+off.length+' found)');
 assert.equal(on.length,off.length,'the same storage keys stay rendered at '+w+'px');
 off.forEach((o,i)=>{
  const n=on[i];
  assert.equal(o.fs,12,'the storage key starts at 12px at '+w+'px ('+o.key+' '+o.fs+'px)');
  assert.ok(n.fs>=14,'the storage key follows Larger text at '+w+'px ('+o.key+' '+o.fs+' -> '+n.fs+'px)');
  assert.ok(n.line>o.line,'the key line box grows at '+w+'px ('+o.key+' '+o.line+' -> '+n.line+'px)');
  assert.equal(n.clip,false,'the key is not clipped at '+w+'px ('+o.key+')');
  assert.equal(n.out,false,'the key stays inside its row at '+w+'px ('+o.key+')');
  assert.equal(n.docOver,0,'the page stays screen-wide at '+w+'px ('+o.key+')');
 });
}
await p.evaluate(()=>document.documentElement.classList.remove('big-text'));
assert.deepEqual(errors,[]);
console.log('PASS storage keys follow Larger text (12 -> 14px) without clipping at 320 and 390');
});
