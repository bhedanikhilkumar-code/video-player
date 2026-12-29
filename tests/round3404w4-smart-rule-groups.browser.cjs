const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
// Round 3404: the saved smart rules read as a bare row of "Use rule" and "Remove" buttons with nothing
// saying which rule each one acts on. The list is now a group named by its "Saved rules" heading, and
// every rule row is a group named by that rule, so "Use rule" arrives with the rule it uses.
await p.evaluate(()=>{localStorage.setItem('vp-smart.v1',JSON.stringify([
 {name:'Shorts I saved',source:'later',q:'',max:0,rate:0,unfinished:false},
 {name:'Long talks',source:'hist',q:'talk',max:90,rate:0,unfinished:true}]));});
await p.reload({waitUntil:'load'});await p.waitForTimeout(1600);
await p.evaluate(()=>{document.querySelectorAll('details').forEach(d=>{d.open=true;});});
await p.waitForTimeout(400);
const box=await p.evaluate(()=>{
 const b=document.getElementById('smSaved262'),h=document.getElementById('smSavedT262');
 if(!b)return null;
 const rows=[...b.children].map(r=>({role:r.getAttribute('role')||'',lb:r.getAttribute('aria-labelledby')||'',
  name:(r.querySelector('strong')||{}).textContent||'',nameId:(r.querySelector('strong')||{}).id||'',
  chips:[...r.querySelectorAll('button')].map(x=>(x.textContent||'').trim())}));
 return {role:b.getAttribute('role')||'',lb:b.getAttribute('aria-labelledby')||'',
  headId:h?h.id:'',headText:h?h.textContent.trim():'',rows};});
assert.ok(box,'the saved-rules list is on the page');
assert.equal(box.rows.length,2,'both seeded rules are listed ('+box.rows.length+')');
assert.equal(box.role,'group','the saved-rules list is a named group ('+box.role+')');
assert.equal(box.lb,box.headId,'it takes its name from the Saved rules heading ('+box.lb+')');
assert.ok(box.headText.length>3,'that heading has text ('+box.headText+')');
box.rows.forEach(r=>{
 assert.equal(r.role,'group','the rule row for "'+r.name+'" is a group ('+JSON.stringify(r)+')');
 assert.equal(r.lb,r.nameId,'it is named by its own rule title ('+r.lb+')');
 assert.ok(r.chips.includes('Use rule'),'it still holds its Use rule button ('+r.chips.join('/')+')');
});
const snap=await p.locator('#smSaved262').ariaSnapshot();
assert.ok(/^- group "Saved rules"/.test(snap),'the list reads as a group named Saved rules ('+snap.split('\n')[0]+')');
assert.ok(snap.includes('group "Shorts I saved"'),'each rule reads as a group named by the rule ('+snap.split('\n').slice(0,6).join(' | ')+')');
assert.ok(snap.includes('Long talks'),'the second rule is named too');
assert.deepEqual(errors,[]);
console.log('PASS the saved smart rules read as a named list, each rule named by its own title');
});
