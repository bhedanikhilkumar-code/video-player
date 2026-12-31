// Round 5980 fix (w2): the Subtitles row has two controls the feature finder never learned about -
// the chip that hides and brings back the loaded captions (5957) and the chip that throws the file
// away (5958). Searching the finder for either name found nothing, while every neighbouring subtitle
// control was there. Both are in the list now, with their names translated.
const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
await p.evaluate(()=>{document.getElementById('controls').hidden=false;});
const openFinder=async()=>{await p.evaluate(()=>{document.activeElement&&document.activeElement.blur&&document.activeElement.blur();});await p.keyboard.press('Control+k');await p.waitForFunction(()=>{const d=document.getElementById('vpPal');return d&&d.open&&document.getElementById('vpPalIn').offsetHeight>0;},null,{timeout:8000});};
const find=async(q)=>{const i=await p.$('#vpPalIn');await i.fill(q);await p.waitForTimeout(400);return p.evaluate(()=>[...document.querySelectorAll('#vpPal .vp-pal-item')].map(d=>d.textContent.replace(/\s+/g,' ').trim()));};
await openFinder();
let rows=await find('remove subtitle file');
assert.ok(rows.some(r=>/Remove subtitle file/.test(r)),'the Remove chip is findable, got: '+JSON.stringify(rows.slice(0,4)));
rows=await find('hide');
assert.ok(rows.some(r=>/Subtitles on or off/.test(r)),'the on/off chip is findable by what it does, got: '+JSON.stringify(rows.slice(0,4)));
await p.keyboard.press('Escape');
await p.waitForTimeout(300);
await p.click('#langBtn');
await p.waitForFunction(()=>document.getElementById('langBtn').getAttribute('aria-busy')==='false',null,{timeout:20000});
await p.waitForTimeout(900);
assert.match(await p.evaluate(()=>window.T('Subtitles on or off')),/सबटाइटल चालू या बंद/,'the new finder name is in Hindi');
await openFinder();
rows=await find('हटाएं');
assert.ok(rows.some(r=>/सबटाइटल फ़ाइल हटाएं/.test(r)),'the Remove row is translated in the finder, got: '+JSON.stringify(rows.slice(0,4)));
rows=await find('चालू');
assert.ok(rows.some(r=>/सबटाइटल चालू या बंद/.test(r)),'the on/off row is translated in the finder, got: '+JSON.stringify(rows.slice(0,6)));
assert.deepEqual(errors,[]);console.log('PASS the feature finder finds the subtitle toggle and the Remove chip');});
