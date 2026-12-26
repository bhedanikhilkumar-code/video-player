// Round 6104 fix (w2): "Back button returns to the previous video" and "Previous restarts the video
// first" only act on a video opened from a link - both are gated on the playing link's id - so with a
// file open from this device they did nothing while the label promised something. The labels say
// "with a link open" now, visible text and accessible name, in English, Hindi and Gujarati.
const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p,errors})=>{
const t=async id=>p.evaluate(i=>{const e=document.getElementById(i);return e?e.textContent.replace(/\s+/g,' ').trim():null;},id);
const aria=async id=>p.evaluate(i=>{const e=document.getElementById(i);return e?e.getAttribute('aria-label'):null;},id);
assert.equal(await t('backNavT'),'Back button returns to the previous video (with a link open)');
assert.equal(await t('smartPrevT'),'Previous restarts the video first (with a link open)');
assert.match(await aria('smartPrevChk'),/^Previous restarts the video first \(with a link open\)\./, 'the accessible name says it too');
await p.click('#langBtn');   // English -> Hindi
await p.waitForFunction(()=>document.getElementById('langBtn').getAttribute('aria-busy')==='false',null,{timeout:60000});
assert.equal(await p.evaluate(()=>document.documentElement.lang),'hi');
assert.match(await t('backNavT'),/\(लिंक खुला होने पर\)$/);
assert.match(await t('smartPrevT'),/\(लिंक खुला होने पर\)$/);
await p.click('#langBtn');   // Hindi -> Gujarati
await p.waitForFunction(()=>document.getElementById('langBtn').getAttribute('aria-busy')==='false',null,{timeout:60000});
assert.equal(await p.evaluate(()=>document.documentElement.lang),'gu');
assert.match(await t('backNavT'),/\(લિંક ખુલ્લી હોય ત્યારે\)$/);
assert.match(await t('smartPrevT'),/\(લિંક ખુલ્લી હોય ત્યારે\)$/);
assert.doesNotMatch(await t('autoPauseT'),/લિંક/,'a label that works for both is not qualified');
assert.deepEqual(errors,[]);
console.log('PASS the two link-only settings labels say which video they act on, in all three languages');});
