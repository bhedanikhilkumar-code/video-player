// Round 17605 (lane w27): the pointer-rest line names the missing file.
//
// With one device file open the card's "Previous file" and "Next file" cells are disabled, and both point their
// aria-describedby at #dwellStatus432. Measured on the base at 390x844 with one local file: the line read "Pointer rest
// is off. Buttons still work with a click or keyboard." - it described pointer rest while the cells were dead for a
// different reason. The app's own sentence for this state is "No other file in the list." (round 5911's keyboard path).
const assert = require('node:assert/strict');
const path = require('node:path');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const ONE = path.join(__dirname, 'fixtures', 'w17-two-seconds.mp4');
  const TWO = path.join(__dirname, 'fixtures', 'w27-cap-clip.mp4');
  const line = () => p.evaluate(() => ((document.getElementById('dwellStatus432') || {}).textContent || '').trim());
  const cells = () => p.evaluate(() => Array.from(document.querySelectorAll('#dwellCard432 .dwell-action432')).map((b) => ({
    t: (b.textContent || '').trim(), dis: b.disabled, desc: b.getAttribute('aria-describedby'),
  })).filter((c) => /file/i.test(c.t)));

  const open = async (list) => {
    await p.evaluate(() => {
      localStorage.clear();
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-lang-offer.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [], playlists: [] }));
    });
    await boot();
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
    await p.waitForTimeout(1200);
    const [fc] = await Promise.all([p.waitForEvent('filechooser'), p.locator('#lpPickBtn').click()]);
    await fc.setFiles(list);
    await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.duration > 0; }, null, { timeout: 60000 });
    await p.waitForTimeout(1500);
    await p.locator('#dwellCard432 > summary').first().click();
    await p.waitForFunction(() => document.getElementById('dwellCard432').open === true, null, { timeout: 10000 });
    await p.waitForTimeout(400);
  };

  await open([ONE]);
  const one = await cells();
  assert.equal(one.length, 2, 'the card offers its two file cells: ' + JSON.stringify(one));
  assert.ok(one.every((c) => c.dis === true), 'both file cells are disabled with one file: ' + JSON.stringify(one));
  assert.ok(one.every((c) => c.desc === 'dwellStatus432'), 'both point at the card\'s line: ' + JSON.stringify(one));
  const off = await line();
  assert.ok(/Pointer rest is off/.test(off), 'the pointer-rest line is still there: ' + off);
  assert.ok(/No other file in the list\./.test(off), 'and the line names the missing file: ' + off);

  // pointer rest on: both sentences, still not one instead of the other
  await p.evaluate(() => { const b = document.getElementById('dwellEnable432'); if (b && !b.disabled) b.click(); });
  await p.waitForTimeout(500);
  const on = await line();
  assert.ok(/Pointer rest is on/.test(on), 'with pointer rest on the line says so: ' + on);
  assert.ok(/No other file in the list\./.test(on), 'and still names the missing file: ' + on);

  // two files: the sentence must go away, and the next cell must work
  await open([ONE, TWO]);
  const two = await cells();
  assert.ok(two.some((c) => c.dis === false), 'with two files a file cell is enabled: ' + JSON.stringify(two));
  const twoLine = await line();
  assert.ok(!/No other file in the list\./.test(twoLine), 'the line drops the sentence when another file is there: ' + twoLine);
  console.log('one file: ' + JSON.stringify(off) + ' | two files: ' + JSON.stringify(twoLine));
});
