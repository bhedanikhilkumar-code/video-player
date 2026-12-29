const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
await p.evaluate(()=>{const c=document.getElementById('actCalCard');if(c){c.open=true;c.dispatchEvent(new Event('toggle'));}});
await p.waitForTimeout(300);
const r=await p.evaluate(()=>{
 const days=[...document.querySelectorAll('#acGrid .ac-d')];
 const today=days.filter(d=>d.classList.contains('today'));
 return {count:days.length,todayCount:today.length,todayLabel:today.length?(today[0].getAttribute('aria-label')||''):'',
  othersSayingToday:days.filter(d=>!d.classList.contains('today')&&/^Today\b/.test(d.getAttribute('aria-label')||'')).length};
});
assert.equal(r.todayCount,1,'exactly one day is marked as today ('+r.todayCount+')');
assert.match(r.todayLabel,/^Today, /,'the day that is today says so before its date, because the ring around it is a visual cue only ('+JSON.stringify(r.todayLabel)+')');
assert.match(r.todayLabel,/\d/,'the label still carries the date ('+JSON.stringify(r.todayLabel)+')');
assert.equal(r.othersSayingToday,0,'no other day claims to be today ('+r.othersSayingToday+')');
assert.deepEqual(errors,[]);
console.log('PASS today is announced in the activity calendar, not only drawn as a ring');
});
