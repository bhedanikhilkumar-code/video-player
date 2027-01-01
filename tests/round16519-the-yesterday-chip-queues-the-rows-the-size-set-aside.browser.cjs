// Round 16519 (w31): the Yesterday chip queues the rows the size set aside too.
//
// Measured on the tip that carries the Today-chip round at 390x844, the history size at 20:
//  - 25 rows last watched yesterday: the "Yesterday" chip added 20 videos to the queue and left the other 5 out;
//  - 20 rows today plus 5 yesterday: the chip said "Nothing in history was last watched yesterday" and queued nothing,
//    though the device held all five.
//
// The guard pins, at 390 and at 320: the queue carries every row watched yesterday the device holds, the note counts
// them - and today's rows are not swept in.
// GUARD-BUDGET: 240 s
const assert = require('node:assert/strict');
const path = require('node:path');
const harness = require('./round538-harness.cjs');
process.chdir(path.join(__dirname, '..'));

const now = Date.now(), DAY = 86400000;
const midnight = (() => { const d = new Date(); d.setHours(0, 0, 0, 0); return d.getTime(); })();
// 25 rows all last watched yesterday, of which the size of 20 draws 20 and sets 5 aside
function yestRows() {
  const h = [];
  for (let i = 0; i < 25; i++) h.push({ id: 'yestvid' + String(i).padStart(4, '0'), title: 'yesterday video ' + i, ts: midnight - 60000 - i * 1000, t: 40, dur: 600, done: false });
  return h;
}
// 20 rows watched today, drawn, and 5 rows watched yesterday that the size sets aside
function mixedRows() {
  const h = [];
  for (let i = 0; i < 20; i++) h.push({ id: 'tdayvid' + String(i).padStart(4, '0'), title: 'today video ' + i, ts: Math.min(now, midnight + 60000) - i * 1000, t: 40, dur: 600, done: false });
  for (let i = 0; i < 5; i++) h.push({ id: 'yestvid' + String(i).padStart(4, '0'), title: 'yesterday video ' + i, ts: midnight - 60000 - i * 1000, t: 40, dur: 600, done: false });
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
      await p.evaluate(() => { const x = document.getElementById('vpToastClose'); if (x) x.click(); });
    };
    const press = async () => {
      await p.click('#histYestBtn');
      await p.waitForFunction(() => { const t = document.getElementById('vpToast'); return t && /added to the queue|Nothing in history/.test(t.textContent || ''); }, null, { timeout: 15000 });
      return p.evaluate(() => {
        const st = JSON.parse(localStorage.getItem('vp-library.v1'));
        const t = document.getElementById('vpToast');
        return { toast: t ? (t.textContent || '').trim() : '', queue: (st.queue || []).map((x) => x.id) };
      });
    };

    for (const width of [390, 320]) {
      await p.setViewportSize({ width, height: 844 });
      await seed(yestRows());
      const out = await press();
      assert.equal(out.queue.length, 25, '(' + width + ') the queue carries all twenty-five rows watched yesterday: ' + JSON.stringify(out.queue.length));
      for (let i = 20; i < 25; i++) {
        const id = 'yestvid' + String(i).padStart(4, '0');
        assert.ok(out.queue.indexOf(id) >= 0, '(' + width + ') the row the size set aside is queued: ' + id);
      }
      assert.match(out.toast, /25 videos added to the queue/, '(' + width + ') the note counts them: ' + JSON.stringify(out.toast));
    }

    // today's rows are not swept in: the five yesterday rows the size set aside are the chip's whole answer
    await p.setViewportSize({ width: 390, height: 844 });
    await seed(mixedRows());
    const other = await press();
    assert.equal(other.queue.length, 5, 'the queue carries yesterday\'s five set-aside rows: ' + JSON.stringify(other.queue.length));
    assert.equal(other.queue.filter((id) => /^yestvid/.test(id)).length, 5, 'and they are all yesterday\'s: ' + JSON.stringify(other.queue));
    assert.equal(other.queue.filter((id) => /^tdayvid/.test(id)).length, 0, 'with none of today\'s: ' + JSON.stringify(other.queue));
    console.log('PASS the-yesterday-chip-queues-the-rows-the-size-set-aside: the whole day is queued, at 390 and at 320');
  });
})().catch((e) => { console.error(e && e.stack || e); process.exit(1); });
