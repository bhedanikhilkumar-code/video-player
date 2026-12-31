// Round 6015 fix (w2): a handful of Hindi and Gujarati sentences kept an English word inside them -
// "space", "request", "error", "reduced motion", "contrast", "Recall cards", "playback error" and
// "QR code" - so a reader got English in the middle of a translated sentence. The words are the
// app's own Hindi and Gujarati now.
const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
const txt=(id)=>p.evaluate((i)=>{const e=document.getElementById(i);return e?e.textContent:'';},id);
const expand=()=>p.evaluate(()=>{document.querySelectorAll('section.sec-collapsed').forEach(s=>{if(window.vpExpandSection)window.vpExpandSection(s.id);else s.classList.remove('sec-collapsed');});document.querySelectorAll('details:not([open])').forEach(d=>{d.open=true;});});
const T=(k)=>p.evaluate((x)=>window.T(x),k);
await p.click('#langBtn');
await p.waitForFunction(()=>document.getElementById('langBtn').getAttribute('aria-busy')==='false',null,{timeout:8000});
await p.waitForTimeout(900);
await expand();
assert.match(await txt('tipsP1'),/स्पेस/,'the queue tip says स्पेस, got: '+await txt('tipsP1'));
assert.ok(!/[A-Za-z]{4,}/.test(await txt('tipsP1').then(t=>t.replace(/YouTube|https?:\/\/\S+/g,''))),'and no English word is left in it');
assert.match(await txt('a11yHint'),/कम गति और कंट्रास्ट/,'the accessibility hint is Hindi, got: '+await txt('a11yHint'));
assert.match(await txt('rpHint'),/आखिरी त्रुटि/,'the report hint is Hindi, got: '+await txt('rpHint'));
assert.match(await txt('faq3a'),/पहला अनुरोध/,'the download answer is Hindi, got: '+await txt('faq3a'));
assert.match(await T('Choose a transcript line and the exact word or phrase to hide. The first match becomes a blank. Preview before saving to Recall cards. Source text must fit 300 characters.'),/याद करने के कार्ड में सेव/,'the cloze hint names the cards in Hindi');
assert.match(await T('Your browser could not decode this video (HTML5 playback error). Reloading the page usually fixes it.'),/प्लेबैक त्रुटि/,'the decode message is Hindi');
assert.match(await T('QR code for this video at '),/QR कोड/,'and the QR line says कोड');
await p.click('#langBtn');
await p.waitForFunction(()=>document.getElementById('langBtn').getAttribute('aria-busy')==='false',null,{timeout:8000});
await p.waitForTimeout(900);
assert.match(await txt('a11yHint'),/ઓછી ગતિ અને કોન્ટ્રાસ્ટ/,'the Gujarati hint too, got: '+await txt('a11yHint'));
assert.match(await txt('rpHint'),/છેલ્લી ભૂલ/,'and the Gujarati report hint, got: '+await txt('rpHint'));
assert.match(await txt('faq3a'),/પહેલી વિનંતી/,'and the Gujarati download answer, got: '+await txt('faq3a'));
assert.deepEqual(errors,[]);console.log('PASS no English words are left inside these Hindi and Gujarati sentences');});
