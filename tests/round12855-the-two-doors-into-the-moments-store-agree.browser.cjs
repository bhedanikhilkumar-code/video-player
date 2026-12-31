// Run with: node tests/round12855-the-two-doors-into-the-moments-store-agree.browser.cjs
//
// Round 12855 (lane 11, the chapters). Two doors write the same moments store: the "Save chapters as moments" button on the
// chapters panel, and the moments paste box. Measured before the fix: with community chapters at 0:10, 0:30 and 1:35 in a
// 60-second video, the button saved all three - including a moment at 1:35, a time this video does not have - and said
// "3 chapters saved as moments." while the typed box, given the same three times, saved two and said "1 skipped: past the
// end of the video." The store is where the two doors disagreed.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors }) => {
  const VIDEO = 'dQw4w9WgXcQ';
  const VIDEO2 = 'abc123xyz00';
  const chapters = [
    { segment: [10, 20], description: 'Intro' },
    { segment: [30, 40], description: 'Middle' },
    { segment: [95, 120], description: 'Past' }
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
  const toast = () => p.evaluate(() => { const t = document.getElementById('vpToast'); return t ? t.textContent.replace(/\s+/g, ' ').trim() : ''; });
  const store = () => p.evaluate(() => JSON.parse(localStorage.getItem('vp-marks.v1') || '{}'));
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
  await p.evaluate(() => { const b = Array.from(document.querySelectorAll('button')).find((x) => /Chapters/.test(x.textContent) && x.getAttribute('aria-label')); if (b) b.click(); });
  await p.waitForTimeout(1500);
  // the card queues a toast behind whatever is showing (a badge is up at this hour), so every line it shows is recorded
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
  const toastLog = await p.evaluate(() => window.__toastLog);
  const btnToast = toastLog.find((x) => /saved as moments/.test(x)) || toastLog.join(' | ');
  const btnStore = await store();
  assert.match(btnToast, /2 chapters saved as moments\./, 'the button saves the two chapters inside the video: ' + btnToast);
  assert.match(btnToast, /1 skipped: past the end of the video\./, 'and names the one it left out: ' + btnToast);
  assert.deepEqual((btnStore[VIDEO] || []).map((m) => m.t), [10, 30], 'no moment past the end of the video is stored: ' + JSON.stringify(btnStore));

  await openVideo(VIDEO2);
  await p.evaluate(() => { document.getElementById('markPasteText').value = '0:10 Intro\n0:30 Middle\n1:35 Past'; document.getElementById('markPasteAdd').click(); });
  await p.waitForTimeout(500);
  const boxMsg = await p.evaluate(() => document.getElementById('markPasteMsg').textContent);
  const boxStore = await store();
  assert.match(boxMsg, /Added 2 moments\./, 'the typed box saves the same two: ' + boxMsg);
  assert.match(boxMsg, /1 skipped: past the end of the video\./, 'and names the same reason: ' + boxMsg);
  assert.deepEqual((boxStore[VIDEO2] || []).map((m) => m.t), [10, 30], 'the same two moments, no past-end one: ' + JSON.stringify(boxStore));

  assert.deepEqual(errors, []);
  console.log('round12855: the two doors into the moments store agree about a chapter past the end');
}).catch((e) => { console.error('FAIL ' + String(e.message || e).split('\n')[0]); process.exit(1); });
