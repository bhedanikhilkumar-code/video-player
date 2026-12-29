const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,open,errors})=>{
// Round 3409: the Subtitles control row was not a named group, and inside it the two half-second chips
// were the only ones with no name - they read as bare "-0.5s" and "+0.5s", numbers with nothing saying
// what they move, next to siblings that already said "Subtitles 5 seconds earlier". Both fixed with
// strings the app already had.
const reveal=(sel)=>p.evaluate(s=>{let e=document.querySelector(s);while(e&&e!==document.body){if(e.hidden)e.hidden=false;if(e.tagName==='DETAILS')e.open=true;e=e.parentElement;}document.querySelectorAll('details').forEach(d=>{d.open=true;});},sel);
await p.waitForTimeout(900);try{await open();}catch(e){}
await reveal('#sub314Row');
await p.waitForTimeout(400);
const row=await p.evaluate(()=>{
 const r=document.getElementById('sub314Row'),h=document.getElementById('subsH3');
 if(!r)return null;
 return {role:r.getAttribute('role')||'',lb:r.getAttribute('aria-labelledby')||'',
  headId:h?h.id:'',headText:h?h.textContent.trim():'',
  chips:[...r.querySelectorAll('button')].map(b=>({id:b.id,t:(b.textContent||'').trim().slice(0,18),
   al:(b.getAttribute('aria-label')||'').trim()}))};});
assert.ok(row,'the subtitles control row is in the page');
assert.ok(row.chips.length>=8,'it holds its chips ('+row.chips.length+')');
assert.equal(row.role,'group','the subtitles row is a named group ('+row.role+')');
assert.equal(row.lb,row.headId,'it takes its name from the Subtitles heading ('+row.lb+')');
assert.ok(row.headText.length>3,'that heading has text ('+row.headText+')');
const back=row.chips.find(c=>c.id==='subBack314'),fwd=row.chips.find(c=>c.id==='subFwd314');
assert.ok(back&&fwd,'both half-second chips are there');
assert.ok(/earlier/.test(back.al),'the -0.5s chip says what it moves ('+JSON.stringify(back)+')');
assert.ok(/later/.test(fwd.al),'the +0.5s chip says what it moves ('+JSON.stringify(fwd)+')');
assert.ok(back.al.includes('0.5')&&fwd.al.includes('0.5'),'and both name the half second ('+back.al+' / '+fwd.al+')');
const snap=await p.locator('#sub314Row').ariaSnapshot();
assert.ok(/^- group "Subtitles"/.test(snap),'the row reads as a group named Subtitles ('+snap.split('\n')[0]+')');
assert.ok(snap.includes('Own subtitle file'),'its chips stay inside the named group ('+snap.split('\n').slice(0,3).join(' | ')+')');
assert.deepEqual(errors,[]);
console.log('PASS the subtitles control row is a named group and both half-second chips say what they move');
});
