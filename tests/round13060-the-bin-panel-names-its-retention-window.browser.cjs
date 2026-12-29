// Round NNNNN (w19): the Recently removed panel names the retention window it enforces.
//
// The panel states one limit and stays silent about the other. The 20-row cap is named when it bites, and a row that
// actually expires is named in the load line - but the 30-day window itself is stated nowhere on the panel, so a row
// 25 days old looks permanent and vanishes the next day with nothing to warn the person looking at it. The guard
// asserts the property rather than the sentence: measure the window the app enforces, then require the panel to state
// that number with a fresh bin where nothing has expired yet, in English, Hindi and Gujarati.
const assert = require('node:assert');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const DAY = 86400000, HOUR = 3600000;
  const seed = (a) => p.evaluate((x) => {
    const now = Date.now();
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: x.lang, langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
    localStorage.setItem('vp-bin.v1', JSON.stringify(x.rows.map((r, i) => ({
      list: 'favs', at: now - r.age, item: { id: 'binwin0000' + (i + 1), title: r.title }
    }))));
  }, { lang: a.lang, rows: a.rows.map((r) => ({ age: r.age, title: r.title })) });
  const panel = () => p.evaluate(() => (document.getElementById('binPanel') || {}).textContent || '');
  const reload = async () => {
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
    await p.waitForTimeout(600);
    await p.click('#binBtn');
    await p.waitForTimeout(700);
  };

  // 1. the window the app enforces, measured: a row an hour inside 30 days stays, one an hour past it goes
  await seed({ lang: 'en', rows: [{ age: 30 * DAY - HOUR, title: 'Just inside' }, { age: 30 * DAY + HOUR, title: 'Just outside' }] });
  await boot();
  await p.waitForTimeout(800);
  const kept = await p.evaluate(() => (JSON.parse(localStorage.getItem('vp-bin.v1') || '[]') || []).length);
  assert.equal(kept, 1, 'the load keeps the row inside the window and drops the one past it, so the window is 30 days: ' + kept);

  // 2. a bin with rows and nothing expired: the panel has to state the window itself
  const fresh = { lang: 'en', rows: [{ age: 2 * HOUR, title: 'Removed this morning' }, { age: 3 * HOUR, title: 'Removed earlier' }] };
  await seed(fresh);
  await reload();
  const en = await panel();
  const m = en.match(/(\d+)\s*days?/i);
  assert.ok(m, 'the panel states the retention window it enforces, not only a row\'s age: ' + JSON.stringify(en.slice(0, 300)));
  const stated = Number(m[1]);
  assert.equal(stated, 30, 'and the number it states is the window the filter enforces, not another one: ' + stated);

  // 3. the same statement in the other two languages
  for (const lang of ['hi', 'gu']) {
    await seed({ lang, rows: fresh.rows });
    await reload();
    const t = await panel();
    assert.ok(t.indexOf(String(stated)) >= 0, 'the panel states the same window on ' + lang + ': ' + JSON.stringify(t.slice(0, 300)));
    assert.notEqual(t.trim(), en.trim(), 'and says it in ' + lang + ', not in English: ' + JSON.stringify(t.slice(0, 200)));
  }
  console.log('PASS the bin panel names the retention window it enforces, in all three languages');
}).catch((e) => { console.error(e); process.exitCode = 1; });
