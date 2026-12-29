const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,open,errors})=>{
// Round 3427: the toast is the app's only confirmation channel - "Copied the link", "Queue sorted",
// "Saved" - and it stayed at 14px with "Larger text" on while the page behind it grew to 18px. Because
// it is transient, a person who cannot read it gets no second chance at that message.
await p.setViewportSize({width:390,height:844});
// The toast scales in, so measure only once its entrance animation has finished: a fixed 300ms wait caught
// the box mid-scale and produced a 1px height difference between runs that had nothing to do with the change
// under test.
const settle=()=>p.evaluate(async()=>{
 const deadline=performance.now()+3000;
 while(performance.now()<deadline){
  const t=document.getElementById('vpToast');
  if(t&&!t.getAnimations().some(a=>a.playState==='running')){
   await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
   const again=document.getElementById('vpToast');
   if(again&&!again.getAnimations().some(a=>a.playState==='running'))return true;}
  await new Promise(r=>requestAnimationFrame(r));}
 return false;});
const show=async(text)=>{
 await p.evaluate(async(t)=>{
  if(typeof window.toast==='function')window.toast(t);
  else {const b=document.getElementById('infoCopyBtn'); if(b)b.click();}
  await new Promise(r=>requestAnimationFrame(r));},text);
 return settle();};
const measure=()=>p.evaluate(()=>{
 const t=document.getElementById('vpToast');
 if(!t)return null;
 const b=t.getBoundingClientRect();
 // "fits" means the message's own painted lines sit inside the bubble. The bubble carries decoration that
 // makes scrollWidth larger than clientWidth at every size, so that is not a clipping test; the text rects
 // and the vertical scroll are.
 const r=document.createRange();r.selectNodeContents(t);
 const rects=[...r.getClientRects()].filter(x=>x.width>0&&x.height>0);
 const outside=rects.filter(x=>x.bottom>b.bottom+1||x.right>b.right+1||x.top<b.top-1||x.left<b.left-1).length;
 return {on:document.documentElement.classList.contains('big-text'),fs:parseFloat(getComputedStyle(t).fontSize),
  txt:(t.textContent||'').trim().slice(0,40),h:Math.round(b.height),w:Math.round(b.width),
  lines:rects.length, outside:outside,
  clipped:outside>0||t.scrollHeight>t.clientHeight+1};});
await p.reload({waitUntil:'load'});await p.waitForTimeout(1500);
const settledOff=await show('Copied the link to the clipboard');
assert.equal(settledOff,true,'the toast entrance animation settled before measuring');
const off=await measure();
assert.ok(off,'the toast appears');
assert.ok(off.txt.length>5,'the toast carries its message ('+off.txt+')');
assert.equal(off.fs,14,'with Larger text off the toast keeps its own 14px ('+off.fs+'px)');
const big=await p.$('#a11yBig');
assert.ok(big,'the Larger text toggle is in the page');
await big.evaluate(e=>{if(!e.checked)e.click();});
await p.waitForTimeout(700);
const settledOn=await show('Copied the link to the clipboard');
assert.equal(settledOn,true,'the toast entrance animation settled before measuring');
const on=await measure();
assert.equal(on.on,true,'Larger text is on');
assert.ok(on.fs>=17,'the toast follows the setting ('+on.fs+'px)');
assert.equal(on.clipped,false,'the bigger message still fits its bubble ('+on.outside+' line(s) outside, '+on.lines+' laid out)');
assert.ok(on.h>=off.h,'the bubble grows with its text ('+off.h+'px to '+on.h+'px)');
assert.deepEqual(errors,[]);
console.log('PASS The toast follows Larger text to '+on.fs+'px, keeps 14px with it off, and its message still fits');
});
