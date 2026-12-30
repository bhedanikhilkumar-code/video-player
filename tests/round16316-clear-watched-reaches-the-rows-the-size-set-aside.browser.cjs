// Round 16316 (w31): Clear watched reaches the rows the size set aside.
//
// Measured on the tip that carries 16278 at 390x844, the history size at 20, the store holding 20 rows not finished and
// 5 finished rows the size set aside: "Clear watched" said "No finished videos in history." and removed nothing - the
// store came back with all 25 rows, the five finished ones still in it.
//
// The guard pins, at 390 and at 320: the line does not call a history with five finished rows empty, the toast counts the
// five it removed, the store no longer holds them, the twenty unfinished rows stay - and a history with nothing finished
// still says so.
// GUARD-BUDGET: 240 s
const assert = require('node:assert/strict');
const path = require('node:path');
const harness = require('./round538-harness.cjs');
process.chdir(path.join(__dirname, '..'));

const now = Date.now();
// 20 rows not finished, newest first, and 5 finished rows the size of 20 sets aside
function store(withFinished) {
  const h = [];
  for (let i = 0; i < 20; i++) h.push({ id: 'newvid' + String(i).padStart(5, '0'), title: 'recent video ' + i, ts: now - i * 60000, t: 40, dur: 600, done: false });
  if (withFinished) for (let i = 0; i < 5; i++) h.push({ id: 'finvid' + String(i).padStart(5, '0'), title: 'finished video ' + i, ts: now - (i + 1) * 3600000, t: 0, dur: 600, done: true });
  return h;
}

(async () => {
  await harness(async ({ p, boot }) => {
    await boot();
    const seed = async (withFinished) => {
      await p.evaluate((h) => {
        localStorage.clear();
        localStorage.setItem('vp-tour.v1', '1');
        localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', histCap395: 20 }));
        localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: h, qcur: 0 }));
      }, store(withFinished));
      await p.reload({ waitUntil: 'domcontentloaded' });
      await p.waitForFunction(() => document.querySelectorAll('#histList li[data-vid]').length > 0, null, { timeout: 60000 });
      await p.evaluate(() => { const c = document.getElementById('vpToastClose'); if (c) c.click(); window.vpConfirm = async () => true; });
    };
    const stored = () => p.evaluate(() => { try { const s = JSON.parse(localStorage.getItem('vp-library.v1') || 'null'); return s && Array.isArray(s.hist) ? s.hist : []; } catch (e) { return []; } });

    for (const width of [390, 320]) {
      await p.setViewportSize({ width, height: 844 });
      await seed(true);
      const before = await stored();
      assert.equal(before.length, 25, '(' + width + ') the store holds twenty unfinished rows and five finished ones: ' + JSON.stringify(before.length));
      await p.click('#histDoneBtn');
      await p.waitForFunction(() => { const e = document.getElementById('libError'); const t = document.getElementById('vpToast'); return (e && /finished/.test(e.textContent || '')) || (t && /finished video/.test(t.textContent || '')); }, null, { timeout: 15000 });
      const said = await p.evaluate(() => {
        const e = document.getElementById('libError'), t = document.getElementById('vpToast');
        return { line: e ? (e.textContent || '').trim() : null, toast: t ? (t.textContent || '').trim() : null };
      });
      assert.ok(!/No finished videos in history\./.test(said.line || ''), '(' + width + ') the line does not call a history with five finished rows empty: ' + JSON.stringify(said));
      assert.match(said.toast || '', /^5 finished videos removed from history/, '(' + width + ') the toast counts the five finished rows: ' + JSON.stringify(said.toast));
      const after = await stored();
      assert.equal(after.filter((x) => x.done === true).length, 0, '(' + width + ') the five finished rows are gone from the device: ' + JSON.stringify(after.length));
      assert.equal(after.length, 20, '(' + width + ') and the twenty unfinished rows stay: ' + JSON.stringify(after.length));
    }

    // and a history with nothing finished still says so
    await p.setViewportSize({ width: 390, height: 844 });
    await seed(false);
    await p.click('#histDoneBtn');
    await p.waitForFunction(() => { const e = document.getElementById('libError'); return e && /finished/.test(e.textContent || ''); }, null, { timeout: 15000 });
    const clean = await p.evaluate(() => { const e = document.getElementById('libError'); return { line: e ? (e.textContent || '').trim() : null }; });
    assert.match(clean.line || '', /^No finished videos in history\.$/, 'a history with nothing finished still says so: ' + JSON.stringify(clean));
    const kept = await stored();
    assert.equal(kept.length, 20, 'and nothing was removed: ' + JSON.stringify(kept.length));
    console.log('PASS clear-watched-reaches-the-rows-the-size-set-aside: the finished rows the size set aside are removed, at 390 and at 320');
  });
})().catch((e) => { console.error(e && e.stack || e); process.exit(1); });
