const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
// Round 3403: two more chip rows sat under their own visible label without being a named group - the
// practice loop row ("Set A", "Set B", "Clear loop" say nothing on their own) and the saved-cue row.
// Both are groups named by the label above them now, so the name follows the app language.
const read=()=>p.evaluate(()=>{
 const get=(sel,labelSel)=>{const r=document.querySelector(sel),l=document.querySelector(labelSel);
  return r?{found:true,role:r.getAttribute('role')||'',lb:r.getAttribute('aria-labelledby')||'',
   labelId:l?l.id:'',labelText:l?l.textContent.trim():'',chips:r.querySelectorAll('button').length}:{found:false};};
 return {loop:get('#lpLoopBox > .row:has(#lpSetA)','#lpLoopH'),cues:get('#pcSaved509 > .row','#pcSavedH509')};
});
// Both rows live in the player's local-file panel, which stays hidden until a device file is open.
// The markup is what a screen reader reads once it is shown, so the test unhides that panel to read
// the real accessibility tree instead of only the attributes.
const show=()=>p.evaluate(()=>{const panel=document.getElementById('lpCtl');if(panel)panel.hidden=false;
 document.querySelectorAll('details').forEach(d=>{d.open=true;});});
const before=await read();
for(const [name,row] of [['practice loop',before.loop],['saved cues',before.cues]]){
 assert.ok(row.found,'the '+name+' row is in the page');
 assert.ok(row.chips>=3,'the '+name+' row holds its chips ('+row.chips+')');
 assert.equal(row.role,'group','the '+name+' chip row is a named group ('+JSON.stringify(row)+')');
 assert.equal(row.lb,row.labelId,'the '+name+' group is named by the label above it ('+row.lb+')');
 assert.ok(row.labelText.length>3,'that label has text to name the group with ('+row.labelText+')');
}
await show();
await p.waitForTimeout(400);
const loopSnap=await p.locator('#lpLoopBox > .row:has(#lpSetA)').ariaSnapshot();
assert.ok(/^- group "Local practice loop"/.test(loopSnap),'the loop row reads as a named group ('+loopSnap.split('\n')[0]+')');
assert.ok(loopSnap.includes('Set A'),'its chips are still inside the group ('+loopSnap.split('\n')[0]+')');
const cueSnap=await p.locator('#pcSaved509 > .row').ariaSnapshot();
assert.ok(/^- group "Saved cues for this file"/.test(cueSnap),'the saved-cue row reads as a named group ('+cueSnap.split('\n')[0]+')');
assert.deepEqual(errors,[]);
console.log('PASS the practice loop and saved-cue chip rows are groups named by their own labels');
});
