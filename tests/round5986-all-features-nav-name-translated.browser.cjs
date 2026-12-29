// Round 5986 fix (w2): the feature menu's spoken name stayed "All features" on Hindi and Gujarati. The
// translation row existed but pointed at "nav.feat-nav", and the element that carries the words is the
// nav inside the band (the band is a div), so the selector matched nothing and nothing was translated.
const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
const label=()=>p.evaluate(()=>document.getElementById('featNav').getAttribute('aria-label'));
assert.equal(await p.evaluate(()=>!!document.querySelector('nav.feat-nav')),false,'the old selector matches nothing on the page');
assert.equal(await label(),'All features','the menu starts in English');
await p.click('#langBtn');
await p.waitForFunction(()=>document.getElementById('langBtn').getAttribute('aria-busy')==='false',null,{timeout:20000});
await p.waitForTimeout(900);
assert.match(String(await label()),/सभी सुविधाएं/,'the menu name is Hindi, got: '+await label());
await p.click('#langBtn');
await p.waitForFunction(()=>document.getElementById('langBtn').getAttribute('aria-busy')==='false',null,{timeout:20000});
await p.waitForTimeout(900);
assert.match(String(await label()),/બધી સુવિધાઓ/,'the menu name is Gujarati, got: '+await label());
assert.deepEqual(errors,[]);console.log('PASS the feature menu name follows the language');});
