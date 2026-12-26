const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors,boot})=>{
await p.addInitScript(()=>{
 window.__ringWrites=[];
 const orig=CSSStyleDeclaration.prototype.setProperty;
 CSSStyleDeclaration.prototype.setProperty=function(k,v,...rest){
  if(k==='--p'&&window.__ringWrites) window.__ringWrites.push({v:String(v),state:document.readyState});
  return orig.call(this,k,v,...rest);};
});
await boot();
await p.waitForTimeout(300);
const first=await p.evaluate(()=>(window.__ringWrites||[])[0]||null);
assert.ok(first,'the scroll ring did write its progress variable');
assert.equal(first.state,'complete','the ring waits for the page to finish loading instead of forcing a layout while the main script is still running (wrote during "'+first.state+'")');
assert.equal(first.v,'0','a page at the top reads 0% ('+JSON.stringify(first)+')');
const scrolled=await p.evaluate(async()=>{window.scrollTo(0,2000);await new Promise(r=>setTimeout(r,250));
 return getComputedStyle(document.getElementById('toTop')).getPropertyValue('--p').trim();});
assert.ok(Number(scrolled)>0,'the ring still fills as the page scrolls ('+scrolled+')');
assert.deepEqual(errors,[]);
console.log('PASS the scroll ring waits for load before its first layout read and still fills while scrolling');
});
