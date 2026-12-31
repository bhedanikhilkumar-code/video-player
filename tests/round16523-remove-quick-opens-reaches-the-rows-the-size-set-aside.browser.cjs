// GUARD-BUDGET: 120 s
// Round 16523 (w31): Remove quick opens reaches the rows the size set aside.
//
// Measured on the tip that carries 16292 at 390x844, the history size at 20, the store holding 20 rows opened past 30 s
// and 5 rows opened for a moment that the size set aside: "Remove quick opens (under 30 s)" said "No quick opens in
// history." and removed nothing - the store came back with all 25 rows, the five quick opens still in it.
//
// The guard pins, at 390 and at 320: the note does not call a history with five quick opens clean, the toast counts the
// five it removed, the store no longer holds them, the twenty other rows stay - and a history with no quick opens still
// says so.
// GUARD-BUDGET: 240 s
const assert = require('node:assert/strict');
const path = require('node:path');
const harness = require('./round538-harness.cjs');
process.chdir(path.join(__dirname, '..'));

const now = Date.now();
// 20 rows opened past 30 s, newest first, and 5 rows opened for a moment that the size of 20 sets aside
function store(withQuick) {
  const h = [];
  for (let i = 0; i < 20; i++) h.push({ id: 'newvid' + String(i).padStart(5, '0'), title: 'recent video ' + i, ts: now - i * 60000, t: 40, dur: 600, done: false });
  if (withQuick) for (let i = 0; i < 5; i++) h.push({ id: 'qkvid' + String(i).padStart(6, '0'), title: 'quick open ' + i, ts: now - (i + 1) * 3600000, t: 5, dur: 600, done: false });
  return h;
}

(async () => {
  await harness(async ({ p, boot }) => {
    await boot();
    const seed = async (withQuick) => {
      await p.evaluate((h) => {
        localStorage.clear();
        localStorage.setItem('vp-tour.v1', '1');
        localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', histCap395: 20 }));
        localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: h, qcur: 0 }));
      }, store(withQuick));
      await p.reload({ waitUntil: 'domcontentloaded' });
      await p.waitForFunction(() => document.querySelectorAll('#histList li[data-vid]').length > 0, null, { timeout: 60000 });
      await p.evaluate(() => { const c = document.getElementById('vpToastClose'); if (c) c.click(); window.vpConfirm = async () => true; });
    };
    const stored = () => p.evaluate(() => { try { const s = JSON.parse(localStorage.getItem('vp-library.v1') || 'null'); return s && Array.isArray(s.hist) ? s.hist : []; } catch (e) { return []; } });
    const note = () => p.evaluate(() => { const t = document.getElementById('vpToast'); return t ? (t.textContent || '').trim() : ''; });

    for (const width of [390, 320]) {
      await p.setViewportSize({ width, height: 844 });
      await seed(true);
      const before = await stored();
      assert.equal(before.length, 25, '(' + width + ') the store holds twenty rows and five quick opens: ' + JSON.stringify(before.length));
      await p.click('#histQuickBtn');
      await p.waitForFunction(() => { const t = document.getElementById('vpToast'); return t && /quick opens/.test(t.textContent || ''); }, null, { timeout: 15000 });
      const said = await note();
      assert.ok(!/^No quick opens in history\./.test(said), '(' + width + ') the note does not call a history with five quick opens clean: ' + JSON.stringify(said));
      assert.match(said, /^Removed quick opens: 5/, '(' + width + ') the note counts the five it removed: ' + JSON.stringify(said));
      const after = await stored();
      assert.equal(after.filter((x) => (x.t || 0) < 30).length, 0, '(' + width + ') the five quick opens are gone from the device: ' + JSON.stringify(after.length));
      assert.equal(after.length, 20, '(' + width + ') and the twenty other rows stay: ' + JSON.stringify(after.length));
    }

    // and a history with no quick opens still says so
    await p.setViewportSize({ width: 390, height: 844 });
    await seed(false);
    await p.click('#histQuickBtn');
    await p.waitForFunction(() => { const t = document.getElementById('vpToast'); return t && /quick opens/.test(t.textContent || ''); }, null, { timeout: 15000 });
    const clean = await note();
    assert.match(clean, /^No quick opens in history\.$/, 'a history with no quick opens still says so: ' + JSON.stringify(clean));
    const kept = await stored();
    assert.equal(kept.length, 20, 'and nothing was removed: ' + JSON.stringify(kept.length));
    console.log('PASS remove-quick-opens-reaches-the-rows-the-size-set-aside: the quick opens the size set aside are removed, at 390 and at 320');
  });
})().catch((e) => { console.error(e && e.stack || e); process.exit(1); });
