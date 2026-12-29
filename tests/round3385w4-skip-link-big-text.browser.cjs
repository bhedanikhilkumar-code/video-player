const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
// Round 3385: the skip link is the first thing a keyboard or screen-reader user meets, and it sat at a fixed
// 14px, so the Larger text setting never reached it. It now follows the setting like the other controls, and
// it still lands fully on screen when focused.
const read=async(w)=>{
 await p.setViewportSize({width:w,height:800});await p.waitForTimeout(400);
 const snap=()=>p.evaluate(()=>{
  const a=document.getElementById('skipLink');
  if(!a)return {missing:true};
  a.focus();
  const cs=getComputedStyle(a);
  const r=a.getBoundingClientRect();
  return {fs:+parseFloat(cs.fontSize).toFixed(1),h:+r.height.toFixed(1),w:+r.width.toFixed(1),
   top:+r.top.toFixed(1),left:+r.left.toFixed(1),right:+r.right.toFixed(1),vw:innerWidth,vh:innerHeight,
   outline:cs.outlineStyle+' '+cs.outlineWidth,big:document.documentElement.classList.contains('big-text'),
   focused:document.activeElement===a};
 });
 const off=await snap();
 await p.evaluate(()=>{const b=document.getElementById('a11yBig');if(b&&!b.checked)b.click();else document.documentElement.classList.add('big-text');});
 await p.waitForTimeout(350);
 const on=await snap();
 await p.evaluate(()=>{const b=document.getElementById('a11yBig');if(b&&b.checked)b.click();else document.documentElement.classList.remove('big-text');});
 await p.evaluate(()=>document.activeElement&&document.activeElement.blur());
 await p.waitForTimeout(250);
 return {off,on};
};
for(const w of [320,390,768]){
 const r=await read(w);
 assert.ok(!r.off.missing,'the skip link is on the page at '+w+'px');
 assert.ok(r.off.focused&&r.on.focused,'the skip link takes focus at '+w+'px');
 assert.ok(Math.abs(r.off.fs-14)<0.6,'with the setting off the link keeps its 14px at '+w+'px ('+r.off.fs+')');
 assert.ok(r.on.big,'the Larger text setting turned on at '+w+'px');
 assert.ok(r.on.fs>=16,'the skip link grows with the setting at '+w+'px ('+r.off.fs+' -> '+r.on.fs+')');
 assert.ok(r.on.top>=0&&r.on.right<=r.on.vw&&r.on.left>=0,'the focused link lands fully on screen at '+w+'px ('+JSON.stringify([r.on.left,r.on.top,r.on.right])+')');
 assert.ok(r.on.h>=44,'the focused link is a comfortable target at '+w+'px ('+r.on.h+'px)');
 assert.ok(r.on.outline.startsWith('solid'),'the link still shows its focus ring at '+w+'px ('+r.on.outline+')');
}
assert.deepEqual(errors,[]);
console.log('PASS skip link follows Larger text (14px -> 17px) and stays fully on screen when focused at 320, 390 and 768');
});
