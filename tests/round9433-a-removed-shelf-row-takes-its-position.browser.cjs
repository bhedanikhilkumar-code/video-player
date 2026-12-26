// Round 9433: removing a shelf row left its saved position in vp-media-progress347.v1 - hidden from the resume list, which
// only shows positions for shelf rows, and carried in the store and in backups until some later record pruned it. The
// removal takes the position with it now, and the undo puts it back.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const pos = () => p.evaluate(() => JSON.parse(localStorage.getItem('vp-media-progress347.v1') || '[]') || []);
  const urls = async () => (await pos()).map((x) => x.url).sort();
  const one = 'https://example.com/one.mp4', two = 'https://example.com/two.mp4';
  const shelf = [{ name: 'One', url: one }, { name: 'Two', url: two }];
  const progress = [{ url: one, time: 42, duration: 300 }, { url: two, time: 17, duration: 240 }];
  await boot();
  await p.evaluate(({ sh, pr }) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, mediaResume347: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ hist: [], favs: [], queue: [], later: [], qcur: null }));
    localStorage.setItem('vp-media-shelf346.v1', JSON.stringify(sh));
    localStorage.setItem('vp-media-progress347.v1', JSON.stringify(pr));
  }, { sh: shelf, pr: progress });
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(900);
  assert.deepEqual(await urls(), [one, two].sort(), 'both positions are there to start with');
  const clicked = await p.evaluate(() => {
    const rows = Array.from(document.querySelectorAll('#mediaShelf346 li'));
    for (const li of rows) {
      const name = li.querySelector('strong');
      if (!name || name.textContent.trim() !== 'One') continue;
      const btn = Array.from(li.querySelectorAll('button')).find((b) => /Remove/.test(b.textContent));
      if (btn) { btn.click(); return true; }
    }
    return false;
  });
  assert.equal(clicked, true, 'the shelf row for the removed link was found and its Remove pressed');
  await p.waitForTimeout(400);
  assert.deepEqual(await urls(), [two], 'the removed row took its saved position with it, and the other position stays');
  // the undo brings the row back, and its position with it
  await p.keyboard.press('Alt+z');
  await p.waitForTimeout(600);
  assert.deepEqual(await urls(), [one, two].sort(), 'undo restores the row and its position together');
  const back = (await pos()).find((x) => x.url === one);
  assert.equal(Math.round(back.time), 42, 'and the position is the one that was there: ' + JSON.stringify(back));
  console.log('PASS a removed shelf row takes its saved position (' + JSON.stringify(await urls()) + ')');
}).catch(e => { console.error(e); process.exitCode = 1; });
