// Round 13143 (w19): the bin row states how long it has left, not only when it went.
//
// The panel says the bin keeps 30 days and each row says how old the removal is, so the one number a person deciding
// restore-now-or-later needs is left as subtraction - and the oldest row read "29 days ago" whether it had a day left
// or an hour. The guard asserts the property, not the sentence: it measures the window the load filter enforces, then
// requires every row to state the window minus its own age, rounded up, so the number tracks the row rather than the
// string. A row inside its last day says so instead of claiming zero, and the extra text does not push the row's
// Restore chip outside the panel at 320.
// GUARD-BUDGET: 300 s
const assert = require('node:assert');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const DAY = 86400000, HOUR = 3600000;
  const seed = (a) => p.evaluate((x) => {
    const now = Date.now();
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: x.lang, langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
    localStorage.setItem('vp-bin.v1', JSON.stringify(x.rows.map((r) => ({ list: 'favs', at: now - r.age, item: { id: r.id, title: r.title } }))));
  }, { lang: a.lang || 'en', rows: a.rows });
  const reload = async () => {
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
    await p.waitForTimeout(600);
    await p.click('#binBtn');
    await p.waitForTimeout(700);
  };
  const rows = () => p.evaluate(() => Array.from(document.querySelectorAll('#binList .bin-row')).map((r) => r.textContent));

  // 1. the window the app enforces, measured: an hour inside 30 days stays, an hour past it goes
  await seed({ rows: [{ id: 'binleftin01', age: 30 * DAY - HOUR, title: 'Just inside' }, { id: 'binleftout1', age: 30 * DAY + HOUR, title: 'Just outside' }] });
  await boot();
  await p.waitForTimeout(800);
  const kept = await p.evaluate(() => (JSON.parse(localStorage.getItem('vp-bin.v1') || '[]') || []).length);
  assert.equal(kept, 1, 'the load keeps the row inside the window and drops the one past it, so the window is 30 days: ' + kept);
  const WINDOW = 30 * DAY;

  // 2. every row states the days it has left, and that number is the window minus its age, rounded up
  const ages = [1 * HOUR, 3 * DAY, 25 * DAY, 29 * DAY + 23 * HOUR];
  const ids = ['binleft0001', 'binleft0002', 'binleft0003', 'binleft0004'];
  await seed({ rows: ages.map((age, i) => ({ id: ids[i], age, title: 'Removed ' + Math.round(age / HOUR) + 'h ago' })) });
  await reload();
  const texts = await rows();
  assert.equal(texts.length, ages.length, 'all four seeded rows are in the panel: ' + texts.length);
  const stated = [];
  ages.forEach((age, i) => {
    const left = Math.ceil((WINDOW - age) / DAY);
    /* The last day is stated as "less than a day left", the app's own sentence for a row inside its final day, and it
       carries no digit - so the guard reads both forms and counts that one as the day that is left. */
    const m = texts[i].match(/(\d+)\s*days?\s+left/i);
    const less = /less than a day left/i.test(texts[i]);
    assert.ok(m || less, 'row ' + i + ' states how many days it has left before it goes, not only how old it is: ' + JSON.stringify(texts[i]));
    const got = m ? Number(m[1]) : 1;
    stated.push(got);
    assert.equal(got, left, 'row ' + i + ' states the window minus its own age, rounded up (' + left + '), not another number: ' + got);
    assert.ok(got > 0, 'a row inside its last day states the day it has rather than zero: ' + got);
  });
  assert.ok(stated[stated.length - 1] < stated[0], 'the oldest row states fewer days left than the freshest one: ' + JSON.stringify(stated));

  // 3. the number tracks the age rather than a fixed sentence: the same video a day later has a day less
  await seed({ rows: [{ id: 'binleft0005', age: 28 * DAY, title: 'Same video, a day apart' }] });
  await reload();
  const at28 = (await rows())[0].match(/(\d+)\s*days?\s+left/i);
  assert.ok(at28, 'the row states its deadline when it is two days out: ' + JSON.stringify((await rows())[0]));
  await seed({ rows: [{ id: 'binleft0005', age: 29 * DAY, title: 'Same video, a day apart' }] });
  await reload();
  const at29raw = (await rows())[0];
  const at29m = at29raw.match(/(\d+)\s*days?\s+left/i);
  assert.ok(at29m || /less than a day left/i.test(at29raw), 'the row states its deadline when it is one day out: ' + JSON.stringify(at29raw));
  const at29 = at29m || [null, '1'];
  assert.equal(Number(at28[1]) - Number(at29[1]), 1, 'one day of age costs the row exactly one day of its deadline: ' + at28[1] + ' then ' + at29[1]);

  // 4. the same deadline in the other two languages, so the number is not English-only
  for (const lang of ['hi', 'gu']) {
    await seed({ lang, rows: [{ id: 'binleft0006', age: 25 * DAY, title: 'Paanch din baaki' }] });
    await reload();
    const t = (await rows())[0];
    assert.ok(t.indexOf('5') >= 0, 'the row states its five days left on ' + lang + ': ' + JSON.stringify(t));
    assert.ok(!/days?\s+left/i.test(t), 'and says it in ' + lang + ', not in English: ' + JSON.stringify(t));
  }

  // 5. the added text does not push the row's own Restore chip outside the panel at 320
  await seed({ rows: [{ id: 'binleft0007', age: 29 * DAY + 23 * HOUR, title: 'A very long title that keeps going for a while so the row has to deal with it somehow' }] });
  await reload();
  await p.setViewportSize({ width: 320, height: 780 });
  await p.waitForTimeout(500);
  const box = await p.evaluate(() => {
    const panel = document.getElementById('binPanel').getBoundingClientRect();
    const row = document.querySelector('#binList .bin-row');
    const btn = row.querySelector('button').getBoundingClientRect();
    return { panelRight: Math.round(panel.right), rowRight: Math.round(row.getBoundingClientRect().right), btnRight: Math.round(btn.right), doc: document.documentElement.scrollWidth, inner: window.innerWidth };
  });
  assert.ok(box.rowRight <= box.panelRight + 1, 'the row stays inside the panel at 320 with the deadline on it: ' + JSON.stringify(box));
  assert.ok(box.btnRight <= box.panelRight + 1, 'the Restore chip stays inside the panel at 320: ' + JSON.stringify(box));
  assert.ok(box.doc <= box.inner + 1, 'the page does not scroll sideways at 320: ' + JSON.stringify(box));

  console.log('PASS every bin row states the days it has left, from the window the load filter enforces');
}).catch((e) => { console.error(e); process.exitCode = 1; });
