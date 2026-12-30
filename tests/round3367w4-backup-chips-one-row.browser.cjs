const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
// Round 3367: the three automatic-backup options are a segmented control, but the chips grow to fill
// their row, so on a phone they wrapped 2 + 1 and the wrapped one - "Every month" - stretched to the
// full card width and read as a primary action next to two ordinary chips (104px, 156px, 268px).
const probe=async(w,h)=>{
 await p.setViewportSize({width:w,height:h});await p.waitForTimeout(450);
 return p.evaluate(()=>{
  const chips=document.getElementById('autoBkChips296');
  if(!chips)return null;
  chips.scrollIntoView({block:'center'});
  const cw=chips.clientWidth;
  const kids=[...chips.children].map(k=>{const b=k.getBoundingClientRect();return {t:k.textContent.trim(),w:Math.round(b.width),top:Math.round(b.top)};});
  return {cw,kids,rows:new Set(kids.map(k=>k.top)).size,fullWidth:kids.filter(k=>k.w>=cw-1).map(k=>k.t)};
 });
};
const seen=[];
for(const [w,h] of [[320,568],[390,844]]){
 const r=await probe(w,h);
 assert.ok(r,'the backup row is on the page at '+w+'x'+h);
 assert.equal(r.kids.length,3,'three backup options at '+w+'x'+h);
 seen.push(w+'px: '+r.rows+' row, '+r.kids.map(k=>k.w).join('/'));
 assert.equal(r.fullWidth.length,0,'no backup option stretches to the whole row at '+w+'x'+h+' ('+r.fullWidth.join(', ')+' of '+r.cw+'px)');
 assert.equal(r.rows,1,'the three backup options share one row at '+w+'x'+h+' ('+r.kids.map(k=>k.t+' '+k.w+'px').join(', ')+')');
}
assert.deepEqual(errors,[]);
console.log('PASS the backup options read as one segmented control ('+seen.join('; ')+')');
});
