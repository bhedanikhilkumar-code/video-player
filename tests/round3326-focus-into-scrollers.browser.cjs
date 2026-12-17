const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
await p.setViewportSize({width:390,height:844});
await p.waitForTimeout(400);
const bad=[];const seen=[];
for(let i=0;i<30;i++){
 await p.keyboard.press('Tab');
 const r=await p.evaluate(()=>{
  const e=document.activeElement;if(!e||e===document.body)return null;
  const rc=e.getBoundingClientRect();
  let n=e.parentElement;
  while(n&&n!==document.body){
   const cs=getComputedStyle(n);
   const sx=(cs.overflowX==='auto'||cs.overflowX==='scroll')&&n.scrollWidth>n.clientWidth+4;
   if(sx){
    const nb=n.getBoundingClientRect();
    if(rc.left<nb.left-1||rc.right>nb.right+1){
     return {focus:(e.textContent||'').trim().slice(0,16)||e.id,box:(n.id||n.className.toString().split(/\s+/)[0])};
    }
    return {focus:(e.textContent||'').trim().slice(0,16)||e.id,box:(n.id||n.className.toString().split(/\s+/)[0]),ok:true};
   }
   n=n.parentElement;
  }
  return null;
 });
 if(r&&!seen.includes(r.focus+r.box)){seen.push(r.focus+r.box);if(!r.ok)bad.push(r);}
}
assert.ok(seen.length>=8,'controls inside the sideways rows take keyboard focus ('+seen.length+')');
assert.equal(bad.length,0,'no control that takes focus is left hidden inside a sideways scroller ('+bad.length+' were: '+JSON.stringify(bad.slice(0,4))+')');
assert.deepEqual(errors,[]);
console.log('PASS all '+seen.length+' focused controls inside sideways rows are scrolled into view');
});
