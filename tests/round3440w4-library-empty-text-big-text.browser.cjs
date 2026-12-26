const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
// Round 3440: the library's empty-state sentences stayed at 13px with Larger text on. Each one is the only
// thing that says why a shelf is empty and what to do about it, so they have to follow the setting.
const read=()=>p.evaluate(()=>Array.from(document.querySelectorAll('.lib-empty'))
 .filter(el=>{const r=el.getBoundingClientRect();const cs=getComputedStyle(el);
   return r.width>0&&r.height>0&&cs.display!=='none'&&cs.visibility!=='hidden';})
 .map(el=>{const cs=getComputedStyle(el);const r=el.getBoundingClientRect();
   const list=el.closest('ul,ol,section')||el.parentElement;const lr=list.getBoundingClientRect();
   return {px:parseFloat(cs.fontSize),txt:(el.textContent||'').trim().replace(/\s+/g,' ').slice(0,44),
     inside:r.left>=lr.left-1&&r.right<=lr.right+1, overflowX:el.scrollWidth>el.clientWidth+1};}));
await p.setViewportSize({width:390,height:844});
await p.waitForTimeout(600);
const base=await read();
assert.ok(base.length>=4,'the library empty states are on screen ('+base.length+')');
for(const b of base) assert.ok(b.px<=14,'before the setting they are small ('+b.px+'px "'+b.txt.slice(0,24)+'")');
await p.evaluate(()=>{const e=document.querySelector('#a11yBig');if(e&&!e.checked)e.click();});
await p.waitForTimeout(900);
const big=await read();
assert.equal(big.length,base.length,'the same empty states are still the visible ones');
for(const b of big) assert.ok(b.px>=17,'with Larger text on each empty-state line grows: '+b.px+'px "'+b.txt+'"');
await p.setViewportSize({width:320,height:568});
await p.waitForTimeout(700);
const narrow=await read();
for(const b of narrow){
 assert.equal(b.overflowX,false,'no empty-state line overflows at 320px ("'+b.txt+'")');
 assert.equal(b.inside,true,'and each stays inside its shelf at 320px ("'+b.txt+'")');
}
assert.deepEqual(errors,[]);
console.log('PASS The library empty-state lines follow Larger text ('+big[0].px+'px, '+big.length+' of them) and fit at 320px');
});
