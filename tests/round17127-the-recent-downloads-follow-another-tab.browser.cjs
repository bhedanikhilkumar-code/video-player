// Round 17127 (w3-storage): the recent-downloads card was the one list in the app that did not follow another tab.
// Measured on the tip: tab A cleared the download history (store 0) and tab B kept drawing its three rows, and B's Clear
// then emptied them without the question the app promises (its own handler reads the store, found none, and asked
// nothing). Every other list in the app re-reads its store on a storage event; this one had no listener at all.
const assert = require('node:assert/strict');
const R = __dirname + '/';
require(R + 'round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await boot();
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
    localStorage.setItem('vp-dl-hist', JSON.stringify([
      { url: 'https://youtu.be/aaaaaaaaaaa', kind: 'mp4', t: Date.now() - 3000, title: 'One' },
      { url: 'https://youtu.be/bbbbbbbbbbb', kind: 'mp4', t: Date.now() - 2000, title: 'Two' },
      { url: 'https://youtu.be/ccccccccccc', kind: 'mp3', t: Date.now() - 1000, title: 'Three' },
    ]));
  });
  await boot();
  await p.waitForTimeout(800);
  const origin = new URL(p.url()).origin;
  const B = await p.context().newPage();
  await B.goto(origin + '/?tab=b', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await B.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await B.waitForTimeout(900);
  const drawn = (pg) => pg.evaluate(() => {
    const w = document.getElementById('dlHistWrap'), l = document.getElementById('dlHist');
    let store = -1; try { store = (JSON.parse(localStorage.getItem('vp-dl-hist') || '[]') || []).length; } catch (e) { store = -1; }
    return { hidden: !!(w && w.hidden), rows: l ? l.querySelectorAll('li').length : -1, store: store };
  });
  const first = await drawn(B);
  assert.equal(first.rows, 3, 'the other tab draws the three downloads first: ' + JSON.stringify(first));
  await p.bringToFront();
  await p.evaluate(() => { const b = document.getElementById('dlHistClear'); if (b) { b.scrollIntoView({ block: 'center' }); b.click(); } });
  await p.waitForTimeout(700);
  const pressed = await p.evaluate(() => {
    const vis = (e) => { const r = e.getBoundingClientRect(); return r.height > 0 && r.width > 0; };
    const box = [...document.querySelectorAll('dialog,[role=dialog],.sheet,.modal,[class*=confirm],#vpAskBg')].filter(vis)[0];
    if (!box) return 'no box';
    const b = [...box.querySelectorAll('button')].filter(vis).find((x) => /^clear$/i.test((x.textContent || '').trim()));
    if (!b) return 'no clear';
    b.click(); return 'pressed clear';
  });
  assert.equal(pressed, 'pressed clear', 'the clear question was on screen to answer');
  await p.waitForTimeout(900);
  const afterA = await drawn(p);
  assert.equal(afterA.store, 0, 'the clear empties the device list: ' + JSON.stringify(afterA));
  assert.equal(afterA.rows, 0, 'and the tab that cleared stops drawing them: ' + JSON.stringify(afterA));
  await B.bringToFront();
  let afterB = null;
  for (let i = 0; i < 20; i++) { afterB = await drawn(B); if (afterB.rows === 0) break; await B.waitForTimeout(150); }
  assert.equal(afterB.store, 0, 'the device holds no download rows');
  assert.equal(afterB.rows, 0, 'the other tab stops drawing the rows the device no longer holds: ' + JSON.stringify(afterB));
  assert.ok(afterB.hidden, 'and the card goes away with them: ' + JSON.stringify(afterB));
  assert.deepEqual(errors, []);
  console.log('PASS the recent downloads follow another tab');
}).catch((e) => { console.error(e); process.exitCode = 1; });
