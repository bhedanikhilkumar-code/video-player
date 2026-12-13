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
 const docOver=await p.evaluate(()=>document.documentElement.scrollWidth-window.innerWidth);
 return {applied,arrows,chips,docOver};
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
 assert.equal(on.docOver,0,'the stats card stays screen-wide with wider arrows at '+w+'px');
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
