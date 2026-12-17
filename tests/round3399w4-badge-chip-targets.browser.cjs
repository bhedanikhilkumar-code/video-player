const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
// Round 3399: every achievement badge is a button - tapping one opens a toast that says how to earn
// it - but they stayed 36px tall with "Bigger tap targets" on, below the app's own 44px line, while
// the chips around them grew. The badges now follow the mode, and tapping still explains them.
//
// Round 8416 restates the first half of that: a badge is a tap target, so 44px is its floor whether or
// not the mode is on. Round 8387 had already raised the badge's content until it measured 44 in both
// modes, which left the two-state rule describing something the page no longer did - the mode changed
// the CSS minimum and the eye saw no change. The floor is now the same in both states, and this test
// asks for the floor rather than for the two states.
//
// Round 8416 restates the first half of that: a badge is a tap target, so 44px is its floor whether or
// not the mode is on. Round 8387 had already raised the badge's content until it measured 44 in both
// modes, which left the two-state rule describing something the page no longer did - the mode changed
// the CSS minimum and the eye saw no change. The floor is now the same in both states, and this test
// asks for the floor rather than for the two states.
//
// Round 8416 restates the first half of that: a badge is a tap target, so 44px is its floor whether or
// not the mode is on. Round 8387 had already raised the badge's content until it measured 44 in both
// modes, which left the two-state rule describing something the page no longer did - the mode changed
// the CSS minimum and the eye saw no change. The floor is now the same in both states, and this test
// asks for the floor rather than for the two states.
const read=async(w,on)=>{
 await p.setViewportSize({width:w,height:844});await p.waitForTimeout(300);
 await p.reload({waitUntil:'load'});await p.waitForTimeout(1100);
 const applied=await p.evaluate(o=>{
  const t=document.getElementById('a11yTap');
  if(!t)return 'missing';
  if(t.checked!==o)t.click();
  return document.documentElement.classList.contains('big-tap');
 },on);
 await p.waitForTimeout(600);
 const rows=await p.evaluate(()=>[...document.querySelectorAll('.badge-chip')].filter(e=>{
  const r=e.getBoundingClientRect();
  return r.width>0&&r.height>0&&getComputedStyle(e).display!=='none';
 }).map(e=>({id:(e.textContent||'').trim().slice(0,12),h:+e.getBoundingClientRect().height.toFixed(0),
  w:+e.getBoundingClientRect().width.toFixed(0)})));
 // Round 8416: the badge row's own box, not the whole document - the page carries a wide horizontal strip elsewhere
 // (the feature strip is a scroller), so documentElement.scrollWidth says nothing about whether the badges fit.
 const row=await p.evaluate(()=>{
  const b=document.querySelector('.badge-chip');
  const row=b?b.parentElement:null;
  return {rowW:row?Math.round(row.getBoundingClientRect().width):0,rowRight:row?Math.round(row.getBoundingClientRect().right):0,vw:window.innerWidth};
 });
 return {applied,rows,row};
};
for(const w of [390,320]){
 const off=await read(w,false);
 assert.equal(off.applied,false,'the bigger-targets mode starts off at '+w+'px');
 assert.ok(off.rows.length>=10,'the achievement badges are on screen at '+w+'px ('+off.rows.length+')');
 const smallOff=off.rows.filter(r=>r.h<44);
 assert.deepEqual(smallOff,[],'every badge reaches the 44px floor with bigger targets off at '+w+'px ('+JSON.stringify(smallOff.slice(0,4))+')');

 const on=await read(w,true);
 assert.equal(on.applied,true,'the bigger-targets mode switches on at '+w+'px');
 const small=on.rows.filter(r=>r.h<44);
 assert.deepEqual(small,[],'every badge reaches 44px with bigger targets on at '+w+'px ('+JSON.stringify(small.slice(0,4))+')');
 assert.ok(on.row.rowW<=on.row.vw,'the badge row fits the screen with taller badges at '+w+'px ('+on.row.rowW+' of '+on.row.vw+')');
 assert.ok(on.row.rowRight<=on.row.vw,'the badge row ends inside the screen at '+w+'px ('+on.row.rowRight+')');
}
const toast=await p.evaluate(async()=>{
 const b=document.querySelector('.badge-chip');
 if(!b)return 'no-badge';
 b.click();
 await new Promise(r=>setTimeout(r,400));
 const live=[...document.querySelectorAll('[role="status"],[aria-live]')].map(e=>e.textContent.trim()).filter(Boolean);
 return live.join(' | ').slice(0,80);
});
assert.ok(toast&&toast!=='no-badge','tapping a badge still opens its explanation ('+toast+')');
assert.deepEqual(errors,[]);
console.log('PASS achievement badges reach 44px in both modes at 320 and 390, and still explain themselves');
});
