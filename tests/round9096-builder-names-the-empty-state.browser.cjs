// Round 9096: the library search builder printed "Matches: 0" and stopped there, both when nothing was saved yet
// and when the rules matched nothing. Zero is a state to name with the next step in it, so the status line says
// which of the two it is - save a video, or change a rule / reset the builder, whose Reset chip is right there -
// and the count line speaks only when there is something to count.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const deva = /[\u0900-\u097F]/;
  const NOTHING = 'No saved videos yet. Save one and it shows up here.';
  const NORULES = 'No saved video matches these rules. Change one, or reset the builder.';

  const open = () => p.evaluate(() => { const c = document.getElementById('searchBuilder487'); c.open = true; c.dispatchEvent(new Event('toggle')); });
  const read = () => p.evaluate(() => ({
    status: (document.querySelector('#searchBuilder487 p.hint[role=status]') || {}).textContent.trim(),
    preview: [...document.querySelectorAll('#searchBuilder487 .sb-preview487 li')].length,
    reset: (() => { const b = document.getElementById('sbReset487'); return !!b && b.checkVisibility() && !b.disabled; })(),
  }));
  const seed = (rows) => p.evaluate((r) => {
    const now = Date.now();
    const mk = (id, t) => ({ id, title: t, dur: 600, ts: now - 10 });
    if (!r) { localStorage.removeItem('vp-library.v1'); return; }
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [mk('qqqqqqqqqq1', 'Queue jazz night')], later: [mk('llllllllll1', 'Later piano talk')], favs: [mk('ffffffffff1', 'Fav jazz clip')], hist: [] }));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true }));
  }, rows);
  const words = (w) => p.evaluate((v) => { const i = document.getElementById('sbWords487'); i.value = v; i.dispatchEvent(new Event('input', { bubbles: true })); }, w);

  // Nothing saved: the builder says so and names the step, instead of counting zero.
  await seed(false);
  await boot();
  await open();
  await p.waitForTimeout(400);
  const empty = await read();
  assert.equal(empty.status, NOTHING, 'an empty library is named, not counted (' + empty.status + ')');
  assert.doesNotMatch(empty.status, /Matches: 0/, 'and no zero count is printed');

  // Three saved videos: the count is back, and so is the preview.
  await seed(true);
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(600);
  await open();
  await p.waitForTimeout(300);
  const three = await read();
  assert.equal(three.status, 'Matches: 3', 'the count reports what is there (' + three.status + ')');
  assert.equal(three.preview, 3, 'and the preview lists them (' + three.preview + ')');

  // Rules that match nothing: the state is named and the way out is on screen.
  await words('zzzznomatch');
  await p.waitForTimeout(300);
  const none = await read();
  assert.equal(none.status, NORULES, 'no match names the rules and the next step (' + none.status + ')');
  assert.doesNotMatch(none.status, /Matches: 0/, 'and no zero count is printed');
  assert.equal(none.preview, 0, 'the preview is empty');
  assert.equal(none.reset, true, 'the Reset chip the sentence names is there and usable');

  // The named step works: Reset puts the count back.
  await p.evaluate(() => document.getElementById('sbReset487').click());
  await p.waitForTimeout(300);
  const after = await read();
  assert.equal(after.status, 'Matches: 3', 'Reset brings the count back (' + after.status + ')');

  // Hindi: the no-match sentence is the page's language, not the English one.
  await p.locator('#langBtn').click();
  await p.waitForFunction(() => document.getElementById('langBtn').getAttribute('aria-busy') === 'false', null,{timeout:30000});
  await p.waitForTimeout(900);
  await words('zzzznomatch');
  await p.waitForTimeout(300);
  const hi = await read();
  assert.ok(deva.test(hi.status), 'the no-match sentence is translated (' + hi.status + ')');
  assert.ok(!/Change one, or reset/.test(hi.status), 'and not the English words (' + hi.status + ')');

  assert.deepEqual(errors, []);
  console.log('PASS the library search builder names an empty result instead of printing Matches: 0');
}).catch((e) => { console.error(e); process.exitCode = 1; });
