// Round 9098: a guard over the finder's own index. For every row that names a control, the words printed on
// that control must find a row that reaches the same control - that is the defect rounds 9409 to 9422 fixed one
// control at a time and the one this round fixed for "Collapse all", whose row carried no searchable words.
//
// The index is 1889 rows and only 8 of them name an element. The other 1881 are counted here, by reason, and the
// counts are asserted: a row that stops being covered has to be a decision someone makes, not a quiet drift.
//   1803 feat rows  - the row reaches its control through a closure, so it names no element a test can read.
//                      Growing the guard means declaring a target on the ones whose control a person would search
//                      for, one area at a time; the count above is what that work lowers.
//     37 head rows   - a section heading, not a control. Its printed words are a label, not something to search.
//     28 cardtitle   - a card's title, same reason.
//     13 sec rows    - a section anchor, same reason.
//      3 act rows    - the control's own label is not words a person types: "◐Theme: Auto" and "🎬 Cinema" open with
//                      a symbol, and the language chip prints the language it is currently in, in that language.
//      1 act row     - "Back to top" is an action with no control at all: it scrolls the window. The row still
//                      has to be there, and it is the only one allowed to name no element.
//      4 act rows    - checked here: Collapse all, Install app, Exit at end, Per-video volume.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.waitForTimeout(900);
  await p.evaluate(() => document.activeElement && document.activeElement.blur());
  await p.keyboard.press('Control+k');
  await p.waitForFunction(() => { const i = document.getElementById('vpPalIn'); return i && i.offsetParent !== null; }, null, { timeout: 10000 });

  const out = await p.evaluate(() => {
    const i = document.getElementById('vpPalIn');
    i.value = ''; i.dispatchEvent(new Event('input', { bubbles: true }));
    const rows = [...document.querySelectorAll('.vp-pal-item')].map((d) => ({ key: d.getAttribute('data-key') || '', label: d.getAttribute('aria-label') || d.textContent.trim() }));
    const counts = {}; const elementFree = []; const noRow = []; const checked = [];
    rows.forEach((r) => {
      const pfx = r.key.indexOf(':') > 0 ? r.key.slice(0, r.key.indexOf(':')) : r.key;
      counts[pfx] = (counts[pfx] || 0) + 1;
      if (pfx !== 'act') return;
      const el = document.getElementById(r.key.slice(4));
      if (!el) { elementFree.push(r.key); return; }
      const t = (el.textContent || '').replace(/\s+/g, ' ').trim();
      if (!/^[A-Za-z]/.test(t) || /\d/.test(t) || !/[A-Za-z]{3}/.test(t)) { counts['act-symbol'] = (counts['act-symbol'] || 0) + 1; return; }
      i.value = t; i.dispatchEvent(new Event('input', { bubbles: true }));
      const hit = [...document.querySelectorAll('.vp-pal-item')].some((d) => d.getAttribute('data-key') === r.key);
      if (!hit) noRow.push({ key: r.key, typed: t, rowLabel: r.label });
      else checked.push(r.key);
    });
    return { total: rows.length, counts, elementFree, noRow, checked };
  });

  assert.equal(out.noRow.length, 0, 'every control the index names answers to its own words: ' + JSON.stringify(out.noRow));
  assert.equal(out.total, 1889, 'the index is the size this guard was written against (' + out.total + ')');
  assert.deepEqual(out.counts, { feat: 1803, head: 37, cardtitle: 28, sec: 13, act: 8, 'act-symbol': 3 }, 'the skip counts are the ones written down here, by reason (' + JSON.stringify(out.counts) + ')');
  assert.deepEqual(out.elementFree, ['act:backTop'], 'the only row allowed to name no control is Back to top, which scrolls the window (' + JSON.stringify(out.elementFree) + ')');
  assert.deepEqual(out.checked.slice().sort(), ['act:fsExitBtn', 'act:installBtn', 'act:pvVolBtn', 'act:secAllBtn'], 'the rows that were checked (' + JSON.stringify(out.checked) + ')');

  assert.deepEqual(errors, []);
  console.log('PASS every finder row that names a control answers to the words on that control (' + out.checked.join(', ') + ')');
}).catch((e) => { console.error(e); process.exitCode = 1; });
