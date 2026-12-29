const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,open,errors})=>{
// Round 3408: the interval trainer's transport chips read "Start", "Skip interval", "Reset" with no name
// of their own, so "Start" said nothing about what it starts. The row is a group named by the card's
// own visible title now, so the reader hears which trainer the buttons drive.
const reveal=(sel)=>p.evaluate(s=>{let e=document.querySelector(s);while(e&&e!==document.body){if(e.hidden)e.hidden=false;if(e.tagName==='DETAILS')e.open=true;e=e.parentElement;}document.querySelectorAll('details').forEach(d=>{d.open=true;});},sel);
await p.waitForTimeout(900);try{await open();}catch(e){}
await reveal('#ivGo419');
await p.waitForTimeout(400);
const row=await p.evaluate(()=>{
 const go=document.getElementById('ivGo419');if(!go)return null;
 const r=go.closest('.row'),card=document.getElementById('intervalCard419');
 const sum=document.getElementById('ivSum419');
 return {role:r.getAttribute('role')||'',lb:r.getAttribute('aria-labelledby')||'',
  sumId:sum?sum.id:'',sumText:sum?sum.textContent.trim():'',
  cardSummary:card&&card.querySelector('summary')?card.querySelector('summary').textContent.trim():'',
  chips:[...r.querySelectorAll('button')].map(b=>({t:(b.textContent||'').trim(),al:(b.getAttribute('aria-label')||'').trim()}))};});
assert.ok(row,'the interval trainer row is in the page');
assert.ok(row.chips.length>=3,'it holds its transport chips ('+row.chips.length+')');
assert.ok(row.chips.every(c=>!c.al),'none of those chips names itself, so the row has to ('+JSON.stringify(row.chips)+')');
assert.ok(row.cardSummary.length>3,'the card shows a title to name the row with ('+row.cardSummary+')');
assert.equal(row.role,'group','the interval trainer row is a named group ('+row.role+')');
assert.equal(row.lb,row.sumId,'it takes its name from the card title ('+row.lb+')');
const snap=await p.locator('#ivGo419').locator('xpath=ancestor::div[contains(@class,"row")][1]').ariaSnapshot();
assert.ok(new RegExp('^- group "'+row.cardSummary.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'"').test(snap),
 'the row reads as a group named '+row.cardSummary+' ('+snap.split('\n')[0]+')');
assert.ok(snap.includes('Start')&&snap.includes('Reset'),'its chips stay inside the named group ('+snap.split('\n').slice(0,4).join(' | ')+')');
assert.deepEqual(errors,[]);
console.log('PASS the interval trainer transport row is a group named by the card title');
});
