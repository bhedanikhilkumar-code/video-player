// Round 8988: the finder filtered rows but never ranked them, so the first row was whichever row the
// catalogue happened to list first. A phrase that names a feature therefore landed on any earlier row
// whose search words happened to contain it: "skip silence" opened "File player keys", "keyboard
// shortcuts" opened "Excerpt history keyboard shortcuts", "download subtitles" opened "Save synced key".
// The row that names the phrase is the answer, so a label match now comes before a search-words match,
// and a label that starts with the phrase comes before one that only contains it. The F9 row also stops
// claiming "download subtitles", which belongs to the row that saves them.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, errors }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', histCap395: 200 }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], hist: [], favs: [], later: [] }));
  });
  await p.reload({ waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
  await p.waitForTimeout(1200);

  const top = async (q) => {
    await p.evaluate(() => { if (!document.getElementById('vpPal')) { document.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true, bubbles: true })); } });
    await p.waitForTimeout(300);
    await p.evaluate((qq) => {
      const inp = document.getElementById('vpPalIn');
      inp.value = qq;
      inp.dispatchEvent(new Event('input', { bubbles: true }));
    }, q);
    await p.waitForTimeout(350);
    const first = await p.evaluate(() => {
      const row = document.querySelector('#vpPalList .vp-pal-item');
      return row ? (row.textContent || '').replace(/[\u2606\uD83D\uDCCC]/g, '').replace(/\s+/g, ' ').trim() : '(no rows)';
    });
    await p.evaluate(() => { const b = document.getElementById('vpPalClose'); if (b) b.click(); });
    await p.waitForTimeout(200);
    return first;
  };

  const cases = [
    ['skip silence', 'Skip silence'],
    ['night sound', 'Night sound'],
    ['loudness match', 'Loudness match'],
    ['visualizer', 'Music visualizer'],
    ['keyboard shortcuts', 'Keyboard shortcuts'],
    ['download subtitles', 'Save synced subtitles'],
    ['hide shorts', /^Hide shorts in (favourites|Watch later|history)$/]
  ];
  for (const [q, want] of cases) {
    const got = await top(q);
    if (want instanceof RegExp) assert.match(got, want, '"' + q + '" should open one of its own rows, got "' + got + '"');
    else assert.equal(got, want, '"' + q + '" should open "' + want + '", got "' + got + '"');
  }
  assert.deepEqual(errors, []);
  console.log('PASS the finder opens the row a phrase names, not an earlier row that merely carries the words');
}).catch((e) => { console.error(e); process.exitCode = 1; });
