// Run with: node tests/round12858-a-moment-at-the-end-of-the-video-is-not-saved.browser.cjs
//
// Round 12858 (lane 11). A moment at exactly the end of the video was saved as a moment there. Measured on a 60-second
// video: the typed box took "1:00 End" beside "0:20 Near" and answered "Added 2 moments.", the store kept {t:60}, the dot
// sat at the far right of the seek bar and tapping it ran the playhead to 1:00 and stopped - a row marking a place with
// nothing to play. The chapter rows, the seek-bar marks and both doors into the moments store already refuse a time past
// the end (12819, 12828, 12855); the boundary was the one thing they disagreed about.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors }) => {
  const VIDEO = 'dQw4w9WgXcQ';
  const VIDEO2 = 'abc123xyz00';
  const chapters = [
    { segment: [10, 20], description: 'Intro' },
    { segment: [30, 40], description: 'Middle' },
    { segment: [60, 70], description: 'End' }
  ];
  await p.route('**/api/skipSegments**', (route) => {
    if (route.request().url().indexOf('chapter') >= 0) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(chapters) });
    return route.fulfill({ status: 404, body: '' });
  });
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], hist: [], later: [] }));
  });
  await p.reload({ waitUntil: 'load' });
  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
  const fake = require('./fake-player-iframe.cjs');
  await fake.install(p);
  const store = () => p.evaluate(() => JSON.parse(localStorage.getItem('vp-marks.v1') || '{}'));
  const dots = () => p.evaluate(() => Array.from(document.querySelectorAll('#seekMarks .seek-mark')).map((d) => d.style.left));
  const openVideo = async (id) => {
    await p.evaluate((id) => { document.getElementById('linkInput').value = 'https://www.youtube.com/watch?v=' + id; document.getElementById('loadBtn').click(); }, id);
    await p.waitForTimeout(2500);
    const frame = await fake.playerFrame(p);
    await frame.evaluate(() => reply({ event: 'onStateChange', info: 1 }));
    await p.waitForTimeout(500);
    await frame.evaluate(() => { window.__fakeState.duration = 60; reply({ event: 'infoDelivery', info: { currentTime: 0, duration: 60, playerState: 1, muted: false, volume: 100 } }); });
    await p.waitForTimeout(900);
  };

  await openVideo(VIDEO);
  await p.evaluate(() => { document.getElementById('markPasteText').value = '0:20 Near\n1:00 End'; document.getElementById('markPasteAdd').click(); });
  await p.waitForTimeout(500);
  const msg = await p.evaluate(() => document.getElementById('markPasteMsg').textContent);
  assert.match(msg, /Added 1 moment\./, 'only the moment inside the video is added: ' + msg);
  assert.match(msg, /1 skipped: past the end of the video\./, 'and the one at the end is named: ' + msg);
  assert.deepEqual((await store())[VIDEO].map((m) => m.t), [20], 'the store keeps no moment at the end: ' + JSON.stringify(await store()));
  assert.deepEqual(await dots(), ['33.33%'], 'and the seek bar marks only the moment inside the video: ' + JSON.stringify(await dots()));

  await openVideo(VIDEO2);
  await p.evaluate(() => { const b = Array.from(document.querySelectorAll('button')).find((x) => /Chapters/.test(x.textContent) && x.getAttribute('aria-label')); if (b) b.click(); });
  await p.waitForTimeout(1500);
  await p.evaluate(() => {
    const t = document.getElementById('vpToast');
    window.__toastLog = [];
    new MutationObserver(() => {
      const s = t.textContent.replace(/\s+/g, ' ').trim();
      if (s && window.__toastLog[window.__toastLog.length - 1] !== s) window.__toastLog.push(s);
    }).observe(t, { childList: true, characterData: true, subtree: true });
  });
  await p.evaluate(() => document.getElementById('chapMomentsBtn307').click());
  await p.waitForFunction(() => (window.__toastLog || []).some((s) => /saved as moments/.test(s)), null, { timeout: 15000 });
  const line = (await p.evaluate(() => window.__toastLog)).find((s) => /saved as moments/.test(s));
  assert.match(line, /2 chapters saved as moments\./, 'the button saves the two chapters inside the video: ' + line);
  assert.match(line, /1 skipped: past the end of the video\./, 'and names the one that starts at the end: ' + line);
  assert.deepEqual((await store())[VIDEO2].map((m) => m.t), [10, 30], 'the button stores no moment at the end: ' + JSON.stringify(await store()));

  assert.deepEqual(errors, []);
  console.log('round12858: a moment at the end of the video is not saved, by either door');
}).catch((e) => { console.error('FAIL ' + String(e.message || e).split('\n')[0]); process.exit(1); });
