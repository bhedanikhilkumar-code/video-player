const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,open,errors})=>{
// Round 3413: "Night volume" and "Fade in" put their chips in bare containers, so "Off", "30%", "40%"
// said nothing about what they set. Both rows are groups named by their own visible label now. The third
// row in the card, "Mute for", was checked and left alone: it already names itself through the app's
// translated aria-label table, which the test asserts by reading the Hindi name.
const reveal=(sel)=>p.evaluate(s=>{let e=document.querySelector(s);while(e&&e!==document.body){if(e.hidden)e.hidden=false;if(e.tagName==='DETAILS')e.open=true;e=e.parentElement;}document.querySelectorAll('details').forEach(d=>{d.open=true;});},sel);
const read=async(lang)=>{
 await p.evaluate(l=>{localStorage.setItem('vp-prefs.v1',JSON.stringify({lang:l,langPick360:true,lowFxHinted:true}));},lang);
 await p.reload({waitUntil:'load'});await p.waitForTimeout(1400);
 try{await open();}catch(e){}
 await reveal('#fadeInChips');
 await p.waitForTimeout(500);
 const rows=await p.evaluate(()=>{
  const one=(rowSel,labSel)=>{const r=document.querySelector(rowSel),l=document.querySelector(labSel);
   if(!r||!l)return null;
   return {role:r.getAttribute('role')||'',lb:r.getAttribute('aria-labelledby')||'',
    la:r.getAttribute('aria-label')||'',labId:l.id,labelText:l.textContent.trim(),
    n:r.querySelectorAll('button').length};};
  return {mute:one('#muteBreakRow','#muteBreakLab'),night:one('#nightVolRow','#nightVolLab'),
   fade:one('#fadeInRow','#fadeInLab')};});
 return rows;
};
const en=await read('en');
for(const [name,row] of [['night volume',en.night],['fade in',en.fade]]){
 assert.ok(row,name+' row is in the page');
 assert.ok(row.n>=3,name+' holds its chips ('+row.n+')');
 assert.equal(row.role,'group',name+' is a named group ('+row.role+')');
 assert.equal(row.lb,row.labId,name+' takes its name from its own visible label ('+row.lb+')');
 assert.ok(row.labelText.length>3,name+' label has text ('+row.labelText+')');
}
for(const [sel,row] of [['#nightVolRow',en.night],['#fadeInRow',en.fade]]){
 const snap=await p.locator(sel).ariaSnapshot();
 assert.ok(/^- group "/.test(snap),sel+' reads as a named group ('+snap.split('\n')[0]+')');
 assert.ok(snap.split('\n')[0].includes(row.labelText.slice(0,8)),sel+' name is its visible label ('+snap.split('\n')[0]+')');
}
// Mute for was left alone because it already names itself through the app's translated aria-label
// table; this reads the Hindi name to prove the name follows the language rather than being English only.
const hi=await read('hi');
assert.equal(hi.mute.role,'group','the Mute for row is already a group ('+hi.mute.role+')');
assert.notEqual(hi.mute.la,en.mute.la,'its name is translated, not English only ('+hi.mute.la+')');
assert.ok(/[\u0900-\u097F]/.test(hi.mute.la),'the Hindi name is in Devanagari ('+hi.mute.la+')');
assert.deepEqual(errors,[]);
console.log('PASS Night volume and Fade in are groups named by their own labels, and Mute for already names itself in every language');
});
