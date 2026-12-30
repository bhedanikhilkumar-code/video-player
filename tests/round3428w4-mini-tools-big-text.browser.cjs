const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,open,errors})=>{
// Round 3428: the mini player's controls are pinned at 13px, so with "Larger text" on the bar you use
// while scrolling the page kept the smallest labels in the app - 20 of them. The bar wraps its controls,
// so they grow onto another row instead of crowding.
const measure=()=>p.evaluate(()=>{
 const dock=document.getElementById('playerDock');
 if(!dock)return null;
 const chips=[...dock.querySelectorAll('#miniTools .chip')].filter(c=>{const b=c.getBoundingClientRect();return b.width>1&&b.height>1;});
 const sizes=chips.map(c=>parseFloat(getComputedStyle(c).fontSize));
 const db=dock.getBoundingClientRect();
 return {on:document.documentElement.classList.contains('big-text'),n:chips.length,
  min:sizes.length?Math.min(...sizes):0,overflow:dock.scrollWidth-dock.clientWidth,
  spill:chips.filter(c=>{const b=c.getBoundingClientRect();return b.right>db.right+1||b.left<db.left-1;}).length};});
for(const w of [390,320]){
 await p.setViewportSize({width:w,height:844});
 await p.reload({waitUntil:'load'});await p.waitForTimeout(1500);
 await p.evaluate(()=>{const d=document.getElementById('playerDock');if(d){d.classList.add('is-mini');d.hidden=false;}});
 await p.waitForTimeout(500);
 const off=await measure();
 assert.ok(off&&off.n>=10,'the mini player controls are in the page at '+w+' ('+(off&&off.n)+')');
 assert.equal(off.min,13,'with Larger text off they keep their own 13px at '+w+' ('+off.min+'px)');
 const big=await p.$('#a11yBig');
 assert.ok(big,'the Larger text toggle is in the page');
 await big.evaluate(e=>{if(!e.checked)e.click();});
 await p.waitForTimeout(800);
 const on=await measure();
 assert.equal(on.on,true,'Larger text is on at '+w);
 assert.ok(on.min>=16,'every mini player control follows the setting at '+w+' ('+on.min+'px)');
 assert.ok(on.overflow<=1,'the bar does not scroll sideways at the bigger size at '+w+' ('+on.overflow+'px)');
 assert.equal(on.spill,0,'no control spills out of the bar at '+w+' ('+on.spill+')');
 await big.evaluate(e=>{if(e.checked)e.click();});
 await p.waitForTimeout(400);
}
assert.deepEqual(errors,[]);
console.log('PASS The mini player controls follow Larger text to 16px at 390 and 320, keep 13px with it off, and the bar still fits');
});
