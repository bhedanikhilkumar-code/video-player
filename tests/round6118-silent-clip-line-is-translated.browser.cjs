// Round 6118 (w2): the silent-clip line had no row, so the one warning a reader needs beside a "-no-sound"
// clip name read in English on a Hindi or Gujarati card. Checked in the panel, in all three languages, and
// the row is measured on a 320px phone so it cannot push the save button out of reach.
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
  fs.writeFileSync('/tmp/vp6118.webm', Buffer.from(b64, 'base64'));
  await p.setInputFiles('#lpFile', '/tmp/vp6118.webm');
  await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.readyState >= 1; }, null, { timeout: 20000 });
  const line = (lang) => p.evaluate((lg) => {
    window.__vpSetLangOnce(lg);
    return new Promise((res) => setTimeout(() => res(
      window.T('This file has no audio track, so the clip is silent.') + ' ' + window.T('Clip ready - save it with the button.')
    ), 900));
  }, lang);
  assert.equal(await line('en'), 'This file has no audio track, so the clip is silent. Clip ready - save it with the button.', 'English line');
  assert.equal(await line('hi'), 'इस फ़ाइल में ऑडियो ट्रैक नहीं है, इसलिए क्लिप बिना आवाज़ की है. क्लिप तैयार है - बटन से सेव करें.', 'Hindi line');
  assert.equal(await line('gu'), 'આ ફાઇલમાં ઓડિયો ટ્રેક નથી, તેથી ક્લિપ અવાજ વગરની છે. ક્લિપ તૈયાર છે - બટનથી સાચવો.', 'Gujarati line');
  for (const lang of ['en', 'hi', 'gu']) {
    const text = await line(lang);
    await p.waitForFunction((lg) => document.documentElement.lang === lg, lang, { timeout: 15000 });
    await p.setViewportSize({ width: 320, height: 720 });
    await p.waitForTimeout(400);
    const fit = await p.evaluate((t) => {
      const st = document.getElementById('clipState277');
      st.textContent = t;
      const save = document.getElementById('clipSave277');
      save.hidden = false;
      const box = document.getElementById('clipBox277') || st.closest('details,section,div');
      const b = box.getBoundingClientRect(), r = st.getBoundingClientRect(), s = save.getBoundingClientRect();
      return {
        stateInside: r.right <= b.right + 1 && r.left >= b.left - 1,
        stateOverflow: Math.round(st.scrollWidth - st.clientWidth),
        saveInside: s.right <= b.right + 1 && s.width > 0,
        saveVisible: s.width > 0 && s.height > 0,
        boxOverflow: Math.round(box.scrollWidth - box.clientWidth),
        lines: Math.round(r.height / parseFloat(getComputedStyle(st).lineHeight || '18'))
      };
    }, text);
    assert.ok(fit.stateInside && fit.stateOverflow <= 1, lang + ': the line stays inside the card: ' + JSON.stringify(fit));
    assert.ok(fit.saveInside && fit.saveVisible, lang + ': the save button is still reachable: ' + JSON.stringify(fit));
    assert.ok(fit.boxOverflow <= 1, lang + ': the card does not scroll sideways: ' + JSON.stringify(fit));
    assert.ok(fit.lines <= 4, lang + ': the line wraps to at most four rows: ' + JSON.stringify(fit));
  }
  await p.setViewportSize({ width: 1280, height: 900 });
  console.log('PASS the silent-clip line is translated and the save button stays reachable');
});
