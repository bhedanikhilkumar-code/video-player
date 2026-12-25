const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,open,errors})=>{
// Round 3417: the captions language shortcuts are four bare chips ("Auto", "English", "Hindi",
// "Gujarati") in an unnamed container. "English button" alone does not say it picks the captions
// language, and the row already carries a visible label, so the row is a group named by that label.
// The Hindi read proves the name follows the language.
const reveal=(sel)=>p.evaluate(s=>{let e=document.querySelector(s);while(e&&e!==document.body){if(e.hidden)e.hidden=false;if(e.tagName==='DETAILS')e.open=true;e=e.parentElement;}document.querySelectorAll('details').forEach(d=>{d.open=true;});},sel);
const read=async(lang)=>{
 await p.evaluate(l=>{localStorage.setItem('vp-prefs.v1',JSON.stringify({lang:l,langPick360:true,lowFxHinted:true}));},lang);
 await p.reload({waitUntil:'load'});await p.waitForTimeout(1400);
 try{await open();}catch(e){}
 await reveal('#ccLangChips');
 await p.waitForTimeout(500);
 return p.evaluate(()=>{
  const row=document.getElementById('ccLangChips');
  if(!row)return null;
  const labId=row.getAttribute('aria-labelledby')||'';
  const lab=labId?document.getElementById(labId):null;
  const chips=[...row.querySelectorAll('button')];
  return {role:row.getAttribute('role')||'',labId,labelText:lab?lab.textContent.trim():'',
   chips:chips.length,pressed:chips.filter(c=>c.hasAttribute('aria-pressed')).length,
   names:chips.map(c=>c.textContent.trim())};});
};
const en=await read('en');
assert.ok(en,'the captions language row is in the page');
assert.deepEqual(en.names,['Auto','English','Hindi','Gujarati'],'the row holds the four language shortcuts');
assert.equal(en.pressed,4,'every language chip reports its pressed state ('+en.pressed+'/4)');
assert.equal(en.role,'group','the row is a group ('+en.role+')');
assert.equal(en.labId,'ccLangLab','the group points at its visible label ('+en.labId+')');
assert.ok(en.labelText.length>3,'the label has text ('+en.labelText+')');
const snap=await p.locator('#ccLangChips').ariaSnapshot();
assert.ok(/^- group "/.test(snap),'the row reads as a named group ('+snap.split('\n')[0]+')');
assert.ok(snap.split('\n')[0].includes(en.labelText),'the group name is its visible label ('+snap.split('\n')[0]+')');
const hi=await read('hi');
assert.equal(hi.labId,'ccLangLab','the name comes from the same label in every language');
assert.ok(/[\u0900-\u097F]/.test(hi.labelText),'the Hindi name is in Devanagari ('+hi.labelText+')');
assert.notEqual(hi.labelText,en.labelText,'the name is translated, not English only ('+hi.labelText+')');
assert.deepEqual(errors,[]);
console.log('PASS The captions language row is a group named by its own visible label, and the name follows the language');
});
