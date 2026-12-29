// Round 6116 (w2): the clip panel's stop button and its stopped-early line had no rows, so both read in
// English on a Hindi or Gujarati card. The {n} slot carries "0:01 / 0:40" (kept over the whole span), so
// the sentence is checked with a real pair of times inside it, not as a bare slot. The stop button is the
// one control needed mid-recording, so it is also checked beside Cancel at 320px.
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
  fs.writeFileSync('/tmp/vp6116.webm', Buffer.from(b64, 'base64'));
  await p.setInputFiles('#lpFile', '/tmp/vp6116.webm');
  await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.readyState >= 1; }, null, { timeout: 20000 });
  const stopLabel = () => p.evaluate(() => document.getElementById('clipStop7610').textContent);
  const sentence = (lang) => p.evaluate((lg) => {
    window.__vpSetLangOnce(lg);
    return new Promise((res) => setTimeout(() => res(window.T('Stopped early: kept {n} of the span.').replace('{n}', '0:01 / 0:40')), 900));
  }, lang);
  assert.equal(await stopLabel(), 'Stop and keep', 'English stop button');
  const hiSentence = await sentence('hi');
  assert.equal(await stopLabel(), 'रोकें और रखें', 'Hindi stop button');
  assert.equal(hiSentence, 'जल्दी रोका गया: स्पैन का 0:01 / 0:40 रखा गया.', 'Hindi line reads with the times inside it: ' + hiSentence);
  const guSentence = await sentence('gu');
  assert.equal(await stopLabel(), 'થોભાવો અને રાખો', 'Gujarati stop button');
  assert.equal(guSentence, 'વહેલું થોભાવ્યું: સ્પાનનું 0:01 / 0:40 રાખ્યું.', 'Gujarati line reads with the times inside it: ' + guSentence);
  // the ready line that follows it was already translated; keep it honest
  const ready = await p.evaluate(() => window.T('Clip ready - save it with the button.'));
  assert.notEqual(ready, 'Clip ready - save it with the button.', 'the ready line is translated too: ' + ready);
  // mid-recording at 320px: Cancel and Stop and keep side by side, neither truncated
  for (const lang of ['en', 'hi', 'gu']) {
    await p.evaluate((lg) => window.__vpSetLangOnce(lg), lang);
    await p.waitForFunction((lg) => document.documentElement.lang === lg, lang, { timeout: 15000 });
    await p.setViewportSize({ width: 320, height: 720 });
    await p.evaluate(() => { document.getElementById('clipCancel277').hidden = false; document.getElementById('clipStop7610').hidden = false; });
    await p.waitForTimeout(500);
    const fit = await p.evaluate(() => {
      const c = document.getElementById('clipCancel277'), s = document.getElementById('clipStop7610');
      const row = c.closest('.row'), rb = row.getBoundingClientRect();
      const cb = c.getBoundingClientRect(), sb = s.getBoundingClientRect();
      return {
        stopTruncated: s.scrollWidth > s.clientWidth + 1,
        cancelTruncated: c.scrollWidth > c.clientWidth + 1,
        bothInside: cb.right <= rb.right + 1 && sb.right <= rb.right + 1,
        rowOverflow: Math.round(row.scrollWidth - row.clientWidth),
        stopH: Math.round(sb.height), cancelH: Math.round(cb.height)
      };
    });
    assert.equal(fit.stopTruncated, false, lang + ': the stop button is not truncated: ' + JSON.stringify(fit));
    assert.equal(fit.cancelTruncated, false, lang + ': cancel is not truncated: ' + JSON.stringify(fit));
    assert.ok(fit.bothInside, lang + ': both stay inside the row: ' + JSON.stringify(fit));
    assert.ok(fit.rowOverflow <= 1, lang + ': the row does not scroll sideways: ' + JSON.stringify(fit));
    await p.screenshot({ path: '/downloads/round6116-' + lang + '.png' }).catch(() => {});
  }
  await p.setViewportSize({ width: 1280, height: 900 });
  console.log('PASS the clip stop button and stopped-early line are translated and fit beside Cancel');
});
