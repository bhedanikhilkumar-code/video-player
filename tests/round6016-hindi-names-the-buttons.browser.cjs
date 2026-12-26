// Round 6016 fix (w2): three Hindi and Gujarati lyric messages told the reader to tap "Sync lines"
// or "Auto lyrics" - English button names that do not exist on the page, because those buttons are
// labelled "लाइनें सिंक करें" and "ऑटो लिरिक्स" in Hindi. The share hint said "send" for a WhatsApp
// button that reads "भेजें". The sentences name the buttons the reader can actually see now.
const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
const T=(k)=>p.evaluate((x)=>window.T(x),k);
const K1='Lyrics found - tap Sync lines for exact timing.';
const K2='Load a video first, then tap Auto lyrics.';
const K3='Sync the lyrics first (Auto lyrics or Sync lines).';
const K4='Nothing is sent until you tap send there.';
await p.click('#langBtn');
await p.waitForFunction(()=>document.getElementById('langBtn').getAttribute('aria-busy')==='false',null,{timeout:8000});
await p.waitForTimeout(900);
const hi=[await T(K1),await T(K2),await T(K3),await T(K4)];
for (const v of hi) assert.ok(!/[A-Za-z]{3,}/.test(v.replace(/WhatsApp/g,'')),'no English word in: '+v);
assert.match(hi[0],/लाइनें सिंक करें/,'the sync message names the button as it is labelled, got: '+hi[0]);
assert.match(hi[1],/ऑटो लिरिक्स/,'the auto lyrics message too, got: '+hi[1]);
assert.match(hi[2],/ऑटो लिरिक्स या लाइनें सिंक करें/,'and the third message, got: '+hi[2]);
assert.match(hi[3],/भेजें/,'the WhatsApp hint says भेजें, got: '+hi[3]);
await p.click('#langBtn');
await p.waitForFunction(()=>document.getElementById('langBtn').getAttribute('aria-busy')==='false',null,{timeout:8000});
await p.waitForTimeout(900);
const gu=[await T(K1),await T(K2),await T(K3),await T(K4)];
for (const v of gu) assert.ok(!/[A-Za-z]{3,}/.test(v.replace(/WhatsApp/g,'')),'no English word in Gujarati: '+v);
assert.deepEqual(errors,[]);console.log('PASS the Hindi and Gujarati messages name the buttons the reader can see');});
