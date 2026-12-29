const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
// Round 3377: the achievement badges are pills whose height came from their content, so an emoji that
// falls back to another font made two of them 28px tall next to the 36px ones - a ragged row, and the
// two short pills are the smallest targets in the card. They now share one height.
const probe=async(w,h)=>{
 await p.setViewportSize({width:w,height:h});await p.waitForTimeout(500);
 await p.evaluate(()=>{const b=document.getElementById('badges');if(b&&b.scrollIntoView)b.scrollIntoView({block:'center'});});
 await p.waitForTimeout(600);
 return p.evaluate(()=>{
  const els=[...document.querySelectorAll('.badge-chip')].filter(e=>e.offsetParent!==null);
  const hs=els.map(e=>Math.round(e.getBoundingClientRect().height));
  const short=els.filter(e=>Math.round(e.getBoundingClientRect().height)<32).map(e=>(e.textContent||'').trim().slice(0,14)+' '+Math.round(e.getBoundingClientRect().height));
  return {n:els.length,min:Math.min(...hs),max:Math.max(...hs),short};
 });
};
const seen=[];
for(const [w,h] of [[320,568],[390,844]]){
 const g=await probe(w,h);
 seen.push(w+'px: '+g.n+' badges, heights '+g.min+'-'+g.max+'px');
 assert.ok(g.n>3,'the badge row is on screen at '+w+' ('+g.n+' badges)');
 assert.equal(g.max-g.min<=1,true,'every badge pill is the same height at '+w+' (heights '+g.min+'-'+g.max+': '+g.short.join(', ')+')');
 assert.ok(g.min>=32,'no badge pill is shorter than 32px at '+w+' (min '+g.min+')');
}
assert.deepEqual(errors,[]);
console.log('PASS the achievement badges share one pill height ('+seen.join('; ')+')');
});
