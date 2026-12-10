const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
// Round 3397: "Bigger tap targets" only reached controls carrying the chip class, so every plain
// select and text field in the study, subtitle and clip cards stayed at 40px with the option on -
// the one mode a person turns on because small controls are hard to hit. Those fields grow with it
// now, and the mode still leaves checkboxes and colour pickers alone.
const SEL='select,textarea,input:not([type="checkbox"]):not([type="radio"]):not([type="color"]):not([type="file"]):not([type="hidden"])';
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
 const rows=await p.evaluate((SEL)=>[...document.querySelectorAll(SEL)].filter(e=>{
  const r=e.getBoundingClientRect();
  return r.width>0&&r.height>0&&getComputedStyle(e).display!=='none';
 }).map(e=>({id:e.id||e.tagName,h:+e.getBoundingClientRect().height.toFixed(0)})),SEL);
 return {applied,rows,docOver:await p.evaluate(()=>document.documentElement.scrollWidth-window.innerWidth)};
};
for(const w of [390,320]){
 const off=await read(w,false);
 assert.equal(off.applied,false,'the bigger-targets mode starts off at '+w+'px');
 assert.ok(off.rows.length>=50,'the fields are present at '+w+'px ('+off.rows.length+')');
 const smallOff=off.rows.filter(r=>r.h<44);
 assert.ok(smallOff.length>0,'the default field height is 40px at '+w+'px ('+smallOff.length+' under 44)');

 const on=await read(w,true);
 assert.equal(on.applied,true,'the bigger-targets mode switches on at '+w+'px');
 const small=on.rows.filter(r=>r.h<44);
 assert.deepEqual(small,[],'every select and text field reaches 44px with bigger targets on at '+w+'px ('+JSON.stringify(small.slice(0,4))+')');
 assert.equal(on.docOver,0,'the page stays screen-wide with bigger fields at '+w+'px');
}
assert.deepEqual(errors,[]);
console.log('PASS bigger tap targets reach every select and text field (40 -> 44px+) at 320 and 390');
});
