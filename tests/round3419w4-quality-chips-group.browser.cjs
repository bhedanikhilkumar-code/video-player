const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,open,errors})=>{
// Round 3419: the quality chips are eight bare buttons ("0.25x" ... "2x") in an unnamed container.
// "1.5x button" does not say what it sets, and the card heading right above them already names the
// card, so the row is a group named by that heading. The heading is already translated through the
// app's aria-label table, so the group name follows the language too.
const reveal=(sel)=>p.evaluate(s=>{let e=document.querySelector(s);while(e&&e!==document.body){if(e.hidden)e.hidden=false;if(e.tagName==='DETAILS')e.open=true;e=e.parentElement;}document.querySelectorAll('details').forEach(d=>{d.open=true;});},sel);
const read=async(lang)=>{
 await p.evaluate(l=>{localStorage.setItem('vp-prefs.v1',JSON.stringify({lang:l,langPick360:true,lowFxHinted:true}));},lang);
 await p.reload({waitUntil:'load'});await p.waitForTimeout(1400);
 try{await open();}catch(e){}
 await reveal('#qualityChips');
 await p.waitForTimeout(500);
 return p.evaluate(()=>{
  const row=document.getElementById('qualityChips');
  if(!row)return null;
  const labId=row.getAttribute('aria-labelledby')||'';
  const lab=labId?document.getElementById(labId):null;
  const chips=[...row.querySelectorAll('button')];
  return {role:row.getAttribute('role')||'',labId,labelText:lab?lab.textContent.trim():'',
   chips:chips.length,pressed:chips.filter(c=>c.hasAttribute('aria-pressed')).length,
   names:chips.map(c=>c.textContent.trim())};});
};
const en=await read('en');
assert.ok(en,'the quality chips row is in the page');
assert.deepEqual(en.names,['Auto','Best (4K/2K)','1080p HD','720p HD','480p','360p','240p'],'the row holds all seven quality levels');
assert.equal(en.pressed,7,'every quality chip reports its pressed state ('+en.pressed+'/7)');
assert.equal(en.role,'group','the row is a group ('+en.role+')');
assert.equal(en.labId,'ctlQualityH','the group points at the card heading ('+en.labId+')');
assert.equal(en.labelText,'Quality','the heading names the group ('+en.labelText+')');
const snap=await p.locator('#qualityChips').ariaSnapshot();
assert.ok(/^- group "Quality"/.test(snap),'the row reads as a named group ('+snap.split('\n')[0]+')');
const hi=await read('hi');
assert.equal(hi.labId,'ctlQualityH','the name comes from the same heading in every language');
assert.ok(/[\u0900-\u097F]/.test(hi.labelText),'the Hindi name is in Devanagari ('+hi.labelText+')');
const hiSnap=await p.locator('#qualityChips').ariaSnapshot();
assert.ok(hiSnap.split('\n')[0].includes(hi.labelText),'the Hindi group name is the Hindi heading ('+hiSnap.split('\n')[0]+')');
assert.deepEqual(errors,[]);
console.log('PASS The quality chips are a group named by the card heading, and the name follows the language');
});
