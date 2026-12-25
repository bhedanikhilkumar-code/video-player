// Round 6011 fix (w2): the playlist-overflow message is built from two keys - one carries the
// leading space, one does not - and only the spaced one had a translation row, so the Hindi and
// Gujarati sentence ended in English ("... - बाकी 3 were left out."). Both keys read now.
const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
await p.click('#langBtn');
await p.waitForFunction(()=>document.getElementById('langBtn').getAttribute('aria-busy')==='false',null,{timeout:8000});
await p.waitForTimeout(900);
const tail=await p.evaluate(()=>window.T('were left out.'));
assert.equal(tail,'छोड़ दिए गए.','the tail of the sentence is Hindi, got: '+tail);
const whole=await p.evaluate(()=>window.T('A playlist holds up to 50 videos - the other ')+3+window.T('were left out.'));
assert.ok(/बाकी/.test(whole)&&/छोड़ दिए गए/.test(whole),'the whole sentence reads Hindi, got: '+whole);
assert.ok(!/[A-Za-z]{3,}/.test(whole),'and no English word is left in it, got: '+whole);
assert.deepEqual(errors,[]);console.log('PASS the playlist overflow sentence reads Hindi end to end');});
