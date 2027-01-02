// Run: node tests/round12744-play-next-works-on-a-freshly-loaded-page.browser.cjs
// Round 12744 (queue lane): Play next on a queue row does nothing at all on a freshly loaded page. queuePlayNext looked its
// row up with lib.queue.indexOf(item) - by identity - and the item a row captures is not the object lib.queue holds after
// the boot's own save and round 7472's cross-tab merge replace it. indexOf answers -1, the function returns without a
// word, and the chip is inert. Remove a row first and the repaint hands the rows the live objects, which is why every
// existing test of Play next passes: the repaint hides it. This guard clicks the chip on a page nobody has repainted.
const assert = require('node:assert/strict');
const path = require('node:path');
const harness = require('./round538-harness.cjs');
const fake = require('./fake-player-iframe.cjs');
process.chdir(path.join(__dirname, '..'));

const A = 'dQw4w9WgXcQ', B = 'aqz-KE-bpKQ', C = 'jNQXAC9IVRw', D = '9bZkp7q19f0';

(async () => {
  await harness(async ({ p }) => {
    await p.evaluate((ids) => {
      const pr = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}');
      pr.upnextSecs = 5; pr.autoCont = true; pr.lang = 'en'; pr.langPick360 = true; pr.lowFxHinted = true;
      localStorage.setItem('vp-prefs.v1', JSON.stringify(pr));
      localStorage.setItem('vp-library.v1', JSON.stringify({
        queue: [
          { id: ids.A, title: 'Video A' }, { id: ids.B, title: 'Video B' },
          { id: ids.C, title: 'Video C' }, { id: ids.D, title: 'Video D' },
        ], favs: [], hist: [], later: [],
      }));
    }, { A, B, C, D });
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForTimeout(1500);
    await fake.install(p);

    const store = () => p.evaluate(() => (JSON.parse(localStorage.getItem('vp-library.v1') || '{}').queue || []).map((x) => x.id));
    const strip = () => p.evaluate(() => (document.getElementById('upnext3') || {}).textContent || '');

    // Play the first row, so the row asked to play next has somewhere to go.
    await p.evaluate((v) => {
      const b = document.querySelector('#queueList .lib-item[data-vid="' + v + '"] .lib-open');
      if (b) b.click();
    }, A);
    await p.waitForFunction((v) => String((document.querySelector('#url, #linkInput, input[type="url"]') || {}).value || '').indexOf(v) >= 0, A, { timeout: 20000 });
    await p.waitForTimeout(500);
    assert.deepEqual(await store(), [A, B, C, D], 'nothing has moved yet: ' + JSON.stringify(await store()));

    // Press Play next on the third row, through the row's own chip, on a page that has not been repainted since load.
    const pressed = await p.evaluate((v) => {
      const row = document.querySelector('#queueList .lib-item[data-vid="' + v + '"]');
      if (!row) return 'no row';
      const chip = Array.prototype.slice.call(row.querySelectorAll('button'))
        .filter((b) => (b.textContent || '').trim() === 'Play next')[0];
      if (!chip) return 'no chip: ' + Array.prototype.slice.call(row.querySelectorAll('button')).map((b) => (b.textContent || '').trim()).join(',');
      chip.click();
      return 'clicked';
    }, C);
    assert.equal(pressed, 'clicked', 'the row carries a Play next chip: ' + pressed);
    await p.waitForTimeout(700);

    assert.deepEqual(await store(), [A, C, B, D],
      'Play next on a fresh page moves the row to second place: ' + JSON.stringify(await store()));
    assert.match(await strip(), /Plays after this:Video C/, 'and the up-next strip names it first: ' + JSON.stringify(await strip()));

    // The row that is playing has nothing to do: it still answers rather than doing nothing.
    const same = await p.evaluate((v) => {
      const row = document.querySelector('#queueList .lib-item[data-vid="' + v + '"]');
      const chip = Array.prototype.slice.call(row.querySelectorAll('button')).filter((b) => (b.textContent || '').trim() === 'Play next')[0];
      if (!chip) return 'no chip';
      chip.click(); return 'clicked';
    }, A);
    assert.equal(same, 'clicked', 'the playing row carries the chip too');
    await p.waitForTimeout(400);
    assert.deepEqual(await store(), [A, C, B, D], 'and pressing it on the playing row changes nothing: ' + JSON.stringify(await store()));
  });
  console.log('PASS round 12744: Play next works on a freshly loaded page, and the playing row still answers.');
})().catch((e) => { console.error('FAIL round 12744:', e && e.message); process.exit(1); });
