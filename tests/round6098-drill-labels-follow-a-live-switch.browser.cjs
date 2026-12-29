// Round 6098 fix (w2): round 7599 hooked the loop/drill card up to the relang job, but three things
// were still written once when the card was built - the "Step up every" and "passes" labels beside the
// hold chips, and the halve/double chips' text and accessible names. A language switch left them in the
// old language while the rest of the card repainted, with no reload in sight.
const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p,errors})=>{
const txt=async id=>p.evaluate(i=>{const e=document.getElementById(i);return e?e.textContent.trim():null;},id);
const chips=async()=>p.evaluate(()=>['here','half','double'].map(k=>{const e=document.querySelector('[data-size="'+k+'"]');return e?[e.textContent.trim(),e.getAttribute('aria-label')]:null;}));
await p.click('#langBtn');   // English -> Hindi, no reload
await p.waitForFunction(()=>document.getElementById('langBtn').getAttribute('aria-busy')==='false',null,{timeout:60000});
assert.equal(await p.evaluate(()=>document.documentElement.lang),'hi');
assert.equal(await txt('lpLadderHoldLab7559'),'हर इतने मिनट पर बढ़ाएं');
assert.equal(await txt('lpLadderPassLab7559'),'बार');
assert.deepEqual(await chips(),[['यहीं आधा करें','प्लेहेड पर आधा करें'],['आधा','लूप आधा करें'],['दोगुना','लूप दोगुना करें']]);
const hold=await p.evaluate(()=>{const c=document.querySelector('[data-hold="1"]');return c?c.getAttribute('aria-label'):null;});
assert.equal(hold,'हर इतने मिनट पर बढ़ाएं 1 बार','a hold chip keeps its accessible name in the language on screen');
await p.click('#langBtn');   // Hindi -> Gujarati, still no reload
await p.waitForFunction(()=>document.getElementById('langBtn').getAttribute('aria-busy')==='false',null,{timeout:60000});
assert.equal(await p.evaluate(()=>document.documentElement.lang),'gu');
assert.equal(await txt('lpLadderHoldLab7559'),'દર આટલી મિનિટે વધારો');
assert.equal(await txt('lpLadderPassLab7559'),'વાર');
assert.deepEqual((await chips())[2],['બમણું','લૂપ બમણું કરો']);
assert.deepEqual(errors,[]);
console.log('PASS the drill card repaints on a live language switch');});
