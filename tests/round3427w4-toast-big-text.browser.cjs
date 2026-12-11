const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,open,errors})=>{
// Round 3427: the toast is the app's only confirmation channel - "Copied the link", "Queue sorted",
// "Saved" - and it stayed at 14px with "Larger text" on while the page behind it grew to 18px. Because
// it is transient, a person who cannot read it gets no second chance at that message.
await p.setViewportSize({width:390,height:844});
const show=async(text)=>p.evaluate(async(t)=>{
 if(typeof window.toast==='function')window.toast(t);
 else {const b=document.getElementById('infoCopyBtn'); if(b)b.click();}
 await new Promise(r=>setTimeout(r,300));},text);
const measure=()=>p.evaluate(()=>{
 const t=document.getElementById('vpToast');
 if(!t)return null;
 const b=t.getBoundingClientRect();
 return {on:document.documentElement.classList.contains('big-text'),fs:parseFloat(getComputedStyle(t).fontSize),
  txt:(t.textContent||'').trim().slice(0,40),h:Math.round(b.height),w:Math.round(b.width),
  clipped:t.scrollWidth>t.clientWidth+1||t.scrollHeight>t.clientHeight+1};});
await p.reload({waitUntil:'load'});await p.waitForTimeout(1500);
await show('Copied the link to the clipboard');
const off=await measure();
assert.ok(off,'the toast appears');
assert.ok(off.txt.length>5,'the toast carries its message ('+off.txt+')');
assert.equal(off.fs,14,'with Larger text off the toast keeps its own 14px ('+off.fs+'px)');
const big=await p.$('#a11yBig');
assert.ok(big,'the Larger text toggle is in the page');
await big.evaluate(e=>{if(!e.checked)e.click();});
await p.waitForTimeout(700);
await show('Copied the link to the clipboard');
const on=await measure();
assert.equal(on.on,true,'Larger text is on');
assert.ok(on.fs>=17,'the toast follows the setting ('+on.fs+'px)');
assert.equal(on.clipped,false,'the bigger message still fits its bubble');
assert.ok(on.h>=off.h,'the bubble grows with its text ('+off.h+'px to '+on.h+'px)');
assert.deepEqual(errors,[]);
console.log('PASS The toast follows Larger text to '+on.fs+'px, keeps 14px with it off, and its message still fits');
});
