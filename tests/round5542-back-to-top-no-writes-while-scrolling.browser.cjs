const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
await p.waitForTimeout(600);
const btn=await p.$('#toTop');assert.ok(btn,'the Back to top button exists');
await p.evaluate(()=>window.scrollTo(0,0));await p.waitForTimeout(200);
// Scrolling inside the same state must not rewrite the button's attributes at all.
const scrolls=await p.evaluate(async()=>{
 const b=document.getElementById('toTop');
 const seen=[];const mo=new MutationObserver(ms=>{for(const m of ms)if(m.attributeName!=='style')seen.push(m.attributeName);});
 mo.observe(b,{attributes:true});
 for(let i=0;i<25;i++){window.scrollBy(0,10);await new Promise(r=>requestAnimationFrame(r));}
 await new Promise(r=>setTimeout(r,120));
 mo.disconnect();
 return {writes:seen.length,attrs:seen.slice(0,6),y:Math.round(window.scrollY)};
});
assert.ok(scrolls.y<900,'the 25 small scrolls stayed above the 900px line ('+scrolls.y+')');
assert.equal(scrolls.writes,0,'scrolling inside one state must not rewrite inert/tabindex/aria-hidden on every event (writes: '+scrolls.writes+' '+JSON.stringify(scrolls.attrs)+')');
// The button still appears past the line and goes inert again at the top.
const down=await p.evaluate(async()=>{window.scrollTo(0,1400);await new Promise(r=>setTimeout(r,200));
 const b=document.getElementById('toTop');return {show:b.classList.contains('show'),tab:b.tabIndex,aria:b.getAttribute('aria-hidden'),inert:b.inert};});
assert.deepEqual(down,{show:true,tab:0,aria:'false',inert:false},'past the line the button is visible, focusable and announced ('+JSON.stringify(down)+')');
const up=await p.evaluate(async()=>{window.scrollTo(0,0);await new Promise(r=>setTimeout(r,200));
 const b=document.getElementById('toTop');return {show:b.classList.contains('show'),tab:b.tabIndex,aria:b.getAttribute('aria-hidden'),inert:b.inert};});
assert.deepEqual(up,{show:false,tab:-1,aria:'true',inert:true},'back at the top it is hidden, inert and skipped by the keyboard ('+JSON.stringify(up)+')');
assert.deepEqual(errors,[]);
console.log('PASS the Back to top button is not rewritten while scrolling and still appears and hides correctly');
});
