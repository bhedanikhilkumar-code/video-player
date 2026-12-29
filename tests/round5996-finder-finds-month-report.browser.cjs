// Round 5996 new (w2): the Month report chip beside the watch-stats spreadsheet export was never in
// the Ctrl+K finder, so searching for it by name found nothing. It is listed now with the words people
// would search, and its name is already translated, so the row follows the language.
const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
await p.evaluate(()=>{document.getElementById('controls').hidden=false;});
const openFinder=async()=>{await p.evaluate(()=>{document.activeElement&&document.activeElement.blur&&document.activeElement.blur();});await p.keyboard.press('Control+k');await p.waitForFunction(()=>{const d=document.getElementById('vpPal');return d&&d.open&&document.getElementById('vpPalIn').offsetHeight>0;},null,{timeout:8000});};
const find=async(q)=>{const i=await p.$('#vpPalIn');await i.fill(q);await p.waitForTimeout(400);return p.evaluate(()=>[...document.querySelectorAll('#vpPal .vp-pal-item')].map(d=>d.textContent.replace(/\s+/g,' ').trim()));};
await openFinder();
let rows=await find('month report');
assert.ok(rows.some(r=>/Month report/.test(r)),'the Month report chip is findable by name, got: '+JSON.stringify(rows.slice(0,4)));
rows=await find('best day');
assert.ok(rows.some(r=>/Month report/.test(r)),'and by what it contains, got: '+JSON.stringify(rows.slice(0,4)));
await p.keyboard.press('Escape');
await p.waitForTimeout(300);
await p.click('#langBtn');
await p.waitForFunction(()=>document.getElementById('langBtn').getAttribute('aria-busy')==='false',null,{timeout:20000});
await p.waitForTimeout(900);
const hiName=await p.evaluate(()=>window.T('Month report'));
assert.match(String(hiName),/महीने की रिपोर्ट/,'the name is already translated, got: '+hiName);
await openFinder();
rows=await find('महीने की रिपोर्ट');
assert.ok(rows.some(r=>/महीने की रिपोर्ट/.test(r)),'the row is found and translated in Hindi, got: '+JSON.stringify(rows.slice(0,4)));
assert.deepEqual(errors,[]);console.log('PASS the feature finder finds the Month report');});
