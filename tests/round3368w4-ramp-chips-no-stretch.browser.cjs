const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
// Round 3368: the speed-ramp card's two chip rows are segmented controls, but their chips grow to fill
// the row, so the option that lands alone on the second row stretches to the whole width - "10 min"
// and "2x" at 234px beside siblings of 63-77px - and reads as a primary action. Same shape as the
// backup row fixed in round 3367.
const probe=async(w,h)=>{
 await p.setViewportSize({width:w,height:h});await p.waitForTimeout(450);
 return p.evaluate(()=>{
  const out={};
  for(const id of ['rpMin','rpMax']){
   const g=document.getElementById(id);
   if(!g){out[id]=null;continue;}
   g.scrollIntoView({block:'center'});
   const cw=g.clientWidth;
   const kids=[...g.children].map(k=>{const b=k.getBoundingClientRect();return {t:k.textContent.trim(),w:Math.round(b.width),top:Math.round(b.top)};});
   out[id]={cw,kids,rows:new Set(kids.map(k=>k.top)).size,full:kids.filter(k=>k.w>=cw-1).map(k=>k.t)};
  }
  return out;
 });
};
const seen=[];
for(const [w,h] of [[320,568],[390,844]]){
 const r=await probe(w,h);
 for(const id of ['rpMin','rpMax']){
  const g=r[id];
  assert.ok(g,'the '+id+' chip row is on the page at '+w+'x'+h);
  assert.equal(g.kids.length,4,id+' keeps its four options at '+w+'x'+h);
  seen.push(w+' '+id+': '+g.kids.map(k=>k.w).join('/'));
  assert.equal(g.full.length,0,id+' has no option stretched across the row at '+w+'x'+h+' ('+g.full.join(', ')+' of '+g.cw+'px)');
 }
}
assert.deepEqual(errors,[]);
console.log('PASS the speed-ramp options keep their own width ('+seen.join('; ')+')');
});
