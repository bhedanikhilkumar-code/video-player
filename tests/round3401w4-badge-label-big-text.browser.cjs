const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
// Round 3401: the achievement badges set their own 12px size instead of carrying the chip class, so
// "Larger text" raised every other label on screen and left these thirteen at 12px - the one setting
// a person turns on because small text is hard to read. The labels and their icons follow it now.
const read=async(w,on)=>{
 await p.setViewportSize({width:w,height:844});await p.waitForTimeout(250);
 await p.reload({waitUntil:'load'});await p.waitForTimeout(1100);
 const applied=await p.evaluate(o=>{
  const t=document.getElementById('a11yBig');
  if(!t)return 'missing';
  if(t.checked!==o)t.click();
  return document.documentElement.classList.contains('big-text');
 },on);
 await p.waitForTimeout(600);
 const rows=await p.evaluate(()=>[...document.querySelectorAll('.badge-chip')].filter(e=>{
  const r=e.getBoundingClientRect();
  return r.width>0&&r.height>0&&getComputedStyle(e).display!=='none';
 }).map(e=>{
  const sp=e.querySelector('span:not(.bi)'),ic=e.querySelector('.bi');
  return {txt:(sp?sp.textContent:'').trim().slice(0,12),
   fs:+parseFloat(getComputedStyle(sp||e).fontSize).toFixed(1),
   ics:ic?+parseFloat(getComputedStyle(ic).fontSize).toFixed(1):0,
   clipped:e.scrollHeight>e.clientHeight+1||e.scrollWidth>e.clientWidth+1,
   h:Math.round(e.getBoundingClientRect().height)};
 }));
 const docOver=await p.evaluate(()=>document.documentElement.scrollWidth-window.innerWidth);
 return {applied,rows,docOver};
};
for(const w of [390,320]){
 const off=await read(w,false);
 assert.equal(off.applied,false,'the larger-text setting starts off at '+w+'px');
 assert.ok(off.rows.length>=10,'the achievement badges are on screen at '+w+'px ('+off.rows.length+')');
 assert.ok(off.rows.every(r=>r.fs<14),'badge labels keep their compact 12px size by default at '+w+'px');

 const on=await read(w,true);
 assert.equal(on.applied,true,'the larger-text setting switches on at '+w+'px');
 const small=on.rows.filter(r=>r.fs<16);
 assert.deepEqual(small,[],'every badge label reaches 16px with larger text on at '+w+'px ('+JSON.stringify(small.slice(0,4))+')');
 const smallIcon=on.rows.filter(r=>r.ics<18);
 assert.deepEqual(smallIcon,[],'every badge icon grows with its label at '+w+'px ('+JSON.stringify(smallIcon.slice(0,4))+')');
 const clipped=on.rows.filter(r=>r.clipped);
 assert.deepEqual(clipped,[],'the larger labels fit inside their chips at '+w+'px ('+JSON.stringify(clipped.slice(0,4))+')');
 assert.equal(on.docOver,0,'the badge row stays screen-wide with larger labels at '+w+'px');
}
assert.deepEqual(errors,[]);
console.log('PASS achievement badge labels and icons follow larger text (12 -> 16px) at 320 and 390');
});
