const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
const open=()=>p.evaluate(()=>{const c=document.getElementById('actCalCard');if(!c)return false;c.open=true;c.dispatchEvent(new Event('toggle'));return true;});
assert.ok(await open(),'the activity calendar card exists');
await p.waitForTimeout(300);
const r=await p.evaluate(()=>{
 const g=document.getElementById('acGrid');
 const kids=[...g.children];
 const dayButtons=kids.filter(k=>k.tagName==='BUTTON');
 return {role:g.getAttribute('role')||'',label:(g.getAttribute('aria-label')||'').trim(),
  gridChildrenThatAreButtons:kids.filter(k=>k.tagName==='BUTTON').length,
  headers:[...g.querySelectorAll('.ac-h')].map(h=>h.getAttribute('aria-hidden')),
  dayCount:dayButtons.length,
  sampleLabel:dayButtons.length?dayButtons[0].getAttribute('aria-label'):''};
});
assert.ok(!(r.role==='grid'&&r.gridChildrenThatAreButtons>0),'a role="grid" container must not hold day buttons directly - ARIA grids need rows and gridcells, and this calendar has no arrow-key navigation, so the grid role was a promise the widget did not keep (role='+JSON.stringify(r.role)+', '+r.gridChildrenThatAreButtons+' buttons as direct children)');
assert.equal(r.role,'group','the activity calendar is announced as a labelled group (role='+JSON.stringify(r.role)+')');
assert.ok(r.label.length>3,'the activity calendar group has a name ('+JSON.stringify(r.label)+')');
assert.ok(r.headers.length===7&&r.headers.every(v=>v==='true'),'the seven narrow weekday letters are hidden from screen readers because every day button already names its full date ('+JSON.stringify(r.headers)+')');
assert.ok(r.dayCount>=28,'the month still renders its day buttons ('+r.dayCount+')');
assert.match(r.sampleLabel,/\d/,'day buttons keep their full date label ('+JSON.stringify(r.sampleLabel)+')');
assert.deepEqual(errors,[]);
console.log('PASS the activity calendar is a labelled group with hidden weekday letters and labelled day buttons');
});
