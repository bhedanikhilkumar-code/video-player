const fx=require('./vp-fixtures.cjs');
const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
// Round 3450: the local player's "this file could not be played" line is a status region, but the message
// was written while the line was still hidden, so the text landed outside the accessibility tree and was
// not announced. The line has to be shown first and filled second.
await p.setViewportSize({width:390,height:844});
await p.waitForTimeout(800);
await p.evaluate(()=>{
 const el=document.getElementById('lpFileErr');
 window.__errOrder=[];
 new MutationObserver(recs=>{
  for (const r of recs) {
   if (r.type==='attributes') window.__errOrder.push('shown:'+(!el.hidden));
   else window.__errOrder.push('text:'+(el.textContent||'').trim().slice(0,12));
  }
 }).observe(el,{childList:true,characterData:true,subtree:true,attributes:true,attributeFilter:['hidden']});
});
await p.setInputFiles('#lpFile',fx.broken('broken.mp4'));
await p.waitForTimeout(2200);
const d=await p.evaluate(()=>{const el=document.getElementById('lpFileErr');
 return {order:window.__errOrder,hidden:el.hidden,text:(el.textContent||'').trim().slice(0,40),
  role:el.getAttribute('role'),visible:getComputedStyle(el).display!=='none'};});
assert.equal(d.hidden,false,'the broken file shows the error line');
assert.ok(d.text.length>10,'and the line says why ('+d.text+')');
assert.equal(d.role,'status','it is a status region so it is announced');
const firstText=d.order.findIndex(x=>x.startsWith('text:'));
const firstShow=d.order.findIndex(x=>x==='shown:true');
assert.ok(firstText>=0,'the message was written ('+JSON.stringify(d.order)+')');
assert.ok(firstShow>=0,'and the line was shown ('+JSON.stringify(d.order)+')');
assert.ok(firstShow<firstText,'the line is shown before its message is written, so the region is live when the text lands ('+JSON.stringify(d.order)+')');
assert.equal(errors.length,0,'no console errors: '+errors.join(' | '));
console.log('PASS the error line is live before its message lands: '+JSON.stringify(d.order));
process.exit(0);});
