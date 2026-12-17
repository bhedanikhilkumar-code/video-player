// Round 6109 fix (w2): the Start speed hint said every new video starts at the chosen speed, but
// the row only applies when a link video loads - a file opened from the device starts at its own
// rate. The hint now says which videos it covers, and the test proves that is what happens.
const assert = require('node:assert/strict');
const fs = require('fs');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, startSpeed: '1.5' }));
  });
  await boot();
  const hint = () => p.evaluate(() => document.getElementById('startSpeedHint').textContent);
  const en = await hint();
  assert.match(en, /from a link/, 'the hint says which videos it covers: ' + en);
  assert.doesNotMatch(en, /^Every new video starts at this speed/, 'the hint no longer claims every video: ' + en);
  // a device file keeps its own rate, which is why the hint has to say "from a link"
  const b64 = await p.evaluate(async () => {
    const c = document.createElement('canvas'); c.width = 64; c.height = 36;
    const ctx = c.getContext('2d'), stream = c.captureStream(10);
    const rec = new MediaRecorder(stream, { mimeType: 'video/webm' });
    const chunks = []; rec.ondataavailable = (e) => chunks.push(e.data);
    const stopped = new Promise((r) => { rec.onstop = r; });
    rec.start();
    for (let i = 0; i < 20; i++) { ctx.fillStyle = i % 2 ? '#000' : '#111'; ctx.fillRect(0, 0, 64, 36); await new Promise((r) => setTimeout(r, 50)); }
    rec.stop(); await stopped;
    const u = new Uint8Array(await new Blob(chunks, { type: 'video/webm' }).arrayBuffer());
    let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode.apply(null, u.subarray(i, i + 8192));
    return btoa(s);
  });
  fs.writeFileSync('/tmp/vp6109.webm', Buffer.from(b64, 'base64'));
  await p.setInputFiles('#lpFile', '/tmp/vp6109.webm');
  await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.readyState >= 1; }, null, { timeout: 20000 });
  await p.waitForTimeout(1200);
  assert.equal(await p.evaluate(() => document.getElementById('lpVideo').playbackRate), 1, 'a device file still starts at its own rate');
  // and the Hindi hint carries the same qualifier
  await p.evaluate(() => window.__vpSetLangOnce('hi'));
  await p.waitForFunction(() => document.documentElement.lang === 'hi', null, { timeout: 15000 });
  await p.waitForTimeout(400);
  const hi = await hint();
  assert.match(hi, /लिंक/, 'the Hindi hint names the link too: ' + hi);
  console.log('PASS the start speed hint says it covers videos from a link');
});
