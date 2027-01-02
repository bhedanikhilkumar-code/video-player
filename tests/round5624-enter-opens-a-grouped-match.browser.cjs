// Enter opens the first match the search shows (round 212 new 5, page order since round
// 5618) by walking the list rows that are on screen. Round 5623 made a list folded into
// channel or day groups keep its plain rows hidden while the group box shows the matches,
// so the walk found no visible row there and Enter answered "No match to open." over the
// matching grouped row. The grouped boxes are walked with their own list now. Round 5624.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors, boot }) => {
  await p.evaluate(() => {
    const now = Date.now();
    const mk = (id, t, secs) => ({ id, title: t, ts: now - secs * 1000, dur: secs });
    localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [],
      favs: [],
      hist: [],
      later: [mk('aaaaaaaaaa1', 'Zebra lesson', 10), mk('bbbbbbbbb01', 'Alpha lesson', 20)]
    }));
    localStorage.setItem('vp-latergroup.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  });
  await boot();
  await p.evaluate(() => {
    const sec = document.getElementById('library');
    if (sec && sec.classList.contains('sec-collapsed')) { const t = sec.querySelector('.sec-toggle'); if (t) t.click(); }
  });
  await p.waitForTimeout(400);

  const toast = () => p.evaluate(() => { const t = document.getElementById('vpToast'); return t ? t.textContent.trim() : ''; });
  const histIds = () => p.evaluate(() => (JSON.parse(localStorage.getItem('vp-library.v1') || '{}').hist || []).map(x => x.id));
  const grouped = () => p.evaluate(() => [...document.querySelectorAll('#laterGroup281 li')].map(li => (li.querySelector('.lib-open') || {}).textContent.trim()));

  await p.fill('#libSearch', 'zebra');
  await p.waitForTimeout(450);
  assert.deepEqual(await grouped(), ['Zebra lesson'], 'the grouped row is the only match on screen');
  await p.keyboard.press('Enter');
  await p.waitForTimeout(700);
  assert.match(await toast(), /Opened the first match/, 'Enter opens the grouped match instead of denying it (' + await toast() + ')');
  assert.deepEqual(await histIds(), ['aaaaaaaaaa1'], 'and the video that opened is the one the group box showed (' + JSON.stringify(await histIds()) + ')');

  // A word nothing matches still says so rather than opening a hidden row.
  await p.fill('#libSearch', 'zzzz');
  await p.waitForTimeout(450);
  await p.keyboard.press('Enter');
  await p.waitForTimeout(500);
  assert.match(await toast(), /No match to open/, 'a word nothing matches still says there is nothing to open (' + await toast() + ')');
  assert.deepEqual(await histIds(), ['aaaaaaaaaa1'], 'and nothing else opened');

  assert.deepEqual(errors, []);
  console.log('PASS Enter opens the first match in a grouped list');
});
