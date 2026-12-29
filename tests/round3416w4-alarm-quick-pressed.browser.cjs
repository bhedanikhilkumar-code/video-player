const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,open,errors})=>{
// Round 3416: the alarm-days row offers three quick fills - "Every day", "Weekdays", "Weekend" -
// but only "Every day" ever reported whether it was applied. "Weekdays" and "Weekend" were silent,
// so a screen reader user could not tell which pattern the alarm was on. All three now report their
// pressed state, and the state follows what the row actually holds.
const reveal=(sel)=>p.evaluate(s=>{let e=document.querySelector(s);while(e&&e!==document.body){if(e.hidden)e.hidden=false;if(e.tagName==='DETAILS')e.open=true;e=e.parentElement;}document.querySelectorAll('details').forEach(d=>{d.open=true;});},sel);
await p.reload({waitUntil:'load'});await p.waitForTimeout(1400);
try{await open();}catch(e){}
await reveal('#alarmDaysRow295');
await p.waitForTimeout(500);
const state=()=>p.evaluate(()=>{
 const row=document.getElementById('alarmDaysRow295');
 if(!row)return null;
 const b=[...row.querySelectorAll('button')];
 const quick=b.slice(-3);
 const one=x=>({txt:x.textContent.trim(),pressed:x.getAttribute('aria-pressed'),active:x.classList.contains('active')});
 return {quick:quick.map(one),days:b.filter(x=>x.dataset.day!==undefined).sort((x,y)=>+x.dataset.day-+y.dataset.day).map(x=>x.dataset.day+':'+(x.getAttribute('aria-pressed')==='true'?'1':'0')).join(' '),
  allPressed:b.every(x=>x.getAttribute('aria-pressed')==='true'||x.getAttribute('aria-pressed')==='false')};});
const click=async(i)=>{await p.evaluate(n=>{const b=[...document.querySelectorAll('#alarmDaysRow295 button')];b[b.length-3+n].click();},i);await p.waitForTimeout(350);};
const first=await state();
assert.ok(first,'the alarm-days row is in the page');
assert.ok(first.allPressed,'every chip in the row reports a pressed state');
assert.deepEqual(first.quick.map(q=>q.txt),['Every day','Weekdays','Weekend'],'the three quick fills are in place');
for(const q of first.quick) assert.ok(q.pressed==='true'||q.pressed==='false',q.txt+' reports its state ('+q.pressed+')');
assert.equal(first.quick[0].pressed,'true','with no day picked, Every day reads as applied');
await click(1);
const wd=await state();
assert.equal(wd.quick[1].pressed,'true','after tapping Weekdays, Weekdays reads as applied');
assert.equal(wd.quick[2].pressed,'false','after tapping Weekdays, Weekend reads as not applied');
assert.equal(wd.quick[0].pressed,'false','after tapping Weekdays, Every day reads as not applied');
assert.equal(wd.days,'0:0 1:1 2:1 3:1 4:1 5:1 6:0','Weekdays lights Monday to Friday only ('+wd.days+')');
assert.ok(wd.quick[1].active,'the applied quick fill is also highlighted on screen');
await click(2);
const we=await state();
assert.equal(we.quick[2].pressed,'true','after tapping Weekend, Weekend reads as applied');
assert.equal(we.quick[1].pressed,'false','after tapping Weekend, Weekdays reads as not applied');
assert.equal(we.days,'0:1 1:0 2:0 3:0 4:0 5:0 6:1','Weekend lights Saturday and Sunday only ('+we.days+')');
await click(0);
const all=await state();
assert.equal(all.quick[0].pressed,'true','tapping Every day clears the picks and reads as applied');
assert.equal(all.quick[1].pressed,'false','tapping Every day leaves Weekdays unapplied');
assert.equal(all.quick[2].pressed,'false','tapping Every day leaves Weekend unapplied');
assert.deepEqual(errors,[]);
console.log('PASS Every quick fill in the alarm-days row reports whether it is applied, and the state follows the days it sets');
});
