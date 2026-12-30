// Round 6053 fix (w2): round 5975 taught the shortcut finder to match a row by its English words
// while the page is in Hindi or Gujarati. The Ctrl+K row is built by the search palette after the
// language pass, so it was the one row without those English words - typing "search everything"
// in Hindi or Gujarati answered "No shortcut matches that" while the row sat in the list.
const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p,errors})=>{
const ask=async(word)=>p.evaluate(w=>{
  document.getElementById('help').classList.remove('sec-collapsed');
  const inp=document.getElementById('scFind');
  inp.value=w; inp.dispatchEvent(new Event('input',{bubbles:true}));
  const vis=[...document.querySelectorAll('#scBox ul li')].filter(li=>!li.hidden).map(li=>li.textContent.replace(/\s+/g,' ').trim());
  return {vis, empty:!document.getElementById('scFindEmpty').hidden};
},word);
const cyc=async()=>{await p.evaluate(()=>document.getElementById('langBtn').click());
  await p.waitForFunction(()=>document.getElementById('langBtn').getAttribute('aria-busy')==='false',null,{timeout:15000});
  await p.waitForTimeout(900);};
let r=await ask('search everything');
assert.equal(r.vis.length,1,'English finds the Ctrl+K row, got: '+JSON.stringify(r));
assert.match(r.vis[0],/Ctrl\+K/,'and it is the Ctrl+K row');
await cyc();
assert.equal(await p.evaluate(()=>document.documentElement.lang),'hi','switched to Hindi');
r=await ask('search everything');
assert.equal(r.empty,false,'Hindi does not say nothing matches');
assert.equal(r.vis.length,1,'Hindi finds the Ctrl+K row by its English words, got: '+JSON.stringify(r));
assert.match(r.vis[0],/Ctrl\+K/,'and it is still the Ctrl+K row');
await cyc();
assert.equal(await p.evaluate(()=>document.documentElement.lang),'gu','switched to Gujarati');
r=await ask('search everything');
assert.equal(r.empty,false,'Gujarati does not say nothing matches');
assert.equal(r.vis.length,1,'Gujarati finds the Ctrl+K row by its English words, got: '+JSON.stringify(r));
assert.match(r.vis[0],/Ctrl\+K/,'and it is still the Ctrl+K row');
assert.deepEqual(errors,[]);console.log('PASS the help finder finds the Ctrl+K row by its English words in all three languages');});
