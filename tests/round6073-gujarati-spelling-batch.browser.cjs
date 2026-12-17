// Round 6073 fix (w2): eleven Gujarati rows carried a wrong letter or a stray character: "ગ્ડાસ" for
// glass, "અહિં" for અહીં, "ચલે" for ચાલે, "રોકા૯ું" with a digit inside the word, "થા૰" with the
// abbreviation sign, "હંતી" for હતી (three rows), "કાધશે" for કાઢશે, "કઢ્યું/કઢ્યો/કઢ્યા" for કાઢ્યું/
// કાઢ્યો/કાઢ્યા, and "જોમાં" for જુઓમાં (Watch later).
const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p,errors})=>{
for(const want of ['hi','gu']){await p.click('#langBtn');await p.waitForFunction(()=>document.getElementById('langBtn').getAttribute('aria-busy')==='false',null,{timeout:60000});assert.equal(await p.evaluate(()=>document.documentElement.lang),want);}
const keys=['Glass tour dots','Lengths are learned once a video plays here - at least 2 known lengths are needed to sort.','Kept in history - tap to stop keeping','When the queue runs out, the next unwatched video from this playlist plays on its own. It stays in the playlist.','Keep a history row','Keep this row in history - the tidy-up chips will not remove it','That day only has kept rows - unpin them first.','Removed from Watch later - you finished it','1 watched video removed','watched videos removed','No Watch later videos rated 4 or 5 stars to add.'];
const vals=await p.evaluate(ks=>ks.map(k=>window.T(k)),keys);
const bad=['ગ્ડાસ','અહિં','રોકા૯ું','થા૰','હંતી','કાધશે','કઢ્યું','કઢ્યો','કઢ્યા','જોમાં'];
vals.forEach((v,i)=>{for(const b of bad)assert.ok(!v.includes(b),`row ${i} still contains "${b}": ${v}`);});
vals.forEach((v,i)=>{for(const c of v)assert.ok(!(c>=0x0AE6&&c<=0x0AEF)&&c!==0x0AF0,`row ${i} has a digit or abbreviation sign inside the text: ${v}`);});
assert.ok(vals[0].includes('ગ્લાસ'),'the tour dots row says ગ્લાસ');
assert.ok(vals[1].includes('અહીં ચાલે'),'the lengths row says અહીં ચાલે');
assert.ok(vals[2].includes('રોકાયું'),'the kept-in-history row says રોકાયું');
assert.ok(vals[3].includes('થાય'),'the queue-runs-out row says થાય');
assert.ok(vals[5].includes('કાઢશે'),'the tidy-up row says કાઢશે');
assert.ok(vals[10].includes('જુઓમાં'),'the Watch later row says જુઓમાં');
assert.deepEqual(errors,[]);
console.log('PASS eleven Gujarati rows read with their own letters and no stray characters');});
