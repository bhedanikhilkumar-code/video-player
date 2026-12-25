// Round 6091 fix (w2): letters from the Gurmukhi (Punjabi) script sat inside Hindi and Gujarati
// rows - the Gujarati no-match row read "કંĥਈ મĥਲ਼્યું નહીં", and the Hindi rows for skipping a
// channel's intro, the smart list joining the queue and the shuffled smart list carried ਡ and ਚ.
// A keyboard slip while typing; a reader sees a letter that is not in their script. Found by
// scanning every translated row for letters from another script.
const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p,errors})=>{
const GUR=/[\u0A00-\u0A7F]/;
const toHi=async()=>{await p.click('#langBtn');await p.waitForFunction(()=>document.getElementById('langBtn').getAttribute('aria-busy')==='false',null,{timeout:60000});};
await toHi();
assert.equal(await p.evaluate(()=>document.documentElement.lang),'hi');
for(const [k,want] of [
  ['Skip the first {n} seconds of every video from this channel','छोड़ें'],
  ['Queued the smart list.','चढ़ी'],
  ['Playing the smart list shuffled.','चल रही']]){
  const v=await p.evaluate(x=>window.T(x),k);
  assert.ok(v.includes(want),`${k} reads ${want}: ${v}`);
  assert.doesNotMatch(v,GUR,`${k} carries no Gurmukhi letter: ${v}`);
}
await toHi();
assert.equal(await p.evaluate(()=>document.documentElement.lang),'gu');
const gu=await p.evaluate(()=>window.T('Nothing matches. Include notes is off, so your notes were not searched.'));
assert.match(gu,/કંઈ મળ્યું નહીં/,'the Gujarati no-match row reads કંઈ મળ્યું નહીં: '+gu);
assert.doesNotMatch(gu,GUR,'and carries no Gurmukhi letter');
const smart=await p.evaluate(()=>window.T('Queued the smart list.'));
assert.match(smart,/કતારમાં ચઢી/,'the Gujarati smart-list row reads ચઢી, not the doubled ઢ: '+smart);
assert.deepEqual(errors,[]);
console.log('PASS no translated row carries a letter from the Punjabi script');});
