const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,open,errors})=>{
// Round 3415: the alarm-days row under the daily alarm is seven day chips ("Su", "Mo" ...) plus
// three quick fills ("Every day", "Weekdays", "Weekend"). On their own the day chips cannot say
// what they set, and the row already carries a visible label ("Alarm rings:"), so the row is a
// group named by that label. The Hindi read proves the name follows the language.
const reveal=(sel)=>p.evaluate(s=>{let e=document.querySelector(s);while(e&&e!==document.body){if(e.hidden)e.hidden=false;if(e.tagName==='DETAILS')e.open=true;e=e.parentElement;}document.querySelectorAll('details').forEach(d=>{d.open=true;});},sel);
const read=async(lang)=>{
 await p.evaluate(l=>{localStorage.setItem('vp-prefs.v1',JSON.stringify({lang:l,langPick360:true,lowFxHinted:true}));},lang);
 await p.reload({waitUntil:'load'});await p.waitForTimeout(1400);
 try{await open();}catch(e){}
 await reveal('#alarmDaysRow295');
 await p.waitForTimeout(500);
 return p.evaluate(()=>{
  const row=document.getElementById('alarmDaysRow295');
  if(!row)return null;
  const labId=row.getAttribute('aria-labelledby')||'';
  const lab=labId?document.getElementById(labId):null;
  const chips=[...row.querySelectorAll('button')];
  return {role:row.getAttribute('role')||'',labId,labelText:lab?lab.textContent.trim():'',
   chips:chips.length,pressed:chips.filter(b=>b.hasAttribute('aria-pressed')).length,
   dayPressed:chips.filter(b=>b.dataset.day!==undefined&&b.hasAttribute('aria-pressed')).length,
   firstChip:chips[0]?chips[0].textContent.trim():''};});
};
const en=await read('en');
assert.ok(en,'the alarm-days row is in the page');
assert.equal(en.chips,10,'the row holds its day chips and quick fills ('+en.chips+')');
assert.equal(en.dayPressed,7,'the seven day chips report their pressed state ('+en.dayPressed+'/7)');
assert.equal(en.role,'group','the row is a group ('+en.role+')');
assert.ok(en.labId,'the group points at its label ('+en.labId+')');
assert.ok(en.labelText.length>3,'the label has text ('+en.labelText+')');
const snap=await p.locator('#alarmDaysRow295').ariaSnapshot();
assert.ok(/^- group "/.test(snap),'the row reads as a named group ('+snap.split('\n')[0]+')');
assert.ok(snap.split('\n')[0].includes(en.labelText.replace(/:$/,'')),'the group name is its visible label ('+snap.split('\n')[0]+')');
const hi=await read('hi');
assert.equal(hi.labId,en.labId,'the name comes from the same label in every language');
assert.ok(/[\u0900-\u097F]/.test(hi.labelText),'the Hindi name is in Devanagari ('+hi.labelText+')');
assert.notEqual(hi.labelText,en.labelText,'the name is translated, not English only ('+hi.labelText+')');
assert.deepEqual(errors,[]);
console.log('PASS The alarm-days row is a group named by its own visible label, and the name follows the language');
});
