// Round 6072 fix (w2): two translations carried letters from the other language. The Gujarati of
// "Clear the scope and search every list" had a Devanagari vowel sign inside "બધી" (U+0940 instead of
// U+0AC0), and the Hindi of "Jump to this timed note" had the Gujarati "પર" instead of "पर". Both
// render as the wrong glyph, and a reader sees it at once.
const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p,errors})=>{
const dev=c=>c>=0x0900&&c<=0x097F, guj=c=>c>=0x0A80&&c<=0x0AFF;
await p.click('#langBtn'); // en -> hi
await p.waitForFunction(()=>document.getElementById('langBtn').getAttribute('aria-busy')==='false',null,{timeout:60000});
assert.equal(await p.evaluate(()=>document.documentElement.lang),'hi');
const hi=await p.evaluate(()=>window.T('Jump to this timed note'));
assert.equal(hi,'इस टाइम वाले नोट पर जाएं','the Hindi row says "पर", not the Gujarati "પર"');
assert.equal([...hi].some(c=>guj(c.codePointAt(0))),false,'and holds no Gujarati letter');
await p.click('#langBtn'); // hi -> gu
await p.waitForFunction(()=>document.getElementById('langBtn').getAttribute('aria-busy')==='false',null,{timeout:60000});
assert.equal(await p.evaluate(()=>document.documentElement.lang),'gu');
const gu=await p.evaluate(()=>window.T('Clear the scope and search every list'));
assert.equal(gu,'સીમા હટાવીને બધી યાદીમાં શોધો','the Gujarati row is spelled in Gujarati letters throughout');
assert.equal([...gu].some(c=>dev(c.codePointAt(0))),false,'and holds no Devanagari letter');
assert.deepEqual(errors,[]);
console.log('PASS neither translated row carries a letter from the other language');});
