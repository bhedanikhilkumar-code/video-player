const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
await p.evaluate(()=>{const c=document.getElementById('actCalCard');if(c){c.open=true;c.dispatchEvent(new Event('toggle'));}});
await p.waitForTimeout(300);
const state=()=>p.evaluate(()=>({next:document.getElementById('acNext').disabled,
 prev:document.getElementById('acPrev').disabled,title:(document.getElementById('acTitle').textContent||'').trim(),
 nextOpacity:Number(getComputedStyle(document.getElementById('acNext')).opacity),
 prevOpacity:Number(getComputedStyle(document.getElementById('acPrev')).opacity)}));
const now=await state();
assert.equal(now.next,true,'on the current month the Next button is disabled instead of silently doing nothing ('+JSON.stringify(now)+')');
assert.equal(now.prev,false,'Previous is still available on the current month ('+JSON.stringify(now)+')');
assert.ok(now.nextOpacity<=0.8,'the disabled Next also looks unavailable, not just behaves that way (opacity '+now.nextOpacity+')');
assert.ok(now.prevOpacity>0.9,'the live Previous button keeps its full weight ('+now.prevOpacity+')');
const beforeClick=now.title;
await p.evaluate(()=>document.getElementById('acNext').click());
await p.waitForTimeout(200);
const afterClick=await state();
assert.equal(afterClick.title,beforeClick,'clicking the disabled Next leaves the month alone ('+JSON.stringify(afterClick)+')');
await p.evaluate(()=>document.getElementById('acPrev').click());
await p.waitForTimeout(250);
const past=await state();
assert.equal(past.next,false,'after going back a month, Next is available again ('+JSON.stringify(past)+')');
assert.notEqual(past.title,beforeClick,'the month actually moved back ('+past.title+')');
assert.deepEqual(errors,[]);
console.log('PASS Next is disabled on the current month and comes back when you step into the past');
});
