const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,open,errors})=>{
// Round 3407: the A-B loop row under "Repeat a section (A-B loop)" was not a named group, and three of
// its chips carry no name of their own - "Set A", "Set B", "Clear" say nothing about what they set or
// clear. The row is a group named by that visible label now, so the names follow the app language.
const reveal=(sel)=>p.evaluate(s=>{let e=document.querySelector(s);while(e&&e!==document.body){if(e.hidden)e.hidden=false;if(e.tagName==='DETAILS')e.open=true;e=e.parentElement;}document.querySelectorAll('details').forEach(d=>{d.open=true;});},sel);
await p.waitForTimeout(900);
try{await open();}catch(e){}
await reveal('#aBtn');
await p.waitForTimeout(400);
const row=await p.evaluate(()=>{
 const a=document.getElementById('aBtn'),r=a&&a.closest('.row'),l=document.getElementById('abSecLab');
 if(!r)return null;
 const chips=[...r.querySelectorAll('button')].map(b=>({t:(b.textContent||'').trim(),al:(b.getAttribute('aria-label')||'').trim()}));
 return {role:r.getAttribute('role')||'',lb:r.getAttribute('aria-labelledby')||'',
  labelId:l?l.id:'',labelText:l?l.textContent.trim():'',chips,
  bare:chips.filter(c=>!c.al).map(c=>c.t)};});
assert.ok(row,'the A-B loop row is in the page');
assert.ok(row.chips.length>=6,'it holds its chips ('+row.chips.length+')');
assert.ok(row.bare.includes('Set A')&&row.bare.includes('Set B')&&row.bare.includes('Clear'),
 'the A, B and Clear chips carry no names of their own, so the row has to ('+JSON.stringify(row.bare)+')');
assert.equal(row.role,'group','the A-B loop row is a named group ('+row.role+')');
assert.equal(row.lb,row.labelId,'it takes its name from the label it already shows ('+row.lb+')');
assert.ok(row.labelText.length>10,'that label names the section ('+row.labelText+')');
const snap=await p.locator('#abSecLab + .row').ariaSnapshot();
assert.ok(/^- group "Repeat a section \(A-B loop\)"/.test(snap),'the row reads as a group named Repeat a section (A-B loop) ('+snap.split('\n')[0]+')');
assert.ok(snap.includes('Set A')&&snap.includes('Clear'),'its chips stay inside the named group ('+snap.split('\n').slice(0,4).join(' | ')+')');
assert.deepEqual(errors,[]);
console.log('PASS the A-B loop chip row is a group named by its own section label');
});
