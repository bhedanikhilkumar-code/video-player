const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
// The header action chips scroll sideways on a phone. The row used to end on a chip cut in half with
// nothing saying more was there, so the last chips looked broken instead of reachable.
const state=()=>p.evaluate(()=>{
 const row=document.querySelector('.head-actions');
 const s=getComputedStyle(row);
 return {scrollW:row.scrollWidth,clientW:row.clientWidth,max:row.scrollWidth-row.clientWidth,
  scrollLeft:Math.round(row.scrollLeft),cls:row.className,
  mask:(s.maskImage&&s.maskImage!=='none')?s.maskImage:(s.webkitMaskImage&&s.webkitMaskImage!=='none'?s.webkitMaskImage:'none')};
});
await p.setViewportSize({width:390,height:844});await p.waitForTimeout(600);
let s=await state();
assert.ok(s.max>8,'the header chips overflow sideways on a phone ('+s.scrollW+' of '+s.clientW+'px)');
assert.match(s.cls,/hm-more-r/,'the row shows a soft edge on the side that has more chips');
assert.notEqual(s.mask,'none','the soft edge is actually painted on a phone');
// At the far end the soft edge moves to the other side.
await p.evaluate(()=>{const row=document.querySelector('.head-actions');row.scrollLeft=row.scrollWidth;});
await p.waitForTimeout(350);
s=await state();
assert.match(s.cls,/hm-more-l/,'scrolled to the end, the soft edge moves to the left side');
assert.doesNotMatch(s.cls,/hm-more-r/,'and the right edge is solid again at the end of the row');
// A narrow phone is the worst case.
await p.setViewportSize({width:320,height:568});await p.waitForTimeout(600);
s=await state();
assert.ok(s.max>8,'the header chips still overflow at 320px ('+s.scrollW+' of '+s.clientW+'px)');
assert.match(s.cls,/hm-more-[rl]/,'the row still marks the side with more chips at 320px');
// A window wide enough for every chip gets no soft edge at all.
await p.setViewportSize({width:1280,height:900});await p.waitForTimeout(600);
s=await state();
assert.ok(s.max<=2,'the header chips fit on a wide window ('+s.scrollW+' of '+s.clientW+'px)');
assert.doesNotMatch(s.cls,/hm-more/,'no soft edge when every chip fits');
assert.equal(s.mask,'none','and nothing is painted over the row');
assert.deepEqual(errors,[]);
console.log('PASS the header chip row shows a soft edge on the side with more chips (phone mask '+(await (async()=>{await p.setViewportSize({width:390,height:844});await p.waitForTimeout(500);return (await state()).mask;})()).slice(0,40)+')');
});
