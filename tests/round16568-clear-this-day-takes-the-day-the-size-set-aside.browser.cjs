// GUARD-BUDGET: 120 s
// Round 16568 (w31): Clear this day takes the day's rows the size set aside too.
//
// Measured on the tip that carries 16305 at 390x844, the history size at 20, the store holding 25 rows all from today:
// "Clear this day" said "Day removed from history." and took the 20 rows the list drew - the store kept the other 5 of
// that same day, the list refilled with them under the same heading, and a size of 200 after a reload drew the day again.
//
// The guard pins five cases: a day whose set-aside rows are all its own goes completely; a day next to another day's
// set-aside rows takes only its own; and a day whose rows are all pinned is named instead of removed.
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
// the newest 20 are pinned and drawn, the older 5 are set aside and unpinned: the day still has rows to take
function pinnedDay() {
  const h = [];
  for (let i = 0; i < 20; i++) h.push({ id: 'dayvid' + String(i).padStart(5, '0'), title: 'today video ' + i, ts: now - i * 60000, t: 40, dur: 600, done: false, keep320: true });
  for (let i = 20; i < 25; i++) h.push({ id: 'dayvid' + String(i).padStart(5, '0'), title: 'today video ' + i, ts: now - i * 60000, t: 40, dur: 600, done: false });
  return h;
}
// every row of the day is pinned: the day has nothing this chip may take
function allPinned() {
  const h = [];
  for (let i = 0; i < 25; i++) h.push({ id: 'dayvid' + String(i).padStart(5, '0'), title: 'today video ' + i, ts: now - i * 60000, t: 40, dur: 600, done: false, keep320: true });
  return h;
}

(async () => {
  await harness(async ({ p, boot }) => {
    await boot();
    const seed = async (h, resumeId) => {
      await p.evaluate(({ rows, resume }) => {
        localStorage.clear();
        localStorage.setItem('vp-tour.v1', '1');
        localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', histCap395: 20 }));
        localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: rows, qcur: 0 }));
        if (resume) localStorage.setItem('vp-resume.v1', JSON.stringify({ id: resume, t: 40 }));
      }, { rows: h, resume: resumeId || null });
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
        if (/Day removed from history|only has kept rows/.test(s) || Date.now() - t0 > 8000) return r(s);
        setTimeout(tick, 200);
      };
      tick();
    }));
    const drawn = () => p.evaluate(() => Array.prototype.map.call(document.querySelectorAll('#histList li[data-vid]'), (li) => li.dataset.vid));

    for (const width of [390, 320]) {
      await p.setViewportSize({ width, height: 844 });
      await seed(oneDay());
      assert.equal((await stored()).length, 25, '(' + width + ') the store holds twenty-five rows all from today');
      await p.click('#histList .hist-day-x');
      const said = await note();
      assert.match(said, /Day removed from history/, '(' + width + ') the note says the day went: ' + JSON.stringify(said));
      const after = await stored();
      assert.equal(after.filter((id) => /^dayvid/.test(id)).length, 0, '(' + width + ') the whole day left the device, the rows the size set aside included: ' + JSON.stringify(after));
      assert.equal((await drawn()).length, 0, '(' + width + ') and the list draws none of it');
    }

    // a day next to another day's set-aside rows takes only its own
    await p.setViewportSize({ width: 390, height: 844 });
    await seed(twoDays());
    await p.click('#histList .hist-day-x');
    const saidTwo = await note();
    assert.match(saidTwo, /Day removed from history/, 'the note says the day went: ' + JSON.stringify(saidTwo));
    const kept = await stored();
    assert.equal(kept.filter((id) => /^dayvid/.test(id)).length, 0, 'today left the device: ' + JSON.stringify(kept.length));
    assert.equal(kept.filter((id) => /^oldvid/.test(id)).length, 5, 'and the other day is still there: ' + JSON.stringify(kept.length));
    await p.evaluate(() => { const pr = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}'); pr.histCap395 = 200; localStorage.setItem('vp-prefs.v1', JSON.stringify(pr)); });
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => document.querySelectorAll('#histList li[data-vid]').length > 0, null, { timeout: 60000 });
    const back = await drawn();
    assert.equal(back.filter((id) => /^dayvid/.test(id)).length, 0, 'at a size of 200 no row of the cleared day comes back: ' + JSON.stringify(back));
    assert.equal(back.filter((id) => /^oldvid/.test(id)).length, 5, 'and the other day is drawn: ' + JSON.stringify(back));

    // a day whose drawn rows are all pinned still takes the unpinned rows it set aside, and Undo puts them back
    await p.evaluate(() => { const pr = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}'); pr.histCap395 = 20; localStorage.setItem('vp-prefs.v1', JSON.stringify(pr)); });
    await seed(pinnedDay());
    await p.click('#histList .hist-day-x');
    const saidPin = await note();
    assert.match(saidPin, /Day removed from history/, 'the day goes even when its drawn rows are pinned: ' + JSON.stringify(saidPin));
    const keptPin = await stored();
    assert.equal(keptPin.length, 20, 'the five unpinned set-aside rows went and the twenty pinned stayed: ' + JSON.stringify(keptPin.length));
    const undidPin = await p.evaluate(() => {
      const t = document.getElementById('vpToast'); if (!t) return false;
      const b = Array.from(t.querySelectorAll('button, a')).find((x) => /undo/i.test(x.textContent || ''));
      if (!b) return false; b.click(); return true;
    });
    assert.equal(undidPin, true, 'the note offers its Undo');
    await new Promise((r) => setTimeout(r, 1500));
    assert.equal((await stored()).length, 25, 'Undo puts the five back: ' + JSON.stringify((await stored()).length));

    // every row of the day pinned: the chip says so and takes nothing
    await seed(allPinned());
    await p.click('#histList .hist-day-x');
    const saidAllPin = await note();
    assert.match(saidAllPin, /only has kept rows/, 'a day with nothing but pinned rows is named: ' + JSON.stringify(saidAllPin));
    assert.equal((await stored()).length, 25, 'and nothing was removed: ' + JSON.stringify((await stored()).length));
    // the resume record that points at one of the day's set-aside rows goes with the day, and Undo puts it back
    await p.setViewportSize({ width: 390, height: 844 });
    await seed(oneDay(), 'dayvid00023');
    const hadResume = await p.evaluate(() => localStorage.getItem('vp-resume.v1'));
    assert.ok(hadResume && /dayvid00023/.test(hadResume), 'the resume box points at a set-aside row of the day: ' + JSON.stringify(hadResume));
    await p.click('#histList .hist-day-x');
    await note();
    const resumeGone = await p.evaluate(() => localStorage.getItem('vp-resume.v1'));
    assert.equal(resumeGone, null, 'the record goes with the day: ' + JSON.stringify(resumeGone));
    const undoClicked = await p.evaluate(() => {
      const t = document.getElementById('vpToast'); if (!t) return false;
      const b = Array.from(t.querySelectorAll('button, a')).find((x) => /undo/i.test(x.textContent || ''));
      if (!b) return false; b.click(); return true;
    });
    assert.equal(undoClicked, true, 'the note offers its Undo');
    await new Promise((r) => setTimeout(r, 1500));
    const resumeBack = await p.evaluate(() => localStorage.getItem('vp-resume.v1'));
    assert.ok(resumeBack && /dayvid00023/.test(resumeBack), 'Undo puts the record back: ' + JSON.stringify(resumeBack));
    console.log('PASS clear-this-day-takes-the-day-the-size-set-aside: the whole day leaves the device, at 390 and at 320');
  });
})().catch((e) => { console.error(e && e.stack || e); process.exit(1); });
