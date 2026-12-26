// Round 6000 new (w2): the subtitle timing row - the chips that shift a subtitle earlier or later, the
// readout, Reset and Save synced subtitles - was not in the Ctrl+K finder at all. Searching "subtitle
// timing" or "out of sync" found nothing, though F6 to F9 do the same work from the keyboard. It is
// listed now under the row's own label, so no new string was needed.
const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
await p.evaluate(()=>{document.getElementById('controls').hidden=false;});
const openFinder=async()=>{await p.evaluate(()=>{document.activeElement&&document.activeElement.blur&&document.activeElement.blur();});await p.keyboard.press('Control+k');await p.waitForFunction(()=>{const d=document.getElementById('vpPal');return d&&d.open&&document.getElementById('vpPalIn').offsetHeight>0;},null,{timeout:8000});};
const find=async(q)=>{const i=await p.$('#vpPalIn');await i.fill(q);await p.waitForTimeout(400);return p.evaluate(()=>[...document.querySelectorAll('#vpPal .vp-pal-item')].map(d=>d.textContent.replace(/\s+/g,' ').trim()));};
await openFinder();
let rows=await find('subtitle timing');
assert.ok(rows.some(r=>/Subtitle sync \(timing\)/.test(r)),'the timing row is findable by name, got: '+JSON.stringify(rows.slice(0,4)));
rows=await find('out of sync');
assert.ok(rows.some(r=>/Subtitle sync \(timing\)/.test(r)),'and by what it is for, got: '+JSON.stringify(rows.slice(0,4)));
await p.keyboard.press('Escape');
await p.waitForTimeout(300);
await p.click('#langBtn');
await p.waitForFunction(()=>document.getElementById('langBtn').getAttribute('aria-busy')==='false',null,{timeout:20000});
await p.waitForTimeout(900);
const hiName=await p.evaluate(()=>window.T('Subtitle sync (timing)'));
assert.match(String(hiName),/सबटाइटल सिंक \(समय\)/,'the row label is already translated, got: '+hiName);
await openFinder();
rows=await find('सबटाइटल सिंक');
assert.ok(rows.some(r=>/सबटाइटल सिंक \(समय\)/.test(r)),'the row is found and translated in Hindi, got: '+JSON.stringify(rows.slice(0,4)));
assert.deepEqual(errors,[]);console.log('PASS the feature finder finds the subtitle timing row');});
