const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
const state=()=>p.evaluate(()=>{const n=document.getElementById('featNav');const cs=getComputedStyle(n);
 return {cls:[...n.classList].filter(c=>c.startsWith('fn-more')).sort().join(' '),mask:(cs.maskImage&&cs.maskImage!=='none')?cs.maskImage:(cs.webkitMaskImage||'none'),
  max:Math.round(n.scrollWidth-n.clientWidth),left:Math.round(n.scrollLeft)};});
const start=await state();
assert.ok(start.max>10,'the section strip overflows at the default width, so a chip really is cut off at the edge ('+start.max+'px)');
assert.equal(start.cls,'fn-more-r','the fade sits on the right edge where the hidden chips are ('+JSON.stringify(start.cls)+')');
await p.setViewportSize({width:390,height:844});await p.waitForTimeout(400);
const narrow=await state();
assert.ok(narrow.max>10,'the section strip really does overflow on a phone ('+narrow.max+'px)');
assert.equal(narrow.cls,'fn-more-r','a phone sees a fade on the right edge only, where the hidden chips are ('+JSON.stringify(narrow.cls)+')');
assert.match(narrow.mask,/linear-gradient/,'the right-edge fade is painted, not just a class ('+narrow.mask.slice(0,60)+')');
await p.evaluate(()=>{const n=document.getElementById('featNav');n.scrollLeft=n.scrollWidth;n.dispatchEvent(new Event('scroll'));});
await p.waitForTimeout(300);
const end=await state();
assert.equal(end.cls,'fn-more-l','scrolled to the last chip the fade moves to the left edge ('+JSON.stringify(end.cls)+', scrollLeft '+end.left+' of '+end.max+')');
await p.evaluate(()=>{const n=document.getElementById('featNav');n.scrollLeft=Math.round((n.scrollWidth-n.clientWidth)/2);n.dispatchEvent(new Event('scroll'));});
await p.waitForTimeout(300);
const mid=await state();
assert.equal(mid.cls,'fn-more-lr','halfway along both edges fade because chips are hidden on both sides ('+JSON.stringify(mid.cls)+')');
await p.setViewportSize({width:1920,height:900});await p.waitForTimeout(500);
await p.evaluate(()=>{const n=document.getElementById('featNav');n.scrollLeft=0;n.dispatchEvent(new Event('scroll'));});
await p.waitForTimeout(300);
const back=await state();
if(back.max<=2) assert.equal(back.cls,'','when every chip finally fits, both fades clear ('+JSON.stringify(back.cls)+')');
else assert.equal(back.cls,'fn-more-r','a strip that still overflows keeps only the right fade after scrolling back to the start ('+JSON.stringify(back.cls)+', overflow '+back.max+'px)');
assert.deepEqual(errors,[]);
console.log('PASS the section strip fades only the edge that hides more chips');
});
