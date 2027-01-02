// Round 17645 (lane w30): "Clear watched" counts the rows the app itself marks watched.
//
// The app badges a row "✓ Watched" when the video is done, or its history row says done, or its history row reached the app's
// own finish point (t >= dur - 5). Three "Clear watched" controls each used a narrower rule, so on main a row badged watched
// was not watched as far as the control was concerned: Watch later and favourites answered "No watched videos in ..." over a
// badged row, and Recently watched answered "No finished videos in history." over two of them.
//
// For each card the guard holds three things: (a) a row the app badges watched is cleared and the note names it; (b) with no
// watched row at all the card says its own no-watched line instead of staying silent; (c) a row that is not watched is still
// there afterwards. Watch later and favourites say their line in the toast; Recently watched says it in #libError, which is
// where that card has always put it. Every notice is polled every 200 ms for three seconds (fleet rule 39).
const assert = require('node:assert');
const harness = require('./round538-harness.cjs');

const CARDS = {
  later: { button: 'laterClrWBtn', rows: '#laterList li.lib-item', list: 'later', lineIds: ['vpToast'], line: 'No watched videos in Watch later.' },
  favs: { button: 'favClrWBtn', rows: '#favList li.lib-item', list: 'favs', lineIds: ['vpToast'], line: 'No watched videos in favourites.' },
  hist: { button: 'histDoneBtn', rows: '#histList li.lib-item', list: 'hist', lineIds: ['vpToast', 'libError'], line: 'No finished videos in history.' },
};

// near = watched to the app's own finish point (598 of 600 s), done flag not set
const seed = (p, key, near) => p.evaluate(([key, near]) => {
  localStorage.clear();
  localStorage.setItem('vp-tour.v1', '1');
  localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', lowFxHinted: true, langPick360: true, histCap395: 20 }));
  const now = Date.now();
  const item = (id, title) => ({ id, title, ts: now - 60000, t: 0, dur: 600 });
  const histRow = (id, title, t) => ({ id, title, ts: now - 120000, t, dur: 600, done: false });
  const lib = { queue: [], favs: [], later: [], hist: [] };
  if (key === 'later') { lib.later = [item('llllllllll1', 'Nearly finished'), item('llllllllll2', 'Barely started')]; lib.hist = [histRow('llllllllll1', 'Nearly finished', near ? 598 : 40), histRow('llllllllll2', 'Barely started', 40)]; }
  if (key === 'favs') { lib.favs = [item('ffffffffff1', 'Nearly finished fav'), item('ffffffffff2', 'Barely started fav')]; lib.hist = [histRow('ffffffffff1', 'Nearly finished fav', near ? 598 : 40), histRow('ffffffffff2', 'Barely started fav', 40)]; }
  if (key === 'hist') { lib.hist = [histRow('hhhhhhhhhh1', 'Nearly finished hist', near ? 598 : 40), histRow('hhhhhhhhhh2', 'Barely started hist', 40)]; }
  localStorage.setItem('vp-library.v1', JSON.stringify(lib));
}, [key, near]);

const readLine = (p, id) => p.evaluate((id) => {
  const el = document.getElementById(id);
  if (!el) return '';
  return (el.textContent || '').replace(/\s+/g, ' ').trim();
}, id);

const poll = async (p, ids, ms) => {
  const seen = [];
  const end = Date.now() + ms;
  while (Date.now() < end) {
    await p.waitForTimeout(200);
    for (const id of ids) {
      const t = await readLine(p, id);
      if (t && seen.indexOf(t) < 0) seen.push(t);
    }
  }
  return seen;
};

const count = (p, sel) => p.evaluate((sel) => document.querySelectorAll(sel).length, sel);

const press = (p, id) => p.evaluate((id) => { const b = document.getElementById(id); if (!b) return false; b.click(); return true; }, id);

const openAll = async (p) => { await p.evaluate(() => { document.querySelectorAll('details').forEach((d) => { d.open = true; }); }); await p.waitForTimeout(700); };

const run = (key) => async ({ p, boot }) => {
  const card = CARDS[key];

  // (a) the row the app badges watched is cleared
  await seed(p, key, true);
  await boot();
  await p.waitForTimeout(2000);
  await openAll(p);
  const badged = await p.evaluate((sel) => [...document.querySelectorAll(sel)].filter((r) => !!r.querySelector('.watched-badge')).length, card.rows);
  assert.ok(badged >= 1, 'premise: ' + key + ' draws a row the app badges watched: ' + badged);
  const before = await count(p, card.rows);
  assert.ok(await press(p, card.button), 'premise: the clear-watched control for ' + key + ' is on the page');
  const said = await poll(p, card.lineIds, 3000);
  const after = await count(p, card.rows);
  assert.ok(after < before, key + ': a row badged watched was not cleared (' + before + ' -> ' + after + ', said ' + JSON.stringify(said) + ')');
  assert.ok(said.some((t) => /1|removed|cleared/i.test(t)), key + ': the clear said nothing about what it did: ' + JSON.stringify(said));
  console.log('GREEN ' + key + ' (a): ' + badged + ' badged row(s), ' + before + ' -> ' + after + ' rows | ' + JSON.stringify(said));

  // (c) a row that is not watched is still there - and (b) the card says its own no-watched line instead of staying silent
  await seed(p, key, false);
  await boot();
  await p.waitForTimeout(2000);
  await openAll(p);
  const badged2 = await p.evaluate((sel) => [...document.querySelectorAll(sel)].filter((r) => !!r.querySelector('.watched-badge')).length, card.rows);
  assert.strictEqual(badged2, 0, 'premise: nothing on ' + key + ' is badged watched in this seed: ' + badged2);
  const before2 = await count(p, card.rows);
  assert.ok(await press(p, card.button), 'premise: the control for ' + key + ' is on the page (second seed)');
  const said2 = await poll(p, card.lineIds, 3000);
  const after2 = await count(p, card.rows);
  assert.strictEqual(after2, before2, key + ': a row that is not watched was removed (' + before2 + ' -> ' + after2 + ')');
  const words = await p.evaluate((line) => (window.T || ((x) => x))(line), card.line);
  assert.ok(said2.indexOf(words) >= 0, key + ': with nothing watched the card did not say "' + words + '": ' + JSON.stringify(said2));
  console.log('GREEN ' + key + ' (b+c): nothing badged, ' + before2 + ' rows kept, line "' + words + '" | ' + JSON.stringify(said2));
};

(async () => {
  const only = process.env.VP_TEST_CARD ? process.env.VP_TEST_CARD.split(',') : ['later', 'favs', 'hist'];
  for (const key of only) await harness(run(key.trim()));
})().catch((e) => { console.error('HARNESS-FAIL', e && e.message); process.exit(1); });
