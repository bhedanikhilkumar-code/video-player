const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
// Round 3405: the practice loop's repeat-count chips are named "∞", "2×", "3×", "5×", "10×" - with no
// group name a screen reader reads five multipliers that say nothing about what they multiply. The row
// carries the "Repeat:" label it already shows as its group name now. The typed start/end row next to
// it needs no group: both fields already announce themselves as loop start and loop end.
const show=()=>p.evaluate(()=>{const panel=document.getElementById('lpCtl');if(panel)panel.hidden=false;
 document.querySelectorAll('details').forEach(d=>{d.open=true;});});
await show();
await p.waitForTimeout(500);
const row=await p.evaluate(()=>{
 const r=document.getElementById('lpLoopCountRow278'),l=document.getElementById('lpLoopCountLab278');
 if(!r)return null;
 return {role:r.getAttribute('role')||'',lb:r.getAttribute('aria-labelledby')||'',
  labelId:l?l.id:'',labelText:l?l.textContent.trim():'',
  chips:[...r.querySelectorAll('button')].map(b=>(b.textContent||'').trim()),
  chipsNamed:[...r.querySelectorAll('button')].filter(b=>(b.getAttribute('aria-label')||'').trim()).length};});
assert.ok(row,'the repeat-count row is in the page');
assert.ok(row.chips.length>=4,'it holds the repeat-count chips ('+row.chips.join(' ')+')');
assert.equal(row.chipsNamed,0,'the chips carry no names of their own, so the row has to ('+row.chipsNamed+' named)');
assert.equal(row.role,'group','the repeat-count row is a named group ('+row.role+')');
assert.equal(row.lb,row.labelId,'it takes its name from the Repeat label it already shows ('+row.lb+')');
assert.ok(row.labelText.length>3,'that label has text ('+row.labelText+')');
const snap=await p.locator('#lpLoopCountRow278').ariaSnapshot();
assert.ok(/^- group "Repeat:?"/.test(snap),'the accessibility tree shows a group named Repeat ('+snap.split('\n')[0]+')');
assert.ok(snap.includes('2×'),'the chips stay inside the named group ('+snap.split('\n').slice(0,3).join(' | ')+')');
const typed=await p.evaluate(()=>{
 const a=document.getElementById('lpLoopAT'),b=document.getElementById('lpLoopBT');
 return a&&b?{a:(a.getAttribute('aria-label')||''),b:(b.getAttribute('aria-label')||'')}:null;});
assert.ok(typed,'the typed loop fields are in the page');
assert.ok(typed.a.length>3&&typed.b.length>3,'both typed loop fields already name themselves, so that row needs no group ('+JSON.stringify(typed)+')');
assert.notEqual(typed.a,typed.b,'and they name different things');
assert.deepEqual(errors,[]);
console.log('PASS the practice loop repeat-count row is a group named by its own Repeat label');
});
