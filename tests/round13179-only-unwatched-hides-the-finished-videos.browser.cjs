// Round 13179 (w6): the "Only unwatched" chip on Watch later, measured rather than assumed.
//
// The chip promises to show only the videos in Watch later that have not been finished, and its own line says so when it is
// pressed. The setting is off by default and no test in the tree named it. w19 measured it clean, both directions and across
// a reload; this is that measurement, so the next change to the Watch later render cannot break it silently.
//
// What is driven: Watch later holds one finished video and one unfinished one; the chip is pressed on and off and the rows
// are counted, then the page is reloaded with the chip left on and the rows are counted again.
// Run: NODE_PATH=/tmp/vp6/node_modules node tests/round13179-only-unwatched-hides-the-finished-videos.browser.cjs
const harness = require('./round538-harness.cjs');

const rows = (p) => p.locator('#laterList li');

harness(async ({ p, c, boot }) => {
  await c.addInitScript(() => {
    if (location.hostname !== 'localhost') return;
    try {
      localStorage.setItem('vp-tour.v1', '1');
      if (!localStorage.getItem('vp-prefs.v1')) localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
      if (!localStorage.getItem('vp-library.v1')) localStorage.setItem('vp-library.v1', JSON.stringify({
        qcur: null, queue: [], favs: [], playlists: [],
        later: [
          { id: 'dQw4w9WgXcQ', title: 'Watched one' },
          { id: 'oHg5SJYRHA0', title: 'Unwatched one' },
        ],
        hist: [{ id: 'dQw4w9WgXcQ', title: 'Watched one', t: 300, done: true }],
      }));
    } catch (e) {}
  });
  await boot();

  const lib = p.locator('#library');
  if (await lib.count()) await p.evaluate(() => { const el = document.getElementById('library'); if (el && 'open' in el) el.open = true; });
  await p.waitForTimeout(500);

  const chip = p.locator('#laterUnwBtn');
  await chip.waitFor({ timeout: 10000 });
  if ((await chip.getAttribute('aria-pressed')) !== 'false') throw new Error('the chip does not start off');
  if ((await rows(p).count()) !== 2) throw new Error('Watch later does not show both videos with the chip off');

  await chip.click();
  await p.waitForTimeout(400);
  if ((await chip.getAttribute('aria-pressed')) !== 'true') throw new Error('the chip did not turn on');
  if ((await rows(p).count()) !== 1) throw new Error('the chip is on and the finished video is still listed');
  const left = (await rows(p).first().innerText()).replace(/\s+/g, ' ');
  if (!/Unwatched one/.test(left)) throw new Error('the row left is not the unwatched one: ' + left);

  await chip.click();
  await p.waitForTimeout(400);
  if ((await rows(p).count()) !== 2) throw new Error('the chip is off and a video is still hidden');

  // leave it on and reload: the choice is remembered and the list still hides the finished one
  await chip.click();
  await p.waitForTimeout(300);
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(1200);
  await p.evaluate(() => { const el = document.getElementById('library'); if (el && 'open' in el) el.open = true; });
  await p.waitForTimeout(500);
  if ((await p.locator('#laterUnwBtn').getAttribute('aria-pressed')) !== 'true') throw new Error('the chip did not survive the reload');
  if ((await rows(p).count()) !== 1) throw new Error('after the reload the finished video is listed again');

  console.log('Round 13179: Only unwatched hides the finished video, shows it again when off, and survives a reload');
});
