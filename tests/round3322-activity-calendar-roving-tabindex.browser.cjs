const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
await p.evaluate(()=>{const c=document.getElementById('actCalCard');if(c){c.open=true;c.dispatchEvent(new Event('toggle'));}});
await p.waitForTimeout(300);
const stops=()=>p.evaluate(()=>{
 const days=[...document.querySelectorAll('#acGrid .ac-d')];
 return {total:days.length,zero:days.filter(d=>d.tabIndex===0).length,index:days.indexOf(document.activeElement),
  tabbed:days.map((d,i)=>d.tabIndex===0?i:-1).filter(i=>i>=0)};
});
const s0=await stops();
assert.ok(s0.total>=28,'the month renders its days ('+s0.total+')');
assert.equal(s0.zero,1,'only one day is a Tab stop, so Tab walks past the calendar instead of through 31 days (found '+s0.zero+' tab stops)');
await p.evaluate(()=>document.querySelectorAll('#acGrid .ac-d')[0].focus());
await p.keyboard.press('ArrowRight');
await p.keyboard.press('ArrowRight');
const s1=await stops();
assert.equal(s1.index,2,'the arrows still move the focus ('+JSON.stringify(s1)+')');
assert.deepEqual(s1.tabbed,[2],'the day that received the focus becomes the single Tab stop ('+JSON.stringify(s1.tabbed)+')');
await p.keyboard.press('Tab');
const after=await p.evaluate(()=>{
 const g=document.getElementById('acGrid');
 return {inside:g.contains(document.activeElement),tag:document.activeElement?document.activeElement.tagName.toLowerCase():'',id:document.activeElement?(document.activeElement.id||''):''};
});
assert.equal(after.inside,false,'one Tab leaves the calendar entirely ('+JSON.stringify(after)+')');
assert.deepEqual(errors,[]);
console.log('PASS the activity calendar is a single Tab stop and the arrows move within it');
});
