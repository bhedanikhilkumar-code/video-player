// Round %NUM% (w31): Remove older reaches the rows the size set aside.
//
// Measured on the tip that carries 16292 at 390x844, the history size at 20, the store holding 20 recent rows and 5 rows
// watched 40 days ago that the size set aside: "Remove older" said "Nothing that old in history." and removed nothing -
// the store came back with all 25 rows, the five old ones still in it.
//
// The guard pins, at 390 and at 320: the note does not call a history with five old rows clean, it counts the five it
// removed, the store no longer holds them, the twenty recent rows stay - and a history with nothing old still says so.
// GUARD-BUDGET: 240 s
const assert = require('node:assert/strict');
const path = require('node:path');
const harness = require('./round538-harness.cjs');
process.chdir(path.join(__dirname, '..'));

const now = Date.now(), DAY = 86400000;
// 20 recent rows drawn, and 5 rows 40 days old that the size of 20 sets aside
function store(withOld) {
  const h = [];
  for (let i = 0; i < 20; i++) h.push({ id: 'newvid' + String(i).padStart(5, '0'), title: 'recent video ' + i, ts: now - i * 60000, t: 40, dur: 600, done: false });
  if (withOld) for (let i = 0; i < 5; i++) h.push({ id: 'oldvid' + String(i).padStart(5, '0'), title: 'old video ' + i, ts: now - (40 + i) * DAY, t: 40, dur: 600, done: false });
  return h;
}

(async () => {
  await harness(async ({ p, boot }) => {
    await boot();
    const seed = async (withOld) => {
      await p.evaluate((rows) => {
        localStorage.clear();
        localStorage.setItem('vp-tour.v1', '1');
        localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', histCap395: 20 }));
        localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: rows, qcur: 0 }));
      }, store(withOld));
      await p.reload({ waitUntil: 'domcontentloaded' });
      await p.waitForFunction(() => document.querySelectorAll('#histList li[data-vid]').length > 0, null, { timeout: 60000 });
      await p.evaluate(() => { const c = document.getElementById('vpToastClose'); if (c) c.click(); window.vpConfirm = async () => true; });
    };
    const stored = () => p.evaluate(() => { try { const s = JSON.parse(localStorage.getItem('vp-library.v1') || 'null'); return s && Array.isArray(s.hist) ? s.hist.map((x) => x.id) : []; } catch (e) { return []; } });
    const note = () => p.evaluate(() => new Promise((r) => {
      const t0 = Date.now();
      const tick = () => {
        const t = document.getElementById('vpToast');
        const s = t ? (t.textContent || '').trim() : '';
        if (/Removed older history|Nothing that old in history/.test(s) || Date.now() - t0 > 8000) return r(s);
        setTimeout(tick, 200);
      };
      tick();
    }));

    for (const width of [390, 320]) {
      await p.setViewportSize({ width, height: 844 });
      await seed(true);
      assert.equal((await stored()).length, 25, '(' + width + ') the store holds twenty recent rows and five old ones');
      await p.click('#histKeepBtn');
      const said = await note();
      assert.ok(!/Nothing that old in history\./.test(said), '(' + width + ') the note does not call a history with five old rows clean: ' + JSON.stringify(said));
      assert.match(said, /Removed older history: 5/, '(' + width + ') the note counts the five it removed: ' + JSON.stringify(said));
      const after = await stored();
      assert.equal(after.filter((id) => /^oldvid/.test(id)).length, 0, '(' + width + ') the five old rows are gone from the device: ' + JSON.stringify(after));
      assert.equal(after.length, 20, '(' + width + ') and the twenty recent rows stay: ' + JSON.stringify(after.length));
    }

    // and a history with nothing old still says so
    await p.setViewportSize({ width: 390, height: 844 });
    await seed(false);
    await p.click('#histKeepBtn');
    const clean = await note();
    assert.match(clean, /Nothing that old in history\./, 'a history with nothing old still says so: ' + JSON.stringify(clean));
    assert.equal((await stored()).length, 20, 'and nothing was removed');
    console.log('PASS remove-older-reaches-the-rows-the-size-set-aside: the old rows the size set aside are removed, at 390 and at 320');
  });
})().catch((e) => { console.error(e && e.stack || e); process.exit(1); });
