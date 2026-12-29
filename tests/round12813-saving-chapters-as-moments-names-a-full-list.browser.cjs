// Run with: node tests/round12813-saving-chapters-as-moments-names-a-full-list.browser.cjs
//
// Round 12813 (lane 11, the chapters). The "Save chapters as moments" chip says what happened to the chapters. Measured
// before the fix: with the video's moments list already at its 30, every chapter was skipped for want of room and the
// answer was "All chapters are already saved as moments." - they were not saved, there was no room.
//
// The community chapters are fetched from SponsorBlock, so the guard answers that request itself: three named chapters
// for the video under test, and nothing for anything else.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors }) => {
  const VIDEO = 'dQw4w9WgXcQ';
  const chapters = [
    { segment: [10, 20], description: 'Intro' },
    { segment: [30, 40], description: 'Middle' },
    { segment: [50, 60], description: 'End' }
  ];
  await p.route('**/api/skipSegments**', (route) => {
    if (route.request().url().indexOf('chapter') >= 0) {
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(chapters) });
    }
    return route.fulfill({ status: 404, body: '' });
  });
  const toast = () => p.evaluate(() => { const t = document.getElementById('vpToast'); return t ? t.textContent.replace(/\s+/g, ' ').trim() : ''; });
  const open = async (moments) => {
    await p.evaluate(([moments, VIDEO]) => {
      localStorage.clear();
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], hist: [], later: [] }));
      const marks = {}; if (moments) { marks[VIDEO] = moments; localStorage.setItem('vp-marks.v1', JSON.stringify(marks)); }
    }, [moments, VIDEO]);
    await p.reload({ waitUntil: 'load' });
    await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
    const fake = require('./fake-player-iframe.cjs');
    await fake.install(p);
    await p.evaluate((VIDEO) => { document.getElementById('linkInput').value = 'https://www.youtube.com/watch?v=' + VIDEO; document.getElementById('loadBtn').click(); }, VIDEO);
    await p.waitForTimeout(2500);
    const frame = await fake.playerFrame(p);
    await frame.evaluate(() => reply({ event: 'onStateChange', info: 1 }));
    await p.waitForTimeout(600);
    await p.evaluate(() => { const b = Array.from(document.querySelectorAll('button')).find((x) => /Chapters/.test(x.textContent) && x.getAttribute('aria-label')); if (b) b.click(); });
    await p.waitForTimeout(1500);
    await p.evaluate(() => { const b = Array.from(document.querySelectorAll('button')).find((x) => /Save chapters as moments/.test(x.textContent)); if (b) b.click(); });
    await p.waitForTimeout(700);
    return toast();
  };

  const full = await open(Array.from({ length: 30 }, (_, i) => ({ t: i * 3 + 200, name: 'M' + i })));
  assert.match(full, /moments list is full at 30/, 'a full moments list is named: ' + full);
  assert.ok(!/already saved as moments/.test(full), 'and it is not called already saved: ' + full);

  const empty = await open(null);
  assert.match(empty, /3 chapters saved as moments\./, 'three chapters land in an empty list: ' + empty);

  assert.deepEqual(errors, []);
  console.log('round12813: saving chapters as moments names a full list instead of calling the chapters saved');
}).catch((e) => { console.error('FAIL ' + String(e.message || e).split('\n')[0]); process.exit(1); });
