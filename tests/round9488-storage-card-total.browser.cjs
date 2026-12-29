// Round 9488 (w2): the storage card's summary says how much and how many.
//
// The card listed the eight biggest entries, biggest first, and said nothing about the whole: a person opening
// Settings to find out what this app is holding had to add the column up, and the number of stores never appeared
// at all. The summary - the one line that is visible with the card closed - carries both now, in the same size
// shape as the column (round 9485's).
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  // A few stores of known size, written the way the app writes them.
  await p.evaluate(() => {
    localStorage.setItem('vp-scratch.v1', JSON.stringify('x'.repeat(3000)));
    localStorage.setItem('vp-search-hist.v1', JSON.stringify(Array.from({ length: 40 }, (_, i) => 'query number ' + i)));
    localStorage.setItem('vp-tags.v1', JSON.stringify({ a: ['tag1', 'tag2', 'tag3'] }));
  });
  // Round 12978 (w3-storage): the reload waited 120 s for the app's ready flag. When that flag did not arrive the test ate the whole
  // wall and said nothing, which is why the red above went unseen - a hang is not a slow test, it is a test reporting
  // nothing. The wait is bounded, it asks the page to load first, and a missing flag fails with its own sentence.
  async function readyAfterReload() {
    await p.reload({ waitUntil: 'load' });
    try {
      await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 20000 });
      return true;
    } catch (e) {
      await p.waitForTimeout(1000);
      try { await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 10000 }); return true; } catch (e2) { return false; }
    }
  }
  assert.ok(await readyAfterReload(), 'the app reached its ready flag after the reload within 30 s, rather than the test hanging on a 120 s wait');
  await p.evaluate(() => { document.querySelectorAll('section.collapsible.sec-collapsed').forEach((s) => { const t = s.querySelector('.sec-toggle'); if (t) t.click(); }); });
  await p.waitForTimeout(900);

  const got = await p.evaluate(() => {
    const sum = document.getElementById('storageSum298');
    let n = 0, bytes = 0;
    for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.indexOf('vp-') === 0) { n++; bytes += k.length + String(localStorage.getItem(k) || '').length; } }
    return { text: sum ? sum.textContent.trim() : null, n: n, bytes: bytes };
  });

  assert.ok(got.text && got.text.indexOf('Manage app storage') === 0, 'the summary still says what the card is (' + got.text + ')');
  assert.ok(got.text.indexOf(String(got.n)) >= 0, 'the summary says how many stores there are (' + got.n + ' in "' + got.text + '")');
  assert.ok(/[\d.]+\s?(KB|MB)/.test(got.text), 'the summary says how much it all is (' + got.text + ')');
  assert.ok(got.text.indexOf('entries') >= 0 || got.text.indexOf('entry') >= 0, 'the count is named (' + got.text + ')');

  // The size it states is the same size the column states for the whole.
  // Round 12978 (w3-storage): this test compared __vpSize9485's plain space against a summary that joins the figure to its unit with
  // non-breaking spaces (round 9425), so it has been red since that round - and on a clean base it hung instead, which is
  // why nobody saw the red. Both sides are normalised now: the next change to that summary does not have to know which
  // space the code chose. An inherited red is not a passing test, it is a test nobody is looking at.
  const norm = (s) => String(s == null ? '' : s).replace(/[\u00a0\u2007\u202f]/g, ' ');
  const expected = await p.evaluate((bytes) => (typeof window.__vpSize9485 === 'function' ? window.__vpSize9485(bytes) : null), got.bytes);
  assert.ok(expected && norm(got.text).indexOf(norm(expected)) >= 0, 'the total uses the column\'s size shape (' + expected + ' in "' + got.text + '")');

  // And it is translated like the rest of the card.
  await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}'); s.lang = 'hi'; s.langPick360 = true; localStorage.setItem('vp-prefs.v1', JSON.stringify(s)); });
  // Round 12978 (w3-storage): the reload waited 120 s for the app's ready flag. When that flag did not arrive the test ate the whole
  // wall and said nothing, which is why the red above went unseen - a hang is not a slow test, it is a test reporting
  // nothing. The wait is bounded, it asks the page to load first, and a missing flag fails with its own sentence.
  async function readyAfterReload() {
    await p.reload({ waitUntil: 'load' });
    try {
      await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 20000 });
      return true;
    } catch (e) {
      await p.waitForTimeout(1000);
      try { await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 10000 }); return true; } catch (e2) { return false; }
    }
  }
  assert.ok(await readyAfterReload(), 'the app reached its ready flag after the reload within 30 s, rather than the test hanging on a 120 s wait');
  await p.evaluate(() => { document.querySelectorAll('section.collapsible.sec-collapsed').forEach((s) => { const t = s.querySelector('.sec-toggle'); if (t) t.click(); }); });
  await p.waitForTimeout(800);
  const hi = await p.evaluate(() => (document.getElementById('storageSum298') || {}).textContent.trim());
  assert.ok(/[\u0900-\u097F]/.test(hi), 'hi: the summary is in Hindi (' + hi + ')');
  assert.ok(/[\d.]+\s?(KB|MB)/.test(hi), 'hi: the size is still there (' + hi + ')');

  assert.deepEqual(errors, []);
  console.log('PASS the storage card says how many stores it holds and how big they are, in the column\'s size shape');
}).catch((e) => { console.error(e); process.exitCode = 1; });
