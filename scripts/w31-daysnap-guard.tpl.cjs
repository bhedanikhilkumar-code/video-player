// Round %NUM% (w31): a day chip resolves the day at the press, not at the paint.
//
// Measured on the tip at 390x844: a row the device holds but the list does not draw (another tab wrote the store) is in
// vp-library.v1 and not in the day's ids, so "Save day as playlist" saves the day without it - the chip took its ids
// from the heading's paint. This pins that the day's rows are resolved at the press, and keeps the held-rows cases that
// rounds 16563, 16674 and 16678 landed from coming back.
//
// Pins, at 390 and at 320: the playlist named after the day holds every row the device holds for it and the note says
// the same number the store took; a day next to another day's set-aside rows takes only its own; and a row the device
// holds after the heading was painted is in the playlist too.
// GUARD-BUDGET: 240 s
const assert = require('node:assert/strict');
const path = require('node:path');
const harness = require('./round538-harness.cjs');
process.chdir(path.join(__dirname, '..'));

const now = Date.now(), DAY = 86400000;
function oneDay() {
  const h = [];
  for (let i = 0; i < 25; i++) h.push({ id: 'dayvid' + String(i).padStart(5, '0'), title: 'today video ' + i, ts: now - i * 60000, t: 40, dur: 600, done: false });
  return h;
}
function twoDays() {
  const h = [];
  for (let i = 0; i < 20; i++) h.push({ id: 'dayvid' + String(i).padStart(5, '0'), title: 'today video ' + i, ts: now - i * 60000, t: 40, dur: 600, done: false });
  for (let i = 0; i < 5; i++) h.push({ id: 'oldvid' + String(i).padStart(5, '0'), title: 'old video ' + i, ts: now - 3 * DAY - i * 60000, t: 40, dur: 600, done: false });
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
        localStorage.removeItem('vp-playlists.v1');
      }, h);
      await p.reload({ waitUntil: 'domcontentloaded' });
      await p.waitForFunction(() => document.querySelectorAll('#histList li[data-vid]').length > 0, null, { timeout: 60000 });
      await p.evaluate(() => { const x = document.getElementById('vpToastClose'); if (x) x.click(); window.vpConfirm = async () => true; });
    };
    const saveDay = async () => {
      await p.click('#histList .hist-day-p');
      await p.waitForFunction(() => { const t = document.getElementById('vpToast'); return t && /playlist/i.test(t.textContent || ''); }, null, { timeout: 15000 });
      return p.evaluate(() => {
        let pls = null; try { pls = JSON.parse(localStorage.getItem('vp-playlists.v1') || 'null'); } catch (e) {}
        const list = Array.isArray(pls) ? pls : (pls && Array.isArray(pls.items) ? [pls] : []);
        const t = document.getElementById('vpToast');
        const pl = list[list.length - 1] || null;
        const toast = t ? (t.textContent || '').trim() : '';
        const said = /\((\d+)\)/.exec(toast);
        return { toast, name: pl ? pl.name : null, items: pl && Array.isArray(pl.items) ? pl.items.map((x) => x.id) : [], said: said ? Number(said[1]) : null };
      });
    };

    for (const width of [390, 320]) {
      await p.setViewportSize({ width, height: 844 });
      await seed(oneDay());
      const out = await saveDay();
      assert.match(out.toast, /playlist/i, '(' + width + ') the note names the playlist: ' + JSON.stringify(out.toast));
      assert.equal(out.items.length, 25, '(' + width + ') the playlist named after the day holds all twenty-five rows of it: ' + JSON.stringify(out.items.length));
      assert.equal(out.said, out.items.length, '(' + width + ') the note says the number the store took: ' + JSON.stringify(out.toast) + ' over ' + out.items.length);
      for (let i = 20; i < 25; i++) {
        const id = 'dayvid' + String(i).padStart(5, '0');
        assert.ok(out.items.indexOf(id) >= 0, '(' + width + ') the row the size set aside is in the playlist: ' + id);
      }
    }

    // a day next to another day's set-aside rows takes only its own
    await p.setViewportSize({ width: 390, height: 844 });
    await seed(twoDays());
    const other = await saveDay();
    assert.equal(other.items.length, 20, 'the playlist holds today\'s twenty rows: ' + JSON.stringify(other.items.length));
    assert.equal(other.items.filter((id) => /^oldvid/.test(id)).length, 0, 'and none of the other day\'s set-aside rows: ' + JSON.stringify(other.items));
    assert.equal(other.said, other.items.length, 'and the note says the number the store took: ' + JSON.stringify(other.toast));

    // a row the device holds after the heading was painted is in the playlist too
    await seed(oneDay());
    await p.evaluate((rows) => {
      rows.push({ id: 'latevid00001', title: 'late video', ts: Date.now(), t: 40, dur: 600, done: false });
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: rows, qcur: 0 }));
    }, oneDay());
    await p.waitForTimeout(300);
    const late = await saveDay();
    assert.ok(late.items.indexOf('latevid00001') >= 0, 'the row the device holds after the paint is in the playlist: ' + JSON.stringify(late.items.length) + ' items');
    assert.equal(late.said, late.items.length, 'and the note says the number the store took: ' + JSON.stringify(late.toast));

    console.log('PASS a-day-chip-resolves-the-day-at-the-press: the whole day is saved, at 390 and at 320, and a late row counts');
  });
})().catch((e) => { console.error(e && e.stack || e); process.exit(1); });
