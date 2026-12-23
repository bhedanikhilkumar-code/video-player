// Round 6018 fix (w2): the FAQ answer about folding sections told the reader to look in "Settings"
// while that section's own heading is "सेटिंग" in Hindi and "સેટિંગ" in Gujarati. A reader was
// pointed at a word that is not on their screen.
const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
const txt=()=>p.evaluate(()=>{const e=document.getElementById('faq8a');return e?e.textContent:'';});
await p.click('#langBtn');
await p.waitForFunction(()=>document.getElementById('langBtn').getAttribute('aria-busy')==='false',null,{timeout:8000});
await p.waitForTimeout(900);
await p.evaluate(()=>{document.querySelectorAll('section.sec-collapsed').forEach(s=>{if(window.vpExpandSection)window.vpExpandSection(s.id);else s.classList.remove('sec-collapsed');});});
assert.match(await txt(),/सेटिंग में/,'the Hindi answer names the section as it is labelled, got: '+await txt());
assert.ok(!/Settings/.test(await txt()),'and no English name is left');
await p.click('#langBtn');
await p.waitForFunction(()=>document.getElementById('langBtn').getAttribute('aria-busy')==='false',null,{timeout:8000});
await p.waitForTimeout(900);
await p.evaluate(()=>{document.querySelectorAll('section.sec-collapsed').forEach(s=>{if(window.vpExpandSection)window.vpExpandSection(s.id);else s.classList.remove('sec-collapsed');});});
assert.match(await txt(),/સેટિંગમાં/,'the Gujarati answer too, got: '+await txt());
assert.ok(!/Settings/.test(await txt()),'and no English name is left there either');
assert.deepEqual(errors,[]);console.log('PASS the FAQ names the settings section in the reader\'s language');});
