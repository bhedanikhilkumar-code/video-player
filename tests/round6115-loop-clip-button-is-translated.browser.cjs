// Round 6115 (w2): the loop card's clip button and its real-time note were wrapped for translation but
// had no rows, so a Hindi or Gujarati loop card showed both in English. The note's facts - real time, 40
// seconds, local files only - are all kept in both languages, and the row still fits a narrow phone.
const assert = require('node:assert/strict');
const fs = require('fs');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  });
  await boot();
  // the loop card is built when a device file is open
  const b64 = await p.evaluate(async () => {
    const c = document.createElement('canvas'); c.width = 64; c.height = 36;
    const ctx = c.getContext('2d'), stream = c.captureStream(10);
    const rec = new MediaRecorder(stream, { mimeType: 'video/webm' });
    const chunks = []; rec.ondataavailable = (e) => chunks.push(e.data);
    const stopped = new Promise((r) => { rec.onstop = r; });
    rec.start();
    for (let i = 0; i < 30; i++) { ctx.fillStyle = i % 2 ? '#000' : '#111'; ctx.fillRect(0, 0, 64, 36); await new Promise((r) => setTimeout(r, 100)); }
    rec.stop(); await stopped;
    const u = new Uint8Array(await new Blob(chunks, { type: 'video/webm' }).arrayBuffer());
    let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode.apply(null, u.subarray(i, i + 8192));
    return btoa(s);
  });
  fs.writeFileSync('/tmp/vp6115.webm', Buffer.from(b64, 'base64'));
  await p.setInputFiles('#lpFile', '/tmp/vp6115.webm');
  await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.readyState >= 1; }, null, { timeout: 20000 });
  const texts = () => p.evaluate(() => ({
    btn: (document.getElementById('lpLoopClip7609') || {}).textContent || '',
    hint: (document.getElementById('lpLoopClipHint7609') || {}).textContent || ''
  }));
  const en = await texts();
  assert.equal(en.btn, 'Save this loop as a clip', 'English button: ' + en.btn);
  assert.match(en.hint, /^Recording runs in real time: a 40 second loop takes 40 seconds\. Local files only\.$/, 'English note: ' + en.hint);
  await p.evaluate(() => window.__vpSetLangOnce('hi'));
  await p.waitForFunction(() => document.documentElement.lang === 'hi', null, { timeout: 15000 });
  await p.waitForTimeout(500);
  const hi = await texts();
  assert.equal(hi.btn, 'इस लूप को क्लिप के रूप में सेव करें', 'Hindi button: ' + hi.btn);
  assert.equal(hi.hint, 'रिकॉर्डिंग असली समय में चलती है: 40 सेकंड के लूप में 40 सेकंड लगते हैं. सिर्फ़ लोकल फ़ाइलें.', 'Hindi note: ' + hi.hint);
  await p.evaluate(() => window.__vpSetLangOnce('gu'));
  await p.waitForFunction(() => document.documentElement.lang === 'gu', null, { timeout: 15000 });
  await p.waitForTimeout(500);
  const gu = await texts();
  assert.equal(gu.btn, 'આ લૂપને ક્લિપ તરીકે સાચવો', 'Gujarati button: ' + gu.btn);
  assert.equal(gu.hint, 'રેકોર્ડિંગ સાચા સમયમાં ચાલે છે: 40 સેકન્ડના લૂપમાં 40 સેકન્ડ લાગે છે. ફક્ત લોકલ ફાઇલો.', 'Gujarati note: ' + gu.hint);
  // a narrow phone: nothing in the loop card may run past its box, in any language
  for (const lang of ['en', 'hi', 'gu']) {
    await p.evaluate((lg) => window.__vpSetLangOnce(lg), lang);
    await p.waitForFunction((lg) => document.documentElement.lang === lg, lang, { timeout: 15000 });
    await p.setViewportSize({ width: 320, height: 720 });
    await p.waitForTimeout(500);
    const fit = await p.evaluate(() => {
      const box = document.getElementById('lpLoopBox') || document.getElementById('lpLoopH').closest('section,div');
      const hint = document.getElementById('lpLoopClipHint7609');
      const btn = document.getElementById('lpLoopClip7609');
      const b = box.getBoundingClientRect(), h = hint.getBoundingClientRect(), t = btn.getBoundingClientRect();
      return {
        boxOverflow: Math.round(box.scrollWidth - box.clientWidth),
        hintInsideBox: h.right <= b.right + 1 && h.left >= b.left - 1,
        hintOverflow: Math.round(hint.scrollWidth - hint.clientWidth),
        btnInsideBox: t.right <= b.right + 1,
        btnLines: Math.round(t.height / parseFloat(getComputedStyle(btn).lineHeight || '16')),
        hintHeight: Math.round(h.height)
      };
    });
    assert.ok(fit.boxOverflow <= 1, lang + ': the loop card does not scroll sideways: ' + JSON.stringify(fit));
    assert.ok(fit.hintInsideBox, lang + ': the note stays inside the card: ' + JSON.stringify(fit));
    assert.ok(fit.hintOverflow <= 1, lang + ': the note does not run past its own box: ' + JSON.stringify(fit));
    assert.ok(fit.btnInsideBox, lang + ': the button stays inside the card: ' + JSON.stringify(fit));
    await p.screenshot({ path: '/downloads/round6115-' + lang + '.png', fullPage: false, clip: await p.evaluate(() => { const b = document.getElementById('lpLoopBox').getBoundingClientRect(); return { x: Math.max(0, b.x), y: Math.max(0, b.y), width: Math.min(b.width, 320), height: Math.min(b.height, 700) }; }) }).catch(() => {});
  }
  await p.setViewportSize({ width: 1280, height: 900 });
  console.log('PASS the loop clip button and its note are translated and fit a 320px phone');
});
