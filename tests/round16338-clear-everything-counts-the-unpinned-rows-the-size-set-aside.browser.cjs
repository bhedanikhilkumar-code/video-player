// Round 16338 (w31): Clear everything counts the unpinned rows the size set aside.
//
// Measured on the tip that carries 16294 at 390x844, the history size at 20, the store holding 20 pinned rows and 5
// unpinned rows the size set aside: "Clear everything" said "Every row in history is pinned - unpin one first." and
// removed nothing - the store came back with all 25 rows, five of them unpinned.
//
// The guard pins, at 390 and at 320: the clear goes ahead over a history whose drawn rows are all pinned but whose store
// holds five unpinned rows, the five leave the device, the pinned twenty stay and the note counts the five - and a
// history where every row really is pinned still refuses.
// GUARD-BUDGET: 240 s
const assert = require('node:assert/strict');
const path = require('node:path');
const harness = require('./round538-harness.cjs');
process.chdir(path.join(__dirname, '..'));

const now = Date.now();
// 20 pinned rows drawn, and 5 unpinned rows the size of 20 sets aside
function mixed() {
  const h = [];
  for (let i = 0; i < 20; i++) h.push({ id: 'pinvid' + String(i).padStart(5, '0'), title: 'pinned video ' + i, ts: now - i * 60000, t: 40, dur: 600, done: false, keep320: true });
  for (let i = 0; i < 5; i++) h.push({ id: 'freevid' + String(i).padStart(4, '0'), title: 'unpinned video ' + i, ts: now - (i + 1) * 7200000, t: 40, dur: 600, done: false });
  return h;
}
// every row on the device is pinned, the set-aside ones too
function allPinned() {
  const h = mixed();
  h.forEach((x) => { x.keep320 = true; });
  return h;
}

(async () => {
  await harness(async ({ p, boot }) => {
    await boot();
    const seed = async (h) => {
      await p.evaluate((rows) => {
        localStorage.clear();
        localStorage.setItem('vp-tour.v1', '1');
        localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', histCap395: 20 }));
        localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: rows, qcur: 0 }));
      }, h);
      await p.reload({ waitUntil: 'domcontentloaded' });
      await p.waitForFunction(() => document.querySelectorAll('#histList li[data-vid]').length > 0, null, { timeout: 60000 });
      await p.evaluate(() => { const c = document.getElementById('vpToastClose'); if (c) c.click(); window.vpConfirm = async () => true; });
    };
    const stored = () => p.evaluate(() => { try { const s = JSON.parse(localStorage.getItem('vp-library.v1') || 'null'); return s && Array.isArray(s.hist) ? s.hist : []; } catch (e) { return []; } });
    const note = () => p.evaluate(() => new Promise((r) => {
      const t0 = Date.now();
      const tick = () => {
        const t = document.getElementById('vpToast');
        const s = t ? (t.textContent || '').trim() : '';
        if (/History cleared|Every row in history is pinned/.test(s) || Date.now() - t0 > 8000) return r(s);
        setTimeout(tick, 200);
      };
      tick();
    }));

    for (const width of [390, 320]) {
      await p.setViewportSize({ width, height: 844 });
      await seed(mixed());
      assert.equal((await stored()).length, 25, '(' + width + ') the store holds twenty pinned rows and five unpinned ones');
      await p.click('#clearHistBtn');
      const said = await note();
      assert.ok(!/Every row in history is pinned/.test(said), '(' + width + ') the clear does not refuse a history with five unpinned rows: ' + JSON.stringify(said));
      assert.match(said, /History cleared/, '(' + width + ') the clear says it went: ' + JSON.stringify(said));
      assert.match(said, /5 videos/, '(' + width + ') and counts the five unpinned rows the size set aside: ' + JSON.stringify(said));
      const after = await stored();
      assert.equal(after.filter((x) => x.keep320 !== true).length, 0, '(' + width + ') the five unpinned rows left the device: ' + JSON.stringify(after.length));
      assert.equal(after.filter((x) => x.keep320 === true).length, 20, '(' + width + ') and the pinned twenty stay: ' + JSON.stringify(after.length));
    }

    // a history where every row really is pinned still refuses
    await p.setViewportSize({ width: 390, height: 844 });
    await seed(allPinned());
    await p.click('#clearHistBtn');
    const saidPin = await note();
    assert.match(saidPin, /Every row in history is pinned/, 'a history where every row is pinned still refuses: ' + JSON.stringify(saidPin));
    assert.equal((await stored()).length, 25, 'and nothing was removed: ' + JSON.stringify((await stored()).length));
    console.log('PASS clear-everything-counts-the-unpinned-rows-the-size-set-aside: the clear takes them and keeps the pinned rows, at 390 and at 320');
  });
})().catch((e) => { console.error(e && e.stack || e); process.exit(1); });
