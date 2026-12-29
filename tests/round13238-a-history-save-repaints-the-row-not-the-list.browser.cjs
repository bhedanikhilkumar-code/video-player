// Round 13238 (w15): a history row's Save chip changes that row, and pressing it repainted the whole history list - one tap
// rebuilt 123 rows at 160 ms with 120 rows of history and 403 rows at 225 ms with 400, while the favourites list's size made
// no difference (142-182 ms with 10 favourites against 154-177 ms with 400). This guard counts the rows one tap rebuilds and
// requires it to be the tapped row, then checks the row really shows the new state, so a repaint that skips the work is
// caught by the label and a repaint that does the work is caught by the count.
const assert = require('node:assert');
const harness = require('./round538-harness.cjs');
const mkRows = (n, pre) => Array.from({ length: n }, (_, i) => ({ id: (pre + i.toString(36) + 'abcdefghijklmnop').slice(0, 11), title: 'Video ' + i + ' about a fairly ordinary subject', ts: Date.now() - i * 60000, t: 0, dur: 600 }));
const HIST = 200;

harness(async ({ p, boot }) => {
  await p.evaluate(({ data }) => {
    localStorage.clear(); localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', histCap395: 400 }));
    localStorage.setItem('vp-library.v1', JSON.stringify(data));
  }, { data: { hist: mkRows(HIST, 'h'), favs: mkRows(10, 'f'), later: mkRows(5, 'l'), queue: mkRows(5, 'q') } });
  await boot();
  const out = await p.evaluate(async () => {
    const ul = document.getElementById('histList');
    if (!ul) return { why: 'no history list' };
    // the boot paints the library in stages, so the list is only the list once its row count stops moving
    let last = -1, stable = 0, waited = 0;
    while (stable < 3 && waited < 4000) {
      await new Promise((r) => setTimeout(r, 100)); waited += 100;
      const n = ul.children.length;
      if (n === last) stable++; else { stable = 0; last = n; }
    }
    const daysBefore = ul.querySelectorAll('.hist-day').length;
    const row = Array.from(ul.children).find((n) => n.querySelector && n.querySelector('button.lib-act') && (n.querySelector('button.lib-act').textContent || '').trim() === '☆ Save');
    const chip = row && row.querySelector('button.lib-act');
    if (!chip) return { why: 'no save chip on the second history row' };
    const id = row.getAttribute('data-vid');
    const before = (chip.textContent || '').trim();
    let mutations = 0;
    const obs = new MutationObserver((list) => { mutations += list.length; });
    obs.observe(ul, { childList: true, subtree: true, characterData: true, attributes: true });
    const t0 = performance.now();
    chip.click();
    const tap = Math.round(performance.now() - t0);
    await new Promise((r) => setTimeout(r, 400));
    obs.disconnect();
    const after = ul.querySelector('li[data-vid="' + id + '"] button.lib-act');
    const lib = JSON.parse(localStorage.getItem('vp-library.v1') || '{}');
    return {
      rows: ul.children.length, daysBefore, daysAfter: ul.querySelectorAll('.hist-day').length, id, before, tap, mutations,
      afterLabel: after ? (after.textContent || '').trim() : null,
      afterAria: after ? (after.getAttribute('aria-label') || '') : null,
      saved: (lib.favs || []).some((x) => x.id === id)
    };
  });
  assert.ok(!out.why, out.why);
  assert.equal(out.before, '☆ Save', 'the second history row does not start unsaved, so this guard measured the wrong chip: ' + JSON.stringify(out.before));
  assert.ok(out.saved, 'the tap did not save the video at all: ' + JSON.stringify(out));
  assert.equal(out.afterLabel, '★ Saved', 'the row does not show that it saved: ' + JSON.stringify(out.afterLabel));
  assert.ok(out.afterAria && out.afterAria.indexOf('★ Saved') === 0, 'the row\'s chip does not tell a screen reader it saved: ' + JSON.stringify(out.afterAria));
  assert.ok(out.daysBefore > 0, 'the history list is not grouped by day before the tap, so this guard cannot tell whether the tap keeps it that way: ' + out.daysBefore);
  assert.equal(out.daysAfter, out.daysBefore, 'the tap lost the day grouping the list had (' + out.daysBefore + ' day headers before, ' + out.daysAfter + ' after), so the repaint replaced the list instead of updating a row');
  assert.ok(out.mutations <= 4, 'one tap rebuilt ' + out.mutations + ' pieces of a ' + out.rows + '-row history list, so the cost follows the list rather than the row: ' + JSON.stringify({ tap: out.tap, mutations: out.mutations }));
  console.log('PASS round13238: a save on a ' + out.rows + '-row history list changed ' + out.mutations + ' node(s) in ' + out.tap + ' ms, and the row reads "' + out.afterLabel + '"');
}).catch((e) => { console.error('FAIL ' + e.message); process.exit(1); });
