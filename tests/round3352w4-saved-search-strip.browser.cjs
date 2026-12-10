const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,origin,errors})=>{
const boot=async()=>{await p.goto(origin+'/?cb=3352',{waitUntil:'domcontentloaded'});await p.waitForFunction(()=>window.__vpMainOk325);await p.waitForTimeout(400);};
const row=()=>p.evaluate(()=>{const e=document.getElementById('ssRow');if(!e)return null;const r=e.getBoundingClientRect();
 return {h:Math.round(r.height),sw:e.scrollWidth,cw:e.clientWidth,pills:e.querySelectorAll('.ss-run').length,
  pageOverflow:document.documentElement.scrollWidth-document.documentElement.clientWidth};});
const seed=n=>p.evaluate(k=>localStorage.setItem('vp-saved-searches.v1',JSON.stringify(k)),
 Array.from({length:n},(_,i)=>'search '+i+' is:later'));
for(const [w,h,tag] of [[390,844,'phone'],[1280,900,'desktop']]){
 await p.setViewportSize({width:w,height:h});
 await seed(10);await boot();
 const r=await row();
 assert.ok(r,'the saved-search row is on the page on the '+tag);
 assert.equal(r.pills,10,'all ten saved searches are still shown on the '+tag+' ('+r.pills+')');
 assert.ok(r.h<=70,'the row stays one line tall on the '+tag+' ('+r.h+'px, was 588px on a phone and 566px in the desktop sidebar)');
 assert.ok(r.sw>r.cw,'the row scrolls sideways instead of hiding searches on the '+tag+' ('+r.sw+' > '+r.cw+')');
 assert.equal(r.pageOverflow,0,'the page itself does not scroll sideways on the '+tag+' ('+r.pageOverflow+')');
 // the last saved search has to be reachable, not clipped away
 const last=await p.evaluate(()=>{const e=document.getElementById('ssRow');const items=e.querySelectorAll('.ss-run');
  const l=items[items.length-1];e.scrollLeft=e.scrollWidth;
  return new Promise(res=>requestAnimationFrame(()=>requestAnimationFrame(()=>{const b=l.getBoundingClientRect(),c=e.getBoundingClientRect();
   res({visible:b.right<=c.right+1&&b.left>=c.left-1,label:l.textContent});})));});
 assert.ok(last.visible,'scrolling to the end brings the last saved search into view on the '+tag+' ("'+last.label+'")');
}
await p.setViewportSize({width:390,height:844});
await p.evaluate(()=>localStorage.removeItem('vp-saved-searches.v1'));await boot();
const empty=await row();
assert.equal(empty.pills,0,'with nothing saved there are no saved-search pills');
assert.ok(empty.h<=70,'and the row still stays one line ('+empty.h+'px)');
assert.deepEqual(errors,[]);
console.log('PASS saved searches stay on one scrolling line');
});
