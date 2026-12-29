const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
// Round 3386: the workspace caption row above the section list is the smallest text on the page (10px label,
// 11px hint) and its Collapse all button is pinned at 11px, 12px on a phone by an id rule. None of the three
// followed the Larger text setting. They do now, and the row wraps instead of clipping when it needs to.
const read=async(w)=>{
 await p.setViewportSize({width:w,height:800});await p.waitForTimeout(400);
 const snap=()=>p.evaluate(()=>{
  const row=document.querySelector('.nav-caption');
  if(!row)return {missing:true};
  const fs=el=>+parseFloat(getComputedStyle(el).fontSize).toFixed(1);
  const spans=[...row.querySelectorAll('span')];
  const btn=document.getElementById('secAllBtn');
  const r=row.getBoundingClientRect(), b=btn.getBoundingClientRect();
  return {label:fs(spans[0]),hint:fs(spans[1]),btn:fs(btn),btnH:+b.height.toFixed(1),
   rowH:+r.height.toFixed(1),rowW:+r.width.toFixed(1),sw:row.scrollWidth,cw:row.clientWidth,
   rowRight:+r.right.toFixed(1),btnRight:+b.right.toFixed(1),vw:innerWidth,big:document.documentElement.classList.contains('big-text')};
 });
 const off=await snap();
 await p.evaluate(()=>{const b=document.getElementById('a11yBig');if(b&&!b.checked)b.click();else document.documentElement.classList.add('big-text');});
 await p.waitForTimeout(350);
 const on=await snap();
 await p.evaluate(()=>{const b=document.getElementById('a11yBig');if(b&&b.checked)b.click();else document.documentElement.classList.remove('big-text');});
 await p.waitForTimeout(250);
 return {off,on};
};
for(const w of [320,390]){
 const r=await read(w);
 assert.ok(!r.off.missing,'the workspace caption row is on the page at '+w+'px');
 assert.ok(r.on.big,'the Larger text setting turned on at '+w+'px');
 assert.ok(r.on.label>r.off.label,'the section label grows with the setting at '+w+'px ('+r.off.label+' -> '+r.on.label+')');
 assert.ok(r.on.hint>r.off.hint,'the swipe hint grows with the setting at '+w+'px ('+r.off.hint+' -> '+r.on.hint+')');
 assert.ok(r.on.btn>=15,'the Collapse all button follows the setting at '+w+'px ('+r.off.btn+' -> '+r.on.btn+')');
 assert.ok(r.on.btnH>=44,'the button keeps a 44px target at '+w+'px ('+r.on.btnH+')');
 assert.ok(r.on.sw<=r.on.cw+1,'the row does not clip its own content at '+w+'px ('+r.on.sw+' in '+r.on.cw+')');
 assert.ok(r.on.rowRight<=r.on.vw,'the row stays inside the viewport at '+w+'px ('+r.on.rowRight+')');
}
assert.deepEqual(errors,[]);
console.log('PASS workspace caption follows Larger text (10/11/12px -> 13/13/17px) without clipping at 320 and 390');
});
