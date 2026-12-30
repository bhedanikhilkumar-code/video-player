const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
// Round 3389: four card headings took their size from the UA h3/h4 em step off a small parent, so no
// rule of their own grew them and they stayed at 14-15px with the Larger text setting on: "Due now",
// the offline session builder, "Recommended" and "Saved rules". They follow the setting now (16px,
// the same size the library headings use), with no clipping and nothing spilling out of the card.
const ids=['rvDueH','offlineSessionTitle435','lpRecsH505','smSavedT262'];
const read=async(w,big)=>{
 await p.setViewportSize({width:w,height:844});await p.waitForTimeout(400);
 await p.evaluate(b=>document.documentElement.classList.toggle('big-text',b),big);
 await p.waitForTimeout(500);
 return p.evaluate((ids)=>ids.map(id=>{
  const e=document.getElementById(id);
  if(!e)return {id,missing:true};
  const cs=getComputedStyle(e),r=e.getBoundingClientRect(),pr=e.parentElement.getBoundingClientRect();
  return {id,fs:+parseFloat(cs.fontSize).toFixed(1),line:+r.height.toFixed(1),
   vis:r.width>0&&cs.display!=='none',clip:e.scrollWidth>e.clientWidth+1,
   out:r.right>pr.right+1||r.left<pr.left-1,
   other:(()=>{const o=document.getElementById('offlineBundleImportTitle437');
    return o?+parseFloat(getComputedStyle(o).fontSize).toFixed(1):null;})()};
 }),ids);
};
for(const w of [390,320]){
 const off=await read(w,false),on=await read(w,true);
 off.forEach((o,i)=>{
  const n=on[i];
  assert.ok(!o.missing,'the heading is present at '+w+'px ('+o.id+')');
  assert.ok(o.vis&&n.vis,'the heading stays visible at '+w+'px ('+o.id+')');
  assert.ok(o.fs<15.5,'the heading starts at 14-15px at '+w+'px ('+o.id+' '+o.fs+'px)');
  assert.ok(n.fs>=15.5,'the heading follows Larger text at '+w+'px ('+o.id+' '+o.fs+' -> '+n.fs+'px)');
  assert.ok(n.line>o.line,'the heading line box grows at '+w+'px ('+o.id+' '+o.line+' -> '+n.line+'px)');
  assert.equal(n.clip,false,'the heading is not clipped at '+w+'px ('+o.id+')');
  assert.equal(n.out,false,'the heading stays inside its card at '+w+'px ('+o.id+')');
  assert.equal(n.other,16,'the heading that was already 16px is unchanged at '+w+'px ('+n.other+'px)');
 });
}
await p.evaluate(()=>document.documentElement.classList.remove('big-text'));
assert.deepEqual(errors,[]);
console.log('PASS card headings "Due now", offline session, Recommended and Saved rules follow Larger text (14/15 -> 16px) without clipping at 320 and 390');
});
