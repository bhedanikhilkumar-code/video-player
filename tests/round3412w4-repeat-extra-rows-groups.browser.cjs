const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,open,errors})=>{
// Round 3412: four more Repeat-card rows - Loop for, Tempo trainer, Rest between passes, Count-in - put
// their chips straight into a bare container, so a screen reader read "Off", "1 min", "2", "Faster each
// loop" with nothing saying what any of them set. Each chip set is a group named by its own label now.
const reveal=(sel)=>p.evaluate(s=>{let e=document.querySelector(s);while(e&&e!==document.body){if(e.hidden)e.hidden=false;if(e.tagName==='DETAILS')e.open=true;e=e.parentElement;}document.querySelectorAll('details').forEach(d=>{d.open=true;});},sel);
await p.waitForTimeout(900);try{await open();}catch(e){}
await reveal('#abRestChips299');
await p.waitForTimeout(500);
const rows=await p.evaluate(()=>{
 const one=(chipsSel,labSel)=>{const c=document.querySelector(chipsSel),l=document.querySelector(labSel);
  if(!c||!l)return null;
  return {role:c.getAttribute('role')||'',lb:c.getAttribute('aria-labelledby')||'',labId:l.id,
   labelText:l.textContent.trim(),n:c.querySelectorAll('button').length,
   names:[...c.querySelectorAll('button')].map(b=>(b.textContent||'').trim()).slice(0,4),
   named:[...c.querySelectorAll('button')].filter(b=>(b.getAttribute('aria-label')||'').trim()).length};};
 return {loopMin:one('#loopMinChips298','#loopMinLab298'),tempo:one('#tempoChips297','#tempoLab297'),
  rest:one('#abRestChips299','#abRestLab299'),countIn:one('#abCountInChips338','#abCountInLab338')};});
for(const [name,row] of Object.entries(rows)){
 assert.ok(row,name+' row is in the page');
 assert.ok(row.n>=3,name+' holds its chips ('+row.n+')');
 assert.equal(row.named,0,name+' chips carry no names of their own, so the group has to ('+row.named+' named)');
 assert.equal(row.role,'group',name+' chip set is a named group ('+row.role+')');
 assert.equal(row.lb,row.labId,name+' takes its name from its own label ('+row.lb+')');
 assert.ok(row.labelText.length>3,name+' label has text ('+row.labelText+')');
}
for(const [sel,row] of [['#loopMinChips298',rows.loopMin],['#tempoChips297',rows.tempo],['#abRestChips299',rows.rest],['#abCountInChips338',rows.countIn]]){
 const snap=await p.locator(sel).ariaSnapshot();
 assert.ok(/^- group "/.test(snap),sel+' reads as a named group ('+snap.split('\n')[0]+')');
 assert.ok(snap.split('\n')[0].includes(row.labelText.slice(0,12)),sel+' group name is its visible label ('+snap.split('\n')[0]+')');
 assert.ok(snap.includes('button'),sel+' keeps its chips inside the group');
}
assert.deepEqual(errors,[]);
console.log('PASS the Loop for, Tempo, Rest and Count-in chip sets are groups named by their own labels');
});
