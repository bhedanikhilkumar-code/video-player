// Round 16563 (w31): Save day as playlist holds the day's rows the size set aside too.
//
// Measured on the tip that carries 16360 at 390x844, the history size at 20, the store holding 25 rows all from today:
// "Save day as playlist" saved a playlist named "Today" with 20 items - the other 5 rows of that same day, which the size
// set aside, were left out of the playlist that carries the day's name.
//
// The guard pins, at 390 and at 320: the playlist named after the day holds every row of the day the device holds, the
// note names it - and a day next to another day's set-aside rows takes only its own.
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
        return { toast: t ? (t.textContent || '').trim() : '', name: pl ? pl.name : null, items: pl && Array.isArray(pl.items) ? pl.items.map((x) => x.id) : [] };
      });
    };

    for (const width of [390, 320]) {
      await p.setViewportSize({ width, height: 844 });
      await seed(oneDay());
      const out = await saveDay();
      assert.match(out.toast, /playlist/i, '(' + width + ') the note names the playlist: ' + JSON.stringify(out.toast));
      assert.equal(out.items.length, 25, '(' + width + ') the playlist named after the day holds all twenty-five rows of it: ' + JSON.stringify(out.items.length));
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
    console.log('PASS save-day-as-playlist-holds-the-rows-the-size-set-aside: the whole day is saved, at 390 and at 320');
  });
})().catch((e) => { console.error(e && e.stack || e); process.exit(1); });
