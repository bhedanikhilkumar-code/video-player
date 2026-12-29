// Round %NUM% (w31): the history cap line says where the older rows are, and the search reaches them.
//
// Measured on the base at 390x844 with 400 history rows in the store and the size set to 20: the list draws 20 rows and
// the line under it says "History holds the last 20 videos - older ones are dropped." - while the store still holds all
// 400, and one press of the "History size" chip draws all 400 without a reload. Searching "number 100", a row that is on
// this device and older than the cap, answers "Nothing matches. Try another word."
//
// The guard pins the three shapes the line has to keep apart, all at 390x844 and all read off the screen:
//   (a) a store the cap is holding at its number - the old sentence, and no talk of older entries;
//   (b) a store that holds more than the cap - the line counts the rows the cap is not showing (400 stored, 20 drawn,
//       380 named), and the store still holds every row;
//   (c) a word that matches a row older than the cap - the row is drawn, it says "older entry" on itself, and the
//       summary counts it instead of saying nothing matches.
// No fixed delays: every step waits for the line, the row or the marker it is about.
// GUARD-BUDGET: 240 s
const assert = require('node:assert/strict');
const path = require('node:path');
const harness = require('./round538-harness.cjs');
process.chdir(path.join(__dirname, '..'));

(async () => {
  await harness(async ({ p, boot }) => {
    await boot();
    // The phone width this round was measured at; the harness default is a desktop window.
    await p.setViewportSize({ width: 390, height: 844 });

    const rows = (n, from) => {
      const out = [];
      for (let i = 0; i < n; i++) out.push({ id: 'vid' + String(from + i).padStart(8, '0'), title: 'history video number ' + (from + i), ts: 1000 + (from + i), t: 12, dur: 120 });
      return out;
    };
    const seed = async (hist, cap) => {
      await p.evaluate((a) => {
        localStorage.clear();
        localStorage.setItem('vp-tour.v1', '1');
        localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', histCap395: a.cap }));
        localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: a.hist, qcur: 0 }));
      }, { hist, cap });
      await p.reload({ waitUntil: 'domcontentloaded' });
      await p.waitForFunction(() => document.querySelectorAll('#histList li[data-vid]').length > 0, null, { timeout: 30000 });
    };
    const read = () => p.evaluate(() => {
      const lis = Array.from(document.querySelectorAll('#histList li[data-vid]'));
      const note = document.querySelector('#histList .hist-cap-note');
      const sum = document.getElementById('libSearchMsg');
      const marks = Array.from(document.querySelectorAll('#histList .hist-older-395'));
      let store = null;
      try { store = JSON.parse(localStorage.getItem('vp-library.v1') || 'null'); } catch (e) {}
      return {
        drawn: lis.length,
        shown: lis.filter((li) => li.style.display !== 'none').length,
        note: note ? (note.textContent || '').replace(/\s+/g, ' ').trim() : '',
        summary: sum ? (sum.textContent || '').replace(/\s+/g, ' ').trim() : '',
        marks: marks.length,
        store: store && Array.isArray(store.hist) ? store.hist.length : null,
      };
    });
    const search = async (q) => {
      await p.evaluate((qq) => { const el = document.getElementById('libSearch'); el.value = qq; el.dispatchEvent(new Event('input', { bubbles: true })); }, q);
    };

    // (a) a store the cap is holding at its number: the old sentence, and nothing about older entries.
    await seed(rows(20, 0), 20);
    await p.waitForFunction(() => {
      const n = document.querySelector('#histList .hist-cap-note');
      return n && /History holds the last 20 videos/.test(n.textContent || '');
    }, null, { timeout: 15000 });
    const a = await read();
    assert.equal(a.drawn, 20, '(a) a store of 20 at a cap of 20 draws its 20 rows: ' + JSON.stringify(a));
    assert.equal(a.note, 'History holds the last 20 videos - older ones are dropped.', '(a) a list the cap holds at its number keeps the old sentence: ' + JSON.stringify(a.note));
    assert.doesNotMatch(a.note, /older entries/, '(a) nothing is set aside, so the line does not talk about older entries: ' + JSON.stringify(a.note));
    assert.equal(a.marks, 0, '(a) and no row carries a mark: ' + JSON.stringify(a.marks));

    // (b) a store that holds more than the cap: the line counts what the cap is not showing, and the store keeps it all.
    await seed(rows(400, 0), 20);
    await p.waitForFunction(() => {
      const n = document.querySelector('#histList .hist-cap-note');
      return n && /History holds the last 20 videos/.test(n.textContent || '');
    }, null, { timeout: 20000 });
    const b = await read();
    assert.equal(b.note, 'History holds the last 20 videos - 380 older entries stay on this device and are not shown.',
      '(b) the line names the rows the cap is not showing, counted off the store: ' + JSON.stringify(b.note));
    assert.doesNotMatch(b.note, /older ones are dropped/, '(b) and it no longer promises a drop that did not happen: ' + JSON.stringify(b.note));
    assert.equal(b.drawn, 20, '(b) the cap still draws its own rows: ' + JSON.stringify(b.drawn));
    assert.equal(b.store, 400, '(b) the store still holds every row it had: ' + JSON.stringify(b.store));
    assert.equal(b.marks, 0, '(b) no mark without a search: ' + JSON.stringify(b.marks));

    // (c) a word that matches a row older than the cap: the row is drawn, it says so, and the summary counts it.
    await search('number 100');
    await p.waitForFunction(() => {
      const s = document.getElementById('libSearchMsg');
      return s && (s.textContent || '').trim().length > 0;
    }, null, { timeout: 20000 });
    const c = await read();
    const row = await p.evaluate(() => {
      const r = document.querySelector('#histList li[data-vid="vid00000100"]');
      if (!r) return null;
      const m = r.querySelector('.hist-older-395');
      return { shown: r.style.display !== 'none', mark: m ? (m.textContent || '').trim() : '', text: (r.textContent || '').replace(/\s+/g, ' ').trim() };
    });
    assert.ok(row && row.shown, '(c) the row older than the cap is on screen: ' + JSON.stringify(row));
    assert.equal(row.mark, 'older entry', '(c) and it says on itself that it is older than the cap: ' + JSON.stringify(row));
    assert.match(row.text, /history video number 100/, '(c) it is the row the word asked for: ' + JSON.stringify(row.text));
    assert.doesNotMatch(c.summary, /Nothing matches/, '(c) the search no longer answers nothing over a row the device holds: ' + JSON.stringify(c.summary));
    assert.match(c.summary, /Showing \d+ of \d+/, '(c) the summary counts the match: ' + JSON.stringify(c.summary));
    assert.equal(c.store, 400, '(c) the search changed nothing in the store: ' + JSON.stringify(c.store));

    // the cap is still a cap: clearing the word takes the older rows off the screen again, and their marks with them.
    await search('');
    await p.waitForFunction(() => {
      const lis = document.querySelectorAll('#histList li[data-vid]');
      return lis.length === 20 && !document.querySelector('#histList .hist-older-395');
    }, null, { timeout: 20000 });
    const d = await read();
    assert.equal(d.drawn, 20, 'clearing the word leaves the cap drawing its 20 rows: ' + JSON.stringify(d.drawn));
    assert.equal(d.marks, 0, 'and no older mark is left behind: ' + JSON.stringify(d.marks));
    assert.equal(d.note, 'History holds the last 20 videos - 380 older entries stay on this device and are not shown.',
      'the line is back to the rows the cap is not showing: ' + JSON.stringify(d.note));

    // (d) the size chip's trim really deletes rows - the line must stop counting the ones it deleted.
    const pressChip = async (want) => {
      await p.evaluate(() => { const t = document.getElementById('vpToast'); if (t) { t.classList.remove('show'); t.style.pointerEvents = 'none'; } });
      await p.locator('#histKeepBtn395').click();
      await p.waitForFunction((w) => window.__vpHistCapMax() === w, want, { timeout: 8000 });
    };
    await pressChip(50);
    await pressChip(100);
    await p.waitForFunction(() => {
      let s = null; try { s = JSON.parse(localStorage.getItem('vp-library.v1') || 'null'); } catch (e) {}
      return s && Array.isArray(s.hist) && s.hist.length === 100;
    }, null, { timeout: 15000 });
    const e = await read();
    assert.equal(e.store, 100, '(d) the chip trimmed the store to the size it set: ' + JSON.stringify(e.store));
    assert.doesNotMatch(e.note, /older entries stay on this device/, '(d) the line stops counting rows the trim deleted: ' + JSON.stringify(e.note));
    assert.match(e.note, /History holds the last 100 videos/, '(d) and it says what the list holds now: ' + JSON.stringify(e.note));

    console.log('PASS history-cap-line: (a) ' + JSON.stringify(a.note) + ' | (b) ' + JSON.stringify(b.note) + ' (' + b.drawn + ' drawn, ' + b.store + ' stored)' +
      ' | (c) ' + JSON.stringify(c.summary) + ' with ' + JSON.stringify(row.mark) + ' | cleared ' + JSON.stringify(d.note) +
      ' | after the chip trimmed the store ' + JSON.stringify(e.note));
  });
})().catch((e) => { console.error(e && e.stack || e); process.exit(1); });
