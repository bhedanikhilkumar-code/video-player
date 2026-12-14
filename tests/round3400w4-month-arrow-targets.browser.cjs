const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
// Round 3400: the stats card's month arrows are single-glyph chips, so their text leaves them 39px
// wide - the only two chips still under the app's 44px line with "Bigger tap targets" on. Round 8387 gave them a 44px
// minimum width in the default mode too, so what this file checks now is that both modes hold the floor. The sweep printed 710 chips
// in total when this was written (70449fd); that is a count of that tree and it drifts, so run the sweep for today's.
// The mode is the one people turn on because small controls are hard to hit, so every chip holds
// 44px now, and both arrows still step the month.
const read=async(w,on)=>{
 await p.setViewportSize({width:w,height:844});await p.waitForTimeout(300);
 await p.reload({waitUntil:'load'});await p.waitForTimeout(1100);
 const applied=await p.evaluate(o=>{
  const t=document.getElementById('a11yTap');
  if(!t)return 'missing';
  if(t.checked!==o)t.click();
  return document.documentElement.classList.contains('big-tap');
 },on);
 await p.waitForTimeout(500);
 await p.evaluate(()=>{const c=document.getElementById('actCalCard');if(c&&!c.open){c.open=true;c.dispatchEvent(new Event('toggle'));}});
 await p.waitForTimeout(400);
 const arrows=await p.evaluate(()=>['acPrev','acNext'].map(id=>{
  const e=document.getElementById(id),r=e.getBoundingClientRect();
  return {id,w:+r.width.toFixed(1),h:+r.height.toFixed(1)};
 }));
 const chips=await p.evaluate(()=>[...document.querySelectorAll('.chip')].filter(e=>{
  const r=e.getBoundingClientRect();
  return r.width>0&&r.height>0&&getComputedStyle(e).display!=='none';
 }).map(e=>({id:e.id||(e.textContent||'').trim().slice(0,10),w:+e.getBoundingClientRect().width.toFixed(1),
  h:+e.getBoundingClientRect().height.toFixed(1)})));
 // Round 8417: the card's own box, not the document. documentElement.scrollWidth on this page is always wider than
 // the screen because #featNav is a horizontal scroller - the page itself does not pan (window.scrollTo(9999,0) leaves
 // scrollX at 0, body has overflow-x: clip), so the document number never described the arrows.
 const card=await p.evaluate(()=>{
  const c=document.getElementById('actCalCard');
  const r=c?c.getBoundingClientRect():null;
  return {w:r?Math.round(r.width):0,right:r?Math.round(r.right):0,vw:window.innerWidth};
 });
 return {applied,arrows,chips,card};
};
for(const w of [390,320]){
 const off=await read(w,false);
 assert.equal(off.applied,false,'the bigger-targets mode starts off at '+w+'px');
 // Round 8387 raised the arrows to 44x44 in the default mode as well, so this no longer expects them to start narrow -
 // it expects the floor to hold with the mode off too, and the mode to keep holding it.
 const narrowOff=off.arrows.filter(a=>a.w<44||a.h<44);
 assert.deepEqual(narrowOff,[],'both month arrows are at least 44px with the mode off at '+w+'px ('+JSON.stringify(off.arrows)+')');

 const on=await read(w,true);
 assert.equal(on.applied,true,'the bigger-targets mode switches on at '+w+'px');
 const narrow=on.arrows.filter(a=>a.w<44||a.h<44);
 assert.deepEqual(narrow,[],'both month arrows reach 44px with bigger targets on at '+w+'px ('+JSON.stringify(on.arrows)+')');
 const small=on.chips.filter(c=>c.w<44||c.h<44);
 assert.deepEqual(small,[],'no chip is left under 44px in the mode at '+w+'px ('+JSON.stringify(small.slice(0,4))+')');
 assert.ok(on.card.w<=on.card.vw,'the stats card fits the screen with wider arrows at '+w+'px ('+on.card.w+' of '+on.card.vw+')');
 assert.ok(on.card.right<=on.card.vw,'the stats card ends inside the screen at '+w+'px ('+on.card.right+')');
}
const moved=await p.evaluate(async()=>{
 const title=document.getElementById('acTitle');
 const before=(title.textContent||'').trim();
 document.getElementById('acPrev').click();
 await new Promise(r=>setTimeout(r,300));
 return {before,after:(title.textContent||'').trim()};
});
assert.notEqual(moved.after,moved.before,'the wider Previous arrow still steps the month back ('+JSON.stringify(moved)+')');
assert.deepEqual(errors,[]);
console.log('PASS month arrows and every chip reach 44px with bigger tap targets on at 320 and 390');
});
