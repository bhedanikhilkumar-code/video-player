// Round 15399 (w31): the history search stays fast, and the older matches are one press away.
//
// Measured on the base at 390x844, 400 history rows in the store (one a day) and the size at 200: the first search after
// an empty box took 5400 ms, because the paint that draws the rows the cap set aside spends its time in the day-heading
// pass - 47,600 date formats and 357 layout-forcing insertions. The same search before round 15124, which does not repaint
// the list, took 549 ms.
//
// The budget for (a) scales with the box: the 549 ms and the 5400 ms above were measured on a many-core machine, and
// on a single-core box the same search costs two to three times as much, so a flat one second reads red for a build
// that is fine. The budget is 1000 ms on four cores or more and 1000 * 4 / cores below that - 4000 ms on one core,
// which still catches the 5400 ms regression this guard was written for.
//
// The guard pins the shape that keeps both: (a) the first search draws the cap's own rows and finishes inside that budget,
// (b) the line under the list counts the older entries the word matches and carries the chip that draws them, (c) one
// press draws them, each carrying its "older entry" mark, and the summary counts them, (d) the day headings are still
// there over the rows, one per day drawn - the pass this round rewrote still says what it said.
// GUARD-BUDGET: 240 s
const assert = require('node:assert/strict');
const path = require('node:path');
const harness = require('./round538-harness.cjs');
/* Round 16726 (w19): the search budget is declared against the box's cores, not a flat second. */
const VP_CORES_16726 = Math.max(1, (require('node:os').cpus() || []).length);
const VP_SEARCH_BUDGET_16726 = 1000 * Math.max(1, Math.ceil(4 / VP_CORES_16726));
process.chdir(path.join(__dirname, '..'));

(async () => {
  await harness(async ({ p, boot }) => {
    await boot();
    await p.setViewportSize({ width: 390, height: 844 });
    const hist = [];
    for (let i = 0; i < 400; i++) hist.push({ id: 'vid' + String(i).padStart(8, '0'), title: 'history video number ' + i, ts: 1700000000000 + i * 86400000, t: 12, dur: 120 });
    await p.evaluate((h) => {
      localStorage.clear();
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', histCap395: 200 }));
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: h, qcur: 0 }));
    }, hist);
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => document.querySelectorAll('#histList li[data-vid]').length > 0, null, { timeout: 30000 });

    const read = () => p.evaluate(() => {
      const lis = Array.from(document.querySelectorAll('#histList li[data-vid]'));
      const noteEl = document.querySelector('#histList .hist-held-note') || document.querySelector('#histList .hist-cap-note');
      const note = noteEl;
      const chip = document.querySelector('#histList .hist-held-show');
      const sum = document.getElementById('libSearchMsg');
      const marks = Array.from(document.querySelectorAll('#histList .hist-older-395'));
      return {
        drawn: lis.length,
        shown: lis.filter((x) => x.style.display !== 'none').length,
        note: note ? (note.textContent || '').replace(/\s+/g, ' ').trim() : '',
        chip: chip ? (chip.textContent || '').trim() : '',
        summary: sum ? (sum.textContent || '').replace(/\s+/g, ' ').trim() : '',
        marks: marks.length,
        heads: document.querySelectorAll('#histList .hist-day').length,
        headsShown: Array.from(document.querySelectorAll('#histList .hist-day')).filter((h) => h.style.display !== 'none').length,
      };
    });

    // (a) the first search: the cap's own rows, and inside a second
    const t0 = Date.now();
    await p.evaluate(() => { const el = document.getElementById('libSearch'); el.value = 'number 1'; el.dispatchEvent(new Event('input', { bubbles: true })); });
    await p.waitForFunction(() => { const s = document.getElementById('libSearchMsg'); return s && /Showing \d+ of \d+/.test(s.textContent || ''); }, null, { timeout: 30000 });
    const ms = Date.now() - t0;
    assert.ok(ms < VP_SEARCH_BUDGET_16726,
      '(a) the first search on 400 rows finishes inside ' + VP_SEARCH_BUDGET_16726 + ' ms on this ' +
      VP_CORES_16726 + '-core box: ' + ms + ' ms');
    /* the offer is painted by the search pass, a moment after the line: wait for it rather than sampling at a delay */
    await p.waitForFunction(() => !!document.querySelector('#histList .hist-held-show'), null, { timeout: 20000 });
    const first = await read();
    assert.equal(first.drawn, 200, '(a) and it draws the rows the cap draws, not the ones it set aside: ' + JSON.stringify(first.drawn));
    assert.match(first.summary, /^Showing \d+ of 200/, '(a) the summary counts the rows the list is drawing: ' + JSON.stringify(first.summary));
    assert.match(first.note, /older entries match this word/, '(a) the line names the older entries the word matches: ' + JSON.stringify(first.note));
    assert.equal(first.chip, 'Show them', '(a) and carries the chip that draws them: ' + JSON.stringify(first.chip));
    const named = Number((first.note.match(/(\d+) older entries/) || [])[1]);
    assert.ok(named > 0, '(a) the count is a real number of rows: ' + JSON.stringify(first.note));
    assert.equal(first.marks, 0, '(a) nothing is marked before the press: ' + JSON.stringify(first.marks));

    // (b) one press draws them, with the mark on each, and the summary follows
    await p.evaluate(() => { const t = document.getElementById('vpToast'); if (t) { t.classList.remove('show'); t.style.pointerEvents = 'none'; } });
    await p.locator('#histList .hist-held-show').click();
    await p.waitForFunction((n) => document.querySelectorAll('#histList li[data-vid]').length === 200 + n, named, { timeout: 30000 });
    const second = await read();
    assert.equal(second.drawn, 200 + named, '(b) the press draws exactly the older rows the line counted: ' + JSON.stringify(second));
    assert.equal(second.marks, named, '(b) every one of them carries the older-entry mark: ' + JSON.stringify(second.marks));
    assert.equal(second.chip, '', '(b) and the line goes, because its rows are on screen: ' + JSON.stringify(second.chip));
    assert.match(second.summary, new RegExp('^Showing \\d+ of ' + (200 + named)), '(b) the summary counts the drawn rows: ' + JSON.stringify(second.summary));

    // (c) the day headings are still built over the rows, one per day drawn
    assert.ok(second.heads > 0, '(c) the day headings are still there over the rows: ' + JSON.stringify(second.heads));
    assert.ok(second.headsShown > 0, '(c) and the ones over matching rows are shown: ' + JSON.stringify(second.headsShown));

    console.log('PASS history-search-fast: (a) first search ' + ms + ' ms, ' + first.drawn + ' drawn, ' + JSON.stringify(first.note) + ' [' + first.chip + ']' +
      ' | (b) after the press ' + second.drawn + ' drawn, ' + second.marks + ' marked, ' + JSON.stringify(second.summary) +
      ' | (c) ' + second.heads + ' headings, ' + second.headsShown + ' shown');
  });
})().catch((e) => { console.error(e && e.stack || e); process.exit(1); });
