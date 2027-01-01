// Round %NUM% (w31): Trim old history reaches the rows the size set aside.
//
// Measured on the tip that carries 16278 at 390x844, the history size at 20, the store holding 20 recent rows and 5 rows
// watched 40 days ago that the size set aside: "Trim old history" said "Nothing in history is older than 30 days." and
// removed nothing - the store came back with all 25 rows and the five old ones still in it.
//
// The guard pins, at 390 and at 320: the line does not claim a history with nothing old when five old rows are on the
// device, the toast counts the five it removed, the store no longer holds them, the twenty recent rows stay - and a
// history with nothing old still says so.
// GUARD-BUDGET: 240 s
const assert = require('node:assert/strict');
const path = require('node:path');
const harness = require('./round538-harness.cjs');
process.chdir(path.join(__dirname, '..'));

const now = Date.now(), DAY = 86400000;
// 20 rows watched today, newest first, and 5 rows watched 40 days ago that the size of 20 sets aside
function store(withOld) {
  const h = [];
  for (let i = 0; i < 20; i++) h.push({ id: 'newvid' + String(i).padStart(5, '0'), title: 'recent video ' + i, ts: now - i * 60000, t: 40, dur: 600 });
  if (withOld) for (let i = 0; i < 5; i++) h.push({ id: 'oldvid' + String(i).padStart(5, '0'), title: 'old video ' + i, ts: now - (40 + i) * DAY, t: 40, dur: 600 });
  return h;
}

(async () => {
  await harness(async ({ p, boot }) => {
    await boot();
    const seed = async (withOld) => {
      await p.evaluate((h) => {
        localStorage.clear();
        localStorage.setItem('vp-tour.v1', '1');
        localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', histCap395: 20 }));
        localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: h, qcur: 0 }));
      }, store(withOld));
      await p.reload({ waitUntil: 'domcontentloaded' });
      await p.waitForFunction(() => document.querySelectorAll('#histList li[data-vid]').length > 0, null, { timeout: 60000 });
      await p.evaluate(() => { const c = document.getElementById('vpToastClose'); if (c) c.click(); window.vpConfirm = async () => true; });
    };
    const stored = () => p.evaluate(() => { try { const s = JSON.parse(localStorage.getItem('vp-library.v1') || 'null'); return s && Array.isArray(s.hist) ? s.hist.map((x) => x.id) : null; } catch (e) { return null; } });

    for (const width of [390, 320]) {
      await p.setViewportSize({ width, height: 844 });
      await seed(true);
      const before = await stored();
      assert.equal(before.length, 25, '(' + width + ') the store holds twenty recent rows and five old ones: ' + JSON.stringify(before.length));
      await p.click('#histTrimBtn');
      await p.waitForFunction(() => { const e = document.getElementById('libError'); const t = document.getElementById('vpToast'); return (e && /30 days/.test(e.textContent || '')) || (t && /old video/.test(t.textContent || '')); }, null, { timeout: 15000 });
      const said = await p.evaluate(() => {
        const e = document.getElementById('libError'), t = document.getElementById('vpToast');
        return { line: e ? (e.textContent || '').trim() : null, lineHidden: e ? e.hidden : null, toast: t ? (t.textContent || '').trim() : null };
      });
      assert.ok(!/Nothing in history is older than 30 days\./.test(said.line || ''), '(' + width + ') the line does not claim a history with nothing old: ' + JSON.stringify(said));
      assert.match(said.toast || '', /^5 old videos removed from history/, '(' + width + ') the toast counts the five old rows: ' + JSON.stringify(said.toast));
      const after = await stored();
      assert.equal(after.filter((id) => /^oldvid/.test(id)).length, 0, '(' + width + ') the five old rows are gone from the device: ' + JSON.stringify(after));
      assert.equal(after.filter((id) => /^newvid/.test(id)).length, 20, '(' + width + ') and the twenty recent rows stay: ' + JSON.stringify(after));
    }

    // and a history with nothing old still says so
    await p.setViewportSize({ width: 390, height: 844 });
    await seed(false);
    await p.click('#histTrimBtn');
    await p.waitForFunction(() => { const e = document.getElementById('libError'); return e && /30 days/.test(e.textContent || ''); }, null, { timeout: 15000 });
    const clean = await p.evaluate(() => { const e = document.getElementById('libError'); return { line: e ? (e.textContent || '').trim() : null, hidden: e ? e.hidden : null }; });
    assert.match(clean.line || '', /^Nothing in history is older than 30 days\.$/, 'a history with nothing old still says so: ' + JSON.stringify(clean));
    const kept = await stored();
    assert.equal(kept.length, 20, 'and nothing was removed: ' + JSON.stringify(kept.length));
    console.log('PASS trim-old-history-reaches-the-rows-the-size-set-aside: the old rows the size set aside are trimmed, at 390 and at 320');
  });
})().catch((e) => { console.error(e && e.stack || e); process.exit(1); });
