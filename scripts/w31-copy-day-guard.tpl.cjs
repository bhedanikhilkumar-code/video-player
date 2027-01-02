// Round %NUM% (w31): Copy this day copies the day's rows the size set aside too.
//
// Measured on the tip that carries 16360 at 390x844, the history size at 20, the store holding 25 rows all from today:
// "Copy this day" said "Day copied to clipboard" and put 20 numbered lines on the clipboard - the other 5 rows of that
// same day, which the size set aside, were left out of the copy.
//
// The guard pins, at 390 and at 320: the copy carries every row of the day the device holds, the note says the day was
// copied - and a day next to another day's set-aside rows copies only its own.
// GUARD-BUDGET: 240 s
const assert = require('node:assert/strict');
const path = require('node:path');
const harness = require('./round538-harness.cjs');
process.chdir(path.join(__dirname, '..'));

const now = Date.now(), DAY = 86400000;
// 25 rows all from today, of which the size of 20 draws 20 and sets 5 aside
function oneDay() {
  const h = [];
  for (let i = 0; i < 25; i++) h.push({ id: 'dayvid' + String(i).padStart(5, '0'), title: 'today video ' + i, ts: now - i * 60000, t: 40, dur: 600, done: false });
  return h;
}
// 20 rows from today, drawn, and 5 rows from three days ago that the size sets aside
function twoDays() {
  const h = [];
  for (let i = 0; i < 20; i++) h.push({ id: 'dayvid' + String(i).padStart(5, '0'), title: 'today video ' + i, ts: now - i * 60000, t: 40, dur: 600, done: false });
  for (let i = 0; i < 5; i++) h.push({ id: 'oldvid' + String(i).padStart(5, '0'), title: 'old video ' + i, ts: now - 3 * DAY - i * 60000, t: 40, dur: 600, done: false });
  return h;
}

(async () => {
  await harness(async ({ p, c, boot, origin }) => {
    await boot();
    await c.grantPermissions(['clipboard-read', 'clipboard-write'], { origin });
    const seed = async (h) => {
      await p.evaluate((rows) => {
        localStorage.clear();
        localStorage.setItem('vp-tour.v1', '1');
        localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', histCap395: 20 }));
        localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: rows, qcur: 0 }));
      }, h);
      await p.goto(origin + '/?cb=copydays', { waitUntil: 'domcontentloaded' });
      await p.waitForFunction(() => document.querySelectorAll('#histList li[data-vid]').length > 0, null, { timeout: 60000 });
      await p.evaluate(() => { const x = document.getElementById('vpToastClose'); if (x) x.click(); });
      await p.evaluate(async () => { try { await navigator.clipboard.writeText(''); } catch (e) {} });
    };
    const copyDay = async () => {
      await p.click('#histList .hist-day-c');
      await p.waitForFunction(() => { const t = document.getElementById('vpToast'); return t && /copied|Could not copy/.test(t.textContent || ''); }, null, { timeout: 15000 });
      return p.evaluate(async () => {
        let clip = '';
        try { clip = await navigator.clipboard.readText(); } catch (e) { clip = 'ERR ' + String(e).slice(0, 60); }
        const t = document.getElementById('vpToast');
        return { toast: t ? (t.textContent || '').trim() : '', lines: String(clip).split('\n').filter((l) => /^\d+\./.test(l)).length, clip: String(clip) };
      });
    };

    for (const width of [390, 320]) {
      await p.setViewportSize({ width, height: 844 });
      await seed(oneDay());
      const out = await copyDay();
      assert.match(out.toast, /Day copied to clipboard/, '(' + width + ') the note says the day was copied: ' + JSON.stringify(out.toast));
      assert.equal(out.lines, 25, '(' + width + ') the copy carries all twenty-five rows of the day the device holds: ' + JSON.stringify(out.lines));
      for (let i = 20; i < 25; i++) {
        const id = 'dayvid' + String(i).padStart(5, '0');
        assert.ok(out.clip.indexOf(id) >= 0, '(' + width + ') the row the size set aside is in the copy: ' + id);
      }
    }

    // a day next to another day's set-aside rows copies only its own
    await p.setViewportSize({ width: 390, height: 844 });
    await seed(twoDays());
    const other = await copyDay();
    assert.equal(other.lines, 20, 'the copy carries today\'s twenty rows: ' + JSON.stringify(other.lines));
    assert.equal(other.clip.indexOf('oldvid'), -1, 'and none of the other day\'s set-aside rows: ' + JSON.stringify(other.clip.indexOf('oldvid')));
    console.log('PASS copy-this-day-copies-the-rows-the-size-set-aside: the whole day is copied, at 390 and at 320');
  });
})().catch((e) => { console.error(e && e.stack || e); process.exit(1); });
