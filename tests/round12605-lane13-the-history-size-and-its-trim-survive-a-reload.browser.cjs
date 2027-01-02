// Run with: node tests/round12605-lane13-the-history-size-and-its-trim-survive-a-reload.browser.cjs
//
// Round 12605 (lane 13): the History size chip says how many videos history keeps, and the chip's own claim is that both
// halves of a change outlive the next open - the size lives in prefs, the trim lives in the library. Nothing pinned that
// pair: the two tests around this chip cover a refused write and the message wording, not a reload.
const assert = require('node:assert/strict');
process.chdir(require('node:path').join(__dirname, '..'));

require('./round538-harness.cjs')(async ({ p, boot }) => {
  const thrown = [];
  p.on('pageerror', (e) => thrown.push(String(e.message).split('\n')[0].slice(0, 160)));
  const rows = [];
  for (let i = 0; i < 60; i++) rows.push({ id: 'vid' + String(i).padStart(8, '0'), title: 'Clip ' + i, ts: 1766000000000 - i * 60000 });
  await p.addInitScript((hist) => {
    // seed once: a reload must read what the app wrote, not the fixture again
    if (localStorage.getItem('vp-histcap-seeded')) return;
    localStorage.setItem('vp-histcap-seeded', '1');
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist }));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ histCap395: 200 }));
  }, rows);
  await p.setViewportSize({ width: 390, height: 844 });
  await boot();
  await p.waitForTimeout(1600);

  const read = () => p.evaluate(() => {
    const chip = document.getElementById('histKeepBtn395');
    const hist = (JSON.parse(localStorage.getItem('vp-library.v1') || '{}').hist || []);
    return {
      chip: chip ? (chip.textContent || '').trim() : null,
      chipShown: !!(chip && !chip.hidden && chip.getBoundingClientRect().height > 0),
      stored: hist.length, newest: hist.length ? hist[0].id : null, oldest: hist.length ? hist[hist.length - 1].id : null,
      toast: (document.getElementById('vpToast') || {}).textContent || ''
    };
  });
  const click = () => p.evaluate(() => { const b = document.getElementById('histKeepBtn395'); if (!b) return null; b.click(); return true; });

  const base = await read();
  assert.equal(base.chipShown, true, 'premise: the History size chip is on the history header');
  assert.equal(base.chip, 'History size: 200', 'premise: it starts at the size the phone had saved: ' + base.chip);
  assert.equal(base.stored, 60, 'premise: sixty videos are kept, under the two hundred the phone allows');

  await click();
  /* Round 17120 (lane w27) repair: this read the chip once, 700 ms after the press, so a loaded box that repainted the
     new size later made the guard red on an app that was right. It now waits for the chip to say the new size, up to
     3 s, and then asserts exactly what it asserted before. */
  await p.waitForFunction(() => {
    const c = document.getElementById('histKeepBtn395');
    return !!c && /History size: 20/.test(c.textContent || '');
  },null,  { timeout: 3000 }).catch(() => {});
  const shrunk = await read();
  assert.equal(shrunk.chip, 'History size: 20', 'one press moves to the next size: ' + shrunk.chip);
  assert.equal(shrunk.stored, 20, 'and the list is trimmed at once, not at the next video: ' + shrunk.stored);
  assert.equal(shrunk.newest, 'vid00000000', 'the newest row is kept');
  assert.equal(shrunk.oldest, 'vid00000019', 'and the oldest forty are the ones that went');

  await p.reload({ waitUntil: 'load' });
  await p.waitForTimeout(1600);
  const reopened = await read();
  assert.equal(reopened.chip, 'History size: 20', 'the smaller size is still there after a reload: ' + reopened.chip);
  assert.equal(reopened.stored, 20, 'and the trimmed list is too, rather than the sixty coming back: ' + reopened.stored);

  await click();
  await p.waitForTimeout(600);
  await click();
  await p.waitForTimeout(600);
  const grown = await read();
  assert.equal(grown.chip, 'History size: 100', 'two more presses reach the next size up: ' + grown.chip);
  assert.equal(grown.stored, 20, 'and growing keeps the rows the phone has, it does not invent any: ' + grown.stored);

  await p.reload({ waitUntil: 'load' });
  await p.waitForTimeout(1600);
  const grownBack = await read();
  assert.equal(grownBack.chip, 'History size: 100', 'a bigger size survives the next open too: ' + grownBack.chip);
  assert.equal(grownBack.stored, 20, 'with the same twenty videos kept');

  assert.deepEqual(thrown, [], 'the page throws nothing through any of this: ' + JSON.stringify(thrown));
  console.log('PASS the history size and the trim it makes both survive a reload, in both directions.');
}).catch((e) => { console.error(e); process.exitCode = 1; });
