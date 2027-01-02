// Round 17633 (lane w27): the rest time survives a reload.
//
// Measured on the base at 390x844 with one local file: the pointer-rest card's rest time set to 3 s, the page
// reloaded, and the select was back on its 1.5 s default - no stored value anywhere, while every other setting the app
// offers survives a reload. The guard checks both halves: the select keeps the choice, and pointer rest really waits
// the chosen 3 s (a stored number that the rest ignores would pass a value-only check).
const assert = require('node:assert/strict');
const path = require('node:path');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const ONE = path.join(__dirname, 'fixtures', 'w17-two-seconds.mp4');
  const value = () => p.evaluate(() => (document.getElementById('dwellTime432') || {}).value);
  const line = () => p.evaluate(() => ((document.getElementById('dwellStatus432') || {}).textContent || '').trim());

  const pickFile = async () => {
    const [fc] = await Promise.all([p.waitForEvent('filechooser'), p.locator('#lpPickBtn').click()]);
    await fc.setFiles([ONE]);
    await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.duration > 0; }, null, { timeout: 60000 });
    await p.waitForTimeout(1200);
  };
  const openCard = async () => {
    if (!(await p.evaluate(() => document.getElementById('dwellCard432').open))) {
      await p.locator('#dwellCard432 > summary').first().click();
    }
    await p.waitForFunction(() => document.getElementById('dwellCard432').open === true, null, { timeout: 10000 });
    await p.waitForTimeout(400);
  };
  const load = async () => {
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
    await p.waitForTimeout(1200);
    await pickFile();
    await openCard();
  };

  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-lang-offer.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [], playlists: [] }));
  });
  await boot();
  await load();

  assert.equal(await value(), '1500', 'the card starts on its default rest time: ' + await value());
  await p.locator('#dwellTime432').selectOption('3000');
  await p.waitForTimeout(400);
  assert.equal(await value(), '3000', 'the rest time is set to 3 s: ' + await value());

  // the reload: the card comes back closed and empty, so read its select before loading a file again
  await p.reload({ waitUntil: 'load' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(1500);
  await openCard();
  const kept = await value();
  assert.equal(kept, '3000', 'the rest time is still 3 s after a reload: ' + kept);
  // a link, so the card's queue-step cells are enabled and a rest on one answers "The queue is empty."
  await p.evaluate(() => {
    document.getElementById('linkInput').value = 'https://www.youtube.com/watch?v=aaaaaaaaaaa';
    document.getElementById('loadBtn').click();
  });
  await p.waitForTimeout(2800);

  // and the rest really waits the chosen 3 s: not fired at 1.9 s, fired by 3.6 s
  await p.evaluate(() => { const b = document.getElementById('dwellEnable432'); if (b && !b.disabled) b.click(); });
  await p.waitForTimeout(300);
  assert.ok(/Turn off pointer rest/.test(await p.evaluate(() => document.getElementById('dwellEnable432').textContent)), 'pointer rest is on');
  const cell = p.locator('#dwellCard432 .dwell-action432').filter({ hasText: 'Next video in queue' }).first();
  await cell.scrollIntoViewIfNeeded();
  await p.waitForTimeout(300);
  const box = await cell.boundingBox();
  await p.mouse.move(5, 5);
  await p.waitForTimeout(200);
  await p.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 6 });
  await p.waitForTimeout(1900);
  const early = await line();
  assert.ok(/Pointer rest is on/.test(early), 'at 1.9 s the 3 s rest has not fired yet: ' + early);
  await p.waitForTimeout(1800);
  const fired = await line();
  assert.equal(fired, 'The queue is empty.', 'by 3.6 s the rest has run the cell: ' + fired);
  await p.mouse.move(5, 5);
  console.log('rest time kept: ' + kept + ' | early: ' + JSON.stringify(early) + ' | fired: ' + JSON.stringify(fired));
});
