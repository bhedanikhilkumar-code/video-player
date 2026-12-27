const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,open,errors})=>{
// Round 3410: the A-B fine-tune line packed three separate sets into one flex row - the A/B nudges, the
// loop shift and the loop length - so a screen reader read ten chips as one run, and the bare "-1s",
// "½" and "2x" chips said nothing about what they changed. Each set is its own named group now.
const reveal=(sel)=>p.evaluate(s=>{let e=document.querySelector(s);while(e&&e!==document.body){if(e.hidden)e.hidden=false;if(e.tagName==='DETAILS')e.open=true;e=e.parentElement;}document.querySelectorAll('details').forEach(d=>{d.open=true;});},sel);
await p.waitForTimeout(900);try{await open();}catch(e){}
await reveal('#abAmBtn');
await p.waitForTimeout(400);
const read=()=>p.evaluate(()=>{
 const row=document.getElementById('abNudgeRow');if(!row)return null;
 const sets=[...row.querySelectorAll('[role="group"]')].map(g=>{
  const l=document.getElementById(g.getAttribute('aria-labelledby')||'');
  return {lb:g.getAttribute('aria-labelledby')||'',name:l?l.textContent.trim():'',
   chips:[...g.querySelectorAll('button')].map(b=>b.id)};});
 const loose=[...row.querySelectorAll(':scope > button')].map(b=>b.id);
 return {sets,loose,chipsInRow:row.querySelectorAll('button').length,
  rowH:Math.round(row.getBoundingClientRect().height)};});
const before=await read();
assert.ok(before,'the fine-tune row is in the page');
assert.equal(before.sets.length,3,'the row holds three groups ('+before.sets.length+')');
assert.deepEqual(before.loose,[],'no chip is left outside a group ('+JSON.stringify(before.loose)+')');
const want=[['abNudgeLab',['abAmBtn','abApBtn','abBmBtn','abBpBtn']],
 ['abShiftLab',['abShiftMBtn','abShiftPBtn']],['abScaleLab',['abHalfBtn','abDoubleBtn']]];
want.forEach(([lab,ids])=>{
 const set=before.sets.find(s=>s.lb===lab);
 assert.ok(set,'the group named by '+lab+' exists');
 assert.ok(set.name.length>3,'it has the visible label as its name ('+set.name+')');
 assert.deepEqual(set.chips.sort(),ids.sort(),'it holds exactly its own chips ('+JSON.stringify(set.chips)+')');
});
const snap=await p.locator('#abNudgeRow').ariaSnapshot();
['Fine-tune','Shift loop','Loop length'].forEach(n=>{
 assert.ok(snap.includes('group "'+n),'the tree shows a group named '+n+' ('+snap.split('\n').slice(0,3).join(' | ')+')');
});
// The whole page is wider than the viewport while every card is force-opened, so the check that
// matters here is the row itself: its three sets wrap inside their own box instead of pushing out.
for(const w of [390,320]){
 await p.setViewportSize({width:w,height:844});await p.waitForTimeout(350);
 const fit=await p.evaluate(()=>{const r=document.getElementById('abNudgeRow');
  return r?{over:r.scrollWidth-r.clientWidth,w:Math.round(r.clientWidth)}:null;});
 assert.ok(fit&&fit.w>0,'the row is laid out at '+w+'px ('+JSON.stringify(fit)+')');
 assert.ok(fit.over<=1,'its three sets wrap inside the row at '+w+'px (overflow '+fit.over+'px)');
}
assert.deepEqual(errors,[]);
console.log('PASS the A-B fine-tune row splits into three named groups and still fits the screen');
});
