// Round 17236 (w3-storage): two tabs and the ratings - clearing them in one empties the other tab's average line.
// Measured on the tip: A pressed "Clear ratings", the store went {} and B's "Average rating: 4.5 ★ · 2 rated" line hid
// itself within a second. The ratings store has no storage listener of its own in the bundle, so the repaint comes from
// somewhere else and a refactor could drop it: the line would then keep claiming an average over ratings the device no
// longer holds.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ favs: [{ id: 'aaaaaaaaaaa', title: 'Alpha' }, { id: 'bbbbbbbbbbb', title: 'Beta' }], later: [], hist: [], queue: [], pls: [] }));
    localStorage.setItem('vp-rate.v1', JSON.stringify({ aaaaaaaaaaa: 4, bbbbbbbbbbb: 5 }));
  });
  await p.reload({ waitUntil: 'load' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
  await p.waitForTimeout(900);
  const B = await p.context().newPage();
  B.setDefaultTimeout(30000);
  await B.goto(new URL(p.url()).origin + '/?tab=b', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await B.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await B.waitForTimeout(900);
  const line = (pg) => pg.evaluate(() => {
    const el = document.getElementById('favRateLine');
    let store = null; try { store = JSON.parse(localStorage.getItem('vp-rate.v1') || 'null'); } catch (e) {}
    return { hidden: el ? !!el.hidden : null, text: el ? (el.textContent || '').trim() : '', store: store };
  });
  const first = await line(p);
  assert.equal(first.hidden, false, 'premise: the first tab draws the average line - ' + JSON.stringify(first));
  assert.match(first.text, /4\.5/, 'premise: over the two ratings on the device - ' + JSON.stringify(first.text));
  const second = await line(B);
  assert.equal(second.hidden, false, 'premise: and so does the second tab - ' + JSON.stringify(second));
  await p.bringToFront();
  const pressed = await p.evaluate(() => { const b = document.getElementById('favClearRatedBtn'); if (!b) return false; b.scrollIntoView({ block: 'center' }); b.click(); return true; });
  assert.ok(pressed, 'the clear-ratings chip was on screen to press');
  await p.waitForTimeout(700);
  assert.deepEqual((await line(p)).store, {}, 'the device holds no ratings after the clear');
  await B.bringToFront();
  let after = null;
  for (let i = 0; i < 20; i++) { after = await line(B); if (after.hidden === true) break; await B.waitForTimeout(150); }
  assert.deepEqual(after.store, {}, 'the second tab sees the empty ratings store');
  assert.equal(after.hidden, true, 'and its average line goes away with the ratings: ' + JSON.stringify(after));
  assert.equal((after.text || '').trim(), '', 'with no text left behind: ' + JSON.stringify(after.text));
  assert.deepEqual(errors, []);
  console.log('PASS clearing the ratings in one tab empties the other tab\'s average line');
}).catch((e) => { console.error(e); process.exitCode = 1; });
