// Round 6097 fix (w2): the local player's loop and practice-drill card was built without translation
// rows, so T() fell back to English for every label in it - the drill card read "Practice ladder:",
// "Restart drill", "Halve" and "Double" inside an otherwise translated page. The rows exist now, and
// this checks the labels the card actually renders, not just that the table has a key.
const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p,errors})=>{
const txt=async id=>p.evaluate(i=>{const e=document.getElementById(i);return e?e.textContent.trim():null;},id);
await p.click('#langBtn');   // English -> Hindi
await p.waitForFunction(()=>document.getElementById('langBtn').getAttribute('aria-busy')==='false',null,{timeout:60000});
assert.equal(await p.evaluate(()=>document.documentElement.lang),'hi');
await p.reload({waitUntil:'load'}); await p.waitForTimeout(1500);   // the card is built at load time
assert.equal(await txt('lpLadderLab7554'),'अभ्यास लैडर:');
assert.equal(await txt('lpJumpA7555'),'A पर जाएं');
assert.equal(await txt('lpJumpB7555'),'B पर जाएं');
assert.equal(await txt('lpRestartDrill7556'),'ड्रिल फिर शुरू करें');
assert.equal(await txt('lpTrimLab7558'),'ट्रिम:');
assert.equal(await txt('lpLoopSizeLab7562'),'लूप का आकार:');
const chipsHi=await p.evaluate(()=>['here','half','double'].map(k=>{const e=document.querySelector('[data-size="'+k+'"]');return e?e.textContent.trim():null;}));
assert.deepEqual(chipsHi,['यहीं आधा करें','आधा','दोगुना'],'the size chips: '+JSON.stringify(chipsHi));
await p.click('#langBtn');   // Hindi -> Gujarati
await p.waitForFunction(()=>document.getElementById('langBtn').getAttribute('aria-busy')==='false',null,{timeout:60000});
assert.equal(await p.evaluate(()=>document.documentElement.lang),'gu');
await p.reload({waitUntil:'load'}); await p.waitForTimeout(1500);
assert.equal(await txt('lpLadderLab7554'),'પ્રેક્ટિસ લેડર:');
assert.equal(await txt('lpRestartDrill7556'),'ડ્રિલ ફરી શરૂ કરો');
assert.deepEqual(errors,[]);
console.log('PASS the drill card labels follow the language on the card itself');});
