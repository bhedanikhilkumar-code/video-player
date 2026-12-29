// Round 6077 fix (w2): four Gujarati rows carry the wrong word or a broken character.
// "Keep the passphrase safe" said "પાસફ્રેઝ સાંભળીને રાખો" - listen to it, not keep it safe; the
// {max}-character row ended on the Gujarati abbreviation sign ૰ instead of a full stop; the pack row
// said "શે૰" and the watched row "જો૰લું", both with the abbreviation sign standing where a letter belongs.
const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p,errors})=>{
for(const want of ['hi','gu']){await p.click('#langBtn');await p.waitForFunction(()=>document.getElementById('langBtn').getAttribute('aria-busy')==='false',null,{timeout:60000});assert.equal(await p.evaluate(()=>document.documentElement.lang),want);}
const t=await p.evaluate(()=>['Locked backup saved ({name}). Keep the passphrase safe - there is no way back without it.','Pasted text was longer than the {max}-character limit - the end was cut off.','Share a pack','Mark watched up to here'].map(k=>window.T(k)));
assert.match(t[0],/સાચવીને રાખો/,'keep the passphrase safe asks the user to keep it, not to listen to it');
assert.doesNotMatch(t[0],/સાંભળીને/,'no સાંભળીને (listen) in the passphrase warning');
assert.doesNotMatch(t[1],/\u0ae4/,'the character-limit row ends on a full stop, not the abbreviation sign');
assert.match(t[1],/કાપી લીધો\.$/,'and the sentence closes with a full stop');
assert.equal(t[2],'પેક શેર કરો','Share a pack says શેર');
assert.match(t[3],/જોયેલું/,'Mark watched up to here says જોયેલું');
for(const s of t)assert.doesNotMatch(s,/\u0ae4|\u0af0/,'no row keeps the abbreviation sign where a letter or full stop belongs');
assert.deepEqual(errors,[]);
console.log('PASS four Gujarati rows: keep-safe says keep, and no stray abbreviation signs');});
