// Round 9550 (w2): the Y row stops telling people to turn subtitles off first.
//
// The row read "Y with a link open: copy a link that opens this video at the current time (with subtitles on: turn
// them off first)". Measured: with captions on, Y copies the link and leaves the captions alone - nothing needs
// turning off, and the parenthetical sends a person to do a step that changes what they are watching for no reason.
const assert = require('node:assert/strict');
const { stubYouTube } = require('./youtube-stub-9332.cjs');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, cc: true }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.evaluate(() => { document.querySelectorAll('.sec-collapsed').forEach((s) => { const t = s.querySelector('.sec-toggle'); if (t) t.click(); }); });
  await p.waitForTimeout(500);

  const row = () => p.evaluate(() => ((document.getElementById('sc17') || {}).textContent || '').replace(/\s+/g, ' ').trim());

  const en = await row();
  assert.ok(!/turn them off first/.test(en), 'the row no longer asks for a step that is not needed: ' + en);
  assert.match(en, /copy a link that opens this video at the current time/, 'and it still says what Y does: ' + en);

  // With captions on, Y copies the link and leaves the captions on.
  await p.evaluate(() => { document.getElementById('linkInput').value = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ'; document.getElementById('loadBtn').click(); });
  await stubYouTube(p, { duration: 200, currentTime: 1, videoId: 'dQw4w9WgXcQ', title: 'Stub' });
  await p.waitForTimeout(2000);
  assert.equal(await p.evaluate(() => window.__vpPrefs && window.__vpPrefs.cc), true, 'captions are on for this check');
  await p.evaluate(() => document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'y', code: 'KeyY', bubbles: true, cancelable: true })));
  await p.waitForTimeout(700);
  const toast = await p.evaluate(() => (document.getElementById('vpToast') || {}).textContent || '');
  assert.match(toast, /Link copied - opens at/, 'Y copies the link with captions on ("' + toast + '")');
  assert.equal(await p.evaluate(() => window.__vpPrefs && window.__vpPrefs.cc), true, 'and the captions are left alone');

  // The Hindi and Gujarati rows drop it too.
  await p.evaluate(() => window.__vpSetLangOnce('hi'));
  await p.waitForFunction(() => document.documentElement.lang === 'hi', null, { timeout: 15000 });
  await p.waitForTimeout(600);
  const hi = await row();
  assert.ok(/[\u0900-\u097F]/.test(hi), 'the Hindi row is Hindi');
  assert.ok(!/[()]/.test(hi), 'and it carries no leftover bracket: ' + hi);

  assert.deepEqual(errors, []);
  console.log('PASS the copy-link row says only what Y does');
}).catch((e) => { console.error(e); process.exitCode = 1; });
