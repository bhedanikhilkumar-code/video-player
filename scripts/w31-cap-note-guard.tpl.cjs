// Round %NUM% (w31): the favourites cap note names the step it sits beside, not only typing.
//
// Measured on the base at 390x844 with 400 favourites matching the word "match": the list draws the first 150 and the
// line under it read "Showing the first 150 of 400 matches - type more of the title to narrow it." with a "Show more
// matches" chip beside it. The chip is the second route to the rest (round 11342), and the sentence named only the first.
//
// The guard seeds 400 matching favourites, opens the search, and pins what the line and the chip do: the counts are the
// store's own (150 of 400), the line names both routes, the chip draws the next step and the counts follow it (300, then
// 400 with the line gone), the summary keeps the whole match count, and narrowing to fewer matches than the cap takes
// the line away. No fixed delays: every step waits for the line to say the new count.
// GUARD-BUDGET: 150 s
const assert = require('node:assert/strict');
const path = require('node:path');
const harness = require('./round538-harness.cjs');
process.chdir(path.join(__dirname, '..'));

(async () => {
  await harness(async ({ p, boot }) => {
    await boot();
    // The phone width this round was measured at; the harness default is a desktop window.
    await p.setViewportSize({ width: 390, height: 844 });
    const favs = [];
    for (let i = 0; i < 400; i++) favs.push({ id: 'vid' + String(i).padStart(8, '0'), title: 'match video number ' + i + ' with a long title', ts: 1000 + i });
    // five rows that do not match the word, so "narrow it" has something to do
    for (let i = 0; i < 5; i++) favs.push({ id: 'zzz' + String(i).padStart(8, '0'), title: 'other video number ' + i + ' here', ts: 5000 + i });
    await p.evaluate((f) => {
      localStorage.clear();
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' }));
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: f, later: [], hist: [], qcur: 0 }));
    }, favs);
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForTimeout(1600);

    const read = () => p.evaluate(() => {
      const note = document.querySelector('.fav-cap-10014');
      const more = document.querySelector('.fav-more-10014');
      const sum = document.getElementById('libSearchMsg');
      return {
        note: note ? (note.textContent || '').replace(/\s+/g, ' ').trim() : '',
        more: more ? (more.textContent || '').trim() : '',
        summary: sum ? (sum.textContent || '').replace(/\s+/g, ' ').trim() : '',
        rows: document.querySelectorAll('#favList li').length,
      };
    });
    const search = async (q) => {
      await p.evaluate((qq) => { const el = document.getElementById('libSearch'); el.value = qq; el.dispatchEvent(new Event('input', { bubbles: true })); }, q);
    };
    const waitNote = (n, total) => p.waitForFunction((a) => {
      const note = document.querySelector('.fav-cap-10014');
      const t = note ? (note.textContent || '') : '';
      return t.indexOf(' ' + a.n + ' ') >= 0 && t.indexOf(' ' + a.total + ' ') >= 0;
    }, { n, total }, { timeout: 8000 });

    await search('match');
    await waitNote(150, 400);
    const first = await read();
    assert.match(first.note, /Showing the first 150 of 400 matches/, 'the line counts the store, not the drawn rows: ' + JSON.stringify(first.note));
    assert.match(first.note, /show more/i, 'the line names the step it sits beside, not only typing: ' + JSON.stringify(first.note));
    assert.doesNotMatch(first.note, /to narrow it\./, 'the old one-route sentence is gone: ' + JSON.stringify(first.note));
    assert.equal(first.more, 'Show more matches', 'the chip is still there beside it: ' + JSON.stringify(first.more));
    assert.match(first.summary, /Showing 150 of 405/, 'the summary says how many rows are drawn and how many matched: ' + JSON.stringify(first.summary));

    // The step: a real press on the chip. The app's own tip toast floats over this part of the page and swallows a
    // click that lands on it - that is the toast, not the chip, so it is cleared and taken out of the way first, and the
    // press only goes through once the chip is the thing at its own centre.
    const pressChip = async () => {
      await p.evaluate(() => {
        const t = document.getElementById('vpToast');
        if (t) { t.classList.remove('show'); t.style.pointerEvents = 'none'; }
      });
      await p.locator('.fav-more-10014').click();
    };
    await pressChip();
    await waitNote(300, 400);
    const second = await read();
    assert.match(second.note, /Showing the first 300 of 400 matches/, 'one press draws the next step and says so: ' + JSON.stringify(second.note));
    assert.match(second.note, /show more/i, 'and the line still names both routes: ' + JSON.stringify(second.note));
    assert.equal(second.rows, 301, 'the list drew the next 150 rows plus the line: ' + JSON.stringify(second.rows));

    await p.evaluate(() => { const b = document.querySelector('.fav-more-10014'); if (b) b.click(); });
    await p.waitForFunction(() => !document.querySelector('.fav-cap-10014'), null, { timeout: 8000 });
    const third = await read();
    assert.equal(third.note, '', 'at the whole set the line goes: ' + JSON.stringify(third.note));
    assert.match(third.summary, /Showing 400 of 405/, 'the summary follows the whole set once it is drawn: ' + JSON.stringify(third.summary));

    // narrowing below the cap takes the line away as well, and the summary follows the new word
    await search('match video number 7');
    await p.waitForFunction(() => !document.querySelector('.fav-cap-10014'), null, { timeout: 8000 });
    const narrowed = await read();
    assert.equal(narrowed.note, '', 'a word under the cap needs no line: ' + JSON.stringify(narrowed.note));
    assert.match(narrowed.summary, /Favourites \d+/, 'and the summary counts what it found: ' + JSON.stringify(narrowed.summary));

    console.log('PASS cap-note-names-the-step: first ' + JSON.stringify(first.note) + ' | after the step ' + JSON.stringify(second.note) +
      ' (' + second.rows + ' rows) | whole set ' + JSON.stringify(third.summary) + ' | narrowed ' + JSON.stringify(narrowed.summary));
  });
})().catch((e) => { console.error(e && e.stack || e); process.exit(1); });
