const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
// Round 3398: "Easier reading" widens letter spacing through the page wrapper, but every heading
// sets its own negative tracking, which wins. The mode meant to loosen the text left the largest
// text on the screen at the tightest spacing - the H1 at -0.5px. Headings follow the mode now.
const read=async(w,on)=>{
 await p.setViewportSize({width:w,height:844});await p.waitForTimeout(300);
 await p.reload({waitUntil:'load'});await p.waitForTimeout(1100);
 const applied=await p.evaluate(o=>{
  const t=document.getElementById('a11yEasy');
  if(!t)return 'missing';
  if(t.checked!==o)t.click();
  return document.documentElement.classList.contains('easy-read');
 },on);
 await p.waitForTimeout(600);
 const rows=await p.evaluate(()=>[...document.querySelectorAll('h1,h2,h3,h4')].filter(e=>{
  const r=e.getBoundingClientRect();
  return r.width>0&&r.height>0&&getComputedStyle(e).display!=='none';
 }).map(e=>({id:e.id||e.tagName,ls:parseFloat(getComputedStyle(e).letterSpacing),
  fs:+parseFloat(getComputedStyle(e).fontSize).toFixed(1)})));
 const docOver=await p.evaluate(()=>document.documentElement.scrollWidth-window.innerWidth);
 return {applied,rows,docOver};
};
for(const w of [390,320]){
 const off=await read(w,false);
 assert.equal(off.applied,false,'the easier-reading mode starts off at '+w+'px');
 assert.ok(off.rows.length>=10,'the headings are present at '+w+'px ('+off.rows.length+')');
 const tightOff=off.rows.filter(r=>r.ls<0);
 assert.ok(tightOff.length>=6,'headings start with negative tracking at '+w+'px ('+tightOff.length+')');

 const on=await read(w,true);
 assert.equal(on.applied,true,'the easier-reading mode switches on at '+w+'px');
 const stillTight=on.rows.filter(r=>r.ls<0);
 assert.deepEqual(stillTight,[],'no heading keeps negative tracking with easier reading on at '+w+'px ('+JSON.stringify(stillTight.slice(0,4))+')');
 const before=new Map(off.rows.map(r=>[r.id,r.ls]));
 const widened=on.rows.filter(r=>before.has(r.id)&&r.ls>before.get(r.id)+0.2);
 assert.ok(widened.length>=6,'the headings actually loosen at '+w+'px ('+widened.length+' wider)');
 assert.equal(on.docOver,0,'the page stays screen-wide with wider heading spacing at '+w+'px');
}
assert.deepEqual(errors,[]);
console.log('PASS easier reading widens heading tracking (no negative tracking left) at 320 and 390');
});
