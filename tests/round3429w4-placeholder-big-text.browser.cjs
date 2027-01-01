const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,open,errors})=>{
// Round 3429: the video placeholder line - "Enter a link above to play a video here" - is the one message
// that says what to do before a video loads, and it stayed at 15px with "Larger text" on while the page
// around it grew to 18px. It follows the mode now and still fits its box on the narrowest screen.
const measure=()=>p.evaluate(()=>{
 const t=document.getElementById('phText');
 const box=t&&t.closest('.placeholder');
 if(!t||!box)return null;
 const tb=t.getBoundingClientRect(),bb=box.getBoundingClientRect();
 return {on:document.documentElement.classList.contains('big-text'),fs:parseFloat(getComputedStyle(t).fontSize),
  body:parseFloat(getComputedStyle(document.querySelector('.wrap')).fontSize),
  inside:tb.left>=bb.left-1&&tb.right<=bb.right+1&&tb.bottom<=bb.bottom+1,
  clipped:t.scrollWidth>t.clientWidth+1,lines:Math.round(tb.height/parseFloat(getComputedStyle(t).lineHeight||'21'))};});
for(const w of [390,320]){
 await p.setViewportSize({width:w,height:844});
 await p.reload({waitUntil:'load'});await p.waitForTimeout(1500);
 const off=await measure();
 assert.ok(off,'the placeholder line is in the page at '+w);
 assert.ok(off.fs<18,'with Larger text off it keeps its own smaller size at '+w+' ('+off.fs+'px)');
 const big=await p.$('#a11yBig');
 assert.ok(big,'the Larger text toggle is in the page');
 await big.evaluate(e=>{if(!e.checked)e.click();});
 await p.waitForTimeout(700);
 const on=await measure();
 assert.equal(on.on,true,'Larger text is on at '+w);
 assert.ok(on.body>=18,'the page really grows in this mode at '+w+' ('+on.body+'px)');
 assert.ok(on.fs>=18,'the placeholder follows the setting at '+w+' ('+on.fs+'px)');
 assert.ok(on.inside,'the bigger line still sits inside the video box at '+w);
 assert.equal(on.clipped,false,'the line is not clipped at '+w);
 await big.evaluate(e=>{if(e.checked)e.click();});
 await p.waitForTimeout(400);
}
assert.deepEqual(errors,[]);
console.log('PASS The video placeholder line follows Larger text to 18px at 390 and 320, keeps 15px with it off, and still fits its box');
});
