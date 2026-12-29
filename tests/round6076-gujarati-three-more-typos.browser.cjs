// Round 6076 fix (w2): three more Gujarati rows from the one-letter-away scan. The Watch later row said
// "પછી જોના" where the app calls that list "પછી જુઓ" (Hindi says "बाद में देखें"), the cinema row said
// "સિનેમા લુખ" for લુક, and one row spelled volume "વોલ્યૂમ" while the rest of the app writes વોલ્યુમ.
const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p,errors})=>{
for(const want of ['hi','gu']){await p.click('#langBtn');await p.waitForFunction(()=>document.getElementById('langBtn').getAttribute('aria-busy')==='false',null,{timeout:60000});assert.equal(await p.evaluate(()=>document.documentElement.lang),want);}
const t=await p.evaluate(()=>['Add Watch later videos rated 4 or 5 stars to the queue, best first','Black bars slide in at the top and bottom for a cinema look.','Volume and sound'].map(k=>window.T(k)));
assert.match(t[0],/પછી જુઓમાં/,'the Watch later row names the list the app calls પછી જુઓ');
assert.doesNotMatch(t[0],/જોના/,'and no longer says જોના');
assert.match(t[1],/સિનેમા લુક/,'the cinema row says લુક');
assert.doesNotMatch(t[1],/લુખ/,'not લુખ');
assert.match(t[2],/વોલ્યુમ/,`volume is spelled the way the rest of the app spells it: ${t[2]}`);
assert.doesNotMatch(t[2],/વોલ્યૂમ/,'not the variant');
assert.deepEqual(errors,[]);
console.log('PASS three Gujarati rows now use the words the rest of the app uses');});
