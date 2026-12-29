// Round 6009 fix (w2): Hindi and Gujarati are written with or without the chandrabindu and the
// nukta, so a reader who types "आँकड़े" must find the same rows as one who types "आंकड़े". The
// finder compared raw text before this, and the chandrabindu spelling found nothing at all.
const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
const q=async(s)=>{await p.fill('#vpPalIn',s);await p.waitForTimeout(400);return p.evaluate(()=>[...document.querySelectorAll('.vp-pal-item')].map(e=>e.textContent.trim()));};
await p.click('#langBtn');
await p.waitForFunction(()=>document.getElementById('langBtn').getAttribute('aria-busy')==='false',null,{timeout:8000});
await p.waitForTimeout(900);
await p.keyboard.press('Control+k');await p.waitForTimeout(500);
const plain=await q('आंकड़े');
assert.ok(plain.length>0,'the plain spelling finds rows, got '+plain.length);
const chand=await q('आँकड़े');
assert.ok(chand.length>0,'the chandrabindu spelling finds rows too, got '+chand.length);
assert.deepEqual(chand,plain,'and finds the same rows');
const en=await q('subtitle');
assert.ok(en.length>0,'an English keyword still finds rows while the app is in Hindi, got '+en.length);
assert.deepEqual(errors,[]);console.log('PASS both spellings of the word find the same rows');});
