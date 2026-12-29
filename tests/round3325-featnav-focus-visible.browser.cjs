const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
await p.setViewportSize({width:390,height:844});
await p.waitForTimeout(400);
const seen=[];const off=[];
for(let i=0;i<26;i++){
 await p.keyboard.press('Tab');
 const r=await p.evaluate(()=>{
  const e=document.activeElement;if(!e||e===document.body)return null;
  if(!e.closest||!e.closest('#featNav'))return null;
  const rc=e.getBoundingClientRect();
  return {txt:(e.textContent||'').trim().slice(0,14),left:Math.round(rc.left),right:Math.round(rc.right),
   hidden:rc.left<0||rc.right>innerWidth};
 });
 if(!r)continue;
 if(seen.includes(r.txt))continue;
 seen.push(r.txt);
 if(r.hidden)off.push(r);
}
assert.ok(seen.length>=4,'the section chips take keyboard focus ('+seen.length+')');
assert.equal(off.length,0,'every chip that receives focus is scrolled into view inside the strip, not left off-screen ('+off.length+' were hidden: '+JSON.stringify(off.slice(0,4))+')');
assert.deepEqual(errors,[]);
console.log('PASS all '+seen.length+' focused section chips stay inside the 390px viewport');
});
