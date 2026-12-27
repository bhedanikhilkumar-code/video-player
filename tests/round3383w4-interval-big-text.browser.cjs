const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
// Round 3383: the interval timer's four number inputs carry class="chip" but their card sets the row caption to
// .85rem and the card's own input rule then makes the input inherit it, so they sat at 13.6px and the Larger
// text setting did not reach them at all: the class raised every other input to 16px, this card's rule won.
// With the setting on they now read at 16px like the rest, and their captions grow with them.
const measure=async(w)=>{
 await p.setViewportSize({width:w,height:900});await p.waitForTimeout(400);
 const read=()=>p.evaluate(()=>{
  const card=document.getElementById('intervalCard419');
  if(card&&card.tagName==='DETAILS')card.open=true;
  const ids=['ivWork419','ivRest419','ivPrepare419','ivRounds419'];
  const fs=ids.map(id=>{const e=document.getElementById(id);return e?+parseFloat(getComputedStyle(e).fontSize).toFixed(1):null;});
  const lab=document.querySelector('.interval-grid419 label');
  const h=ids.map(id=>{const e=document.getElementById(id);return e?+e.getBoundingClientRect().height.toFixed(1):null;});
  return {fs,lab:lab?+parseFloat(getComputedStyle(lab).fontSize).toFixed(1):null,big:document.documentElement.classList.contains('big-text'),h};
 });
 const off=await read();
 await p.evaluate(()=>{const b=document.getElementById('a11yBig');if(b&&!b.checked)b.click();else document.documentElement.classList.add('big-text');});
 await p.waitForTimeout(350);
 const on=await read();
 await p.evaluate(()=>{const b=document.getElementById('a11yBig');if(b&&b.checked)b.click();else document.documentElement.classList.remove('big-text');});
 await p.waitForTimeout(300);
 return {off,on};
};
for(const w of [390,768]){
 const r=await measure(w);
 assert.ok(r.on.big,'the Larger text setting turned on at '+w+'px');
 assert.deepEqual(r.on.fs.map(x=>x>=16),[true,true,true,true],'every interval input reads at 16px or more with Larger text on at '+w+'px ('+JSON.stringify(r.on.fs)+')');
 assert.ok(r.on.lab>=15,'the interval captions grow with the setting at '+w+'px ('+r.on.lab+'px)');
 assert.ok(r.on.lab>r.off.lab,'the captions are larger with the setting on at '+w+'px ('+r.off.lab+' -> '+r.on.lab+')');
 if(w>520){ // above the phone breakpoint nothing forces 16px, so the setting is the only thing that moves them
  assert.deepEqual(r.off.fs.map(x=>x<16),[true,true,true,true],'with the setting off the card keeps its own compact size at '+w+'px ('+JSON.stringify(r.off.fs)+')');
 }
}
assert.deepEqual(errors,[]);
console.log('PASS interval inputs follow Larger text: 390px '+JSON.stringify((await measure(390)).on.fs)+', 768px '+JSON.stringify((await measure(768)).on.fs));
});
