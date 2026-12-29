// Round 6117 (w2): the countdown the clip progress line appends had no row, so a Hindi or Gujarati card
// read "0:04 left" in English after a translated percentage. The slot is a duration, so it is checked
// inside the whole line the app builds, and the line is measured on a 320px phone with the countdown on.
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
  fs.writeFileSync('/tmp/vp6117.webm', Buffer.from(b64, 'base64'));
  await p.setInputFiles('#lpFile', '/tmp/vp6117.webm');
  await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.readyState >= 1; }, null, { timeout: 20000 });
  // the line exactly as the recorder builds it: name · kept / total (percent) · countdown
  const line = (lang) => p.evaluate((lg) => {
    window.__vpSetLangOnce(lg);
    return new Promise((res) => setTimeout(() => res(
      window.T('Recording clip') + ' \u00b7 ' + '0:01' + ' / ' + '0:05' + ' (' + 20 + '%)' + ' \u00b7 ' + window.T('{n} left').replace('{n}', '0:04')
    ), 900));
  }, lang);
  assert.equal(await line('en'), 'Recording clip \u00b7 0:01 / 0:05 (20%) \u00b7 0:04 left', 'English line');
  assert.equal(await line('hi'), 'क्लिप रिकॉर्ड हो रही \u00b7 0:01 / 0:05 (20%) \u00b7 0:04 बाकी', 'Hindi line reads with the countdown appended');
  assert.equal(await line('gu'), 'ક્લિપ રેકોર્ડ થઈ રહી છે \u00b7 0:01 / 0:05 (20%) \u00b7 0:04 બાકી', 'Gujarati line reads with the countdown appended');
  // on a 320px phone the line must stay in the card, and the countdown must not be cut off
  for (const lang of ['en', 'hi', 'gu']) {
    await p.evaluate((lg) => window.__vpSetLangOnce(lg), lang);
    await p.waitForFunction((lg) => document.documentElement.lang === lg, lang, { timeout: 15000 });
    await p.setViewportSize({ width: 320, height: 720 });
    await p.waitForTimeout(400);
    const fit = await p.evaluate((text) => {
      const st = document.getElementById('clipState277');
      st.textContent = text;
      const box = document.getElementById('clipBox277') || st.closest('details,section,div');
      const b = box.getBoundingClientRect(), r = st.getBoundingClientRect();
      return {
        inside: r.right <= b.right + 1 && r.left >= b.left - 1,
        overflow: Math.round(st.scrollWidth - st.clientWidth),
        lines: Math.round(r.height / parseFloat(getComputedStyle(st).lineHeight || '18')),
        hasCountdown: /0:04/.test(st.textContent)
      };
    }, await line(lang));
    assert.ok(fit.inside, lang + ': the progress line stays inside the card: ' + JSON.stringify(fit));
    assert.ok(fit.overflow <= 1, lang + ': the countdown is not cut off: ' + JSON.stringify(fit));
    assert.ok(fit.hasCountdown, lang + ': the countdown is on the line: ' + JSON.stringify(fit));
    assert.ok(fit.lines <= 3, lang + ': the line wraps to at most three rows: ' + JSON.stringify(fit));
  }
  await p.setViewportSize({ width: 1280, height: 900 });
  console.log('PASS the clip countdown is translated and the line fits a 320px phone');
});
