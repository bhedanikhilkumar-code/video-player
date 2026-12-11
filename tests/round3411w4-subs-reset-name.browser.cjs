const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,open,errors})=>{
// Round 3411: the subtitle reset chip was named by the bare word "Reset" in a row of eleven chips - the
// case the sweep rule exists for. Its visible text stays short, and its accessible name now says what it
// resets, in English, Hindi and Gujarati rather than leaving the row name to carry it.
const reveal=(sel)=>p.evaluate(s=>{let e=document.querySelector(s);while(e&&e!==document.body){if(e.hidden)e.hidden=false;if(e.tagName==='DETAILS')e.open=true;e=e.parentElement;}document.querySelectorAll('details').forEach(d=>{d.open=true;});},sel);
const read=async(lang)=>{
 await p.evaluate(l=>{localStorage.setItem('vp-prefs.v1',JSON.stringify({lang:l,langPick360:true,lowFxHinted:true}));},lang);
 await p.reload({waitUntil:'load'});await p.waitForTimeout(1400);
 try{await open();}catch(e){}
 await reveal('#sub314Row');
 await p.waitForTimeout(400);
 return p.evaluate(()=>{const r=document.getElementById('subReset314');
  return r?{text:(r.textContent||'').trim(),name:(r.getAttribute('aria-label')||'').trim()}:null;});
};
const en=await read('en');
assert.ok(en,'the subtitle reset chip is in the page');
assert.equal(en.text,'Reset','the visible text stays the short word ('+en.text+')');
assert.ok(en.name.length>10,'its accessible name says what it resets ('+JSON.stringify(en)+')');
assert.ok(/reset/i.test(en.name)&&/subtitle/i.test(en.name),'the name names the action and the subject ('+en.name+')');
const hi=await read('hi');
assert.ok(hi.name.length>4,'the Hindi name is filled in ('+JSON.stringify(hi)+')');
assert.notEqual(hi.name,en.name,'the name follows the app language, not English only ('+hi.name+')');
assert.ok(/[\u0900-\u097F]/.test(hi.name),'the Hindi name is in Devanagari ('+hi.name+')');
const gu=await read('gu');
assert.ok(/[\u0A80-\u0AFF]/.test(gu.name),'the Gujarati name is in Gujarati script ('+gu.name+')');
assert.notEqual(gu.name,en.name,'and it is not the English string ('+gu.name+')');
assert.deepEqual(errors,[]);
console.log('PASS the subtitle reset chip is named "Reset subtitle timing" in English, Hindi and Gujarati');
});
