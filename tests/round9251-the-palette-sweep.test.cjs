// Round 9251: the command palette's rows are swept in slices, so a row that stops doing anything fails a test.
//
// The palette carries about 1850 rows and a pick costs about a second, so one run cannot cover it. This test picks a
// fixed slice of rows, for real - a click on the row element, not a call to its action - waits for the page to settle,
// and compares a page-state signature before and after. A row that changes nothing is a failure unless it said why it
// could not run (the palette's own live region or a toast): an explained refusal and a dead row are different results.
//
// SLICE picks the window. Bump it, or set VP_PALETTE_SLICE, to cover the rest:
//   slice 0: rows 0-39   slice 1: rows 40-79   slice 2: rows 80-119   ... one slice per run, any order.
const assert = require('node:assert/strict');

const SLICE = Math.max(0, parseInt(process.env.VP_PALETTE_SLICE || '0', 10) || 0);
const PER_SLICE = 40;

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();

  const sig = () => p.evaluate(() => {
    const t = document.getElementById('vpToast');
    let ls = 0;
    try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); ls += k.length + String(localStorage.getItem(k) || '').length; } } catch (e) {}
    return [document.documentElement.className, Math.round(window.scrollY),
      (document.activeElement && document.activeElement.id) || '', (t && t.textContent) || '', ls, location.hash,
      document.querySelectorAll('[role=dialog],dialog[open]').length].join('|');
  });
  const openPal = async () => {
    await p.evaluate(() => { if (!document.getElementById('vpPalIn')) window.__vpPalette.open(); });
    await p.waitForTimeout(100);
  };

  await openPal();
  const labels = await p.evaluate(() => [...document.querySelectorAll('.vp-pal-item')]
    .map((r) => (r.textContent || '').replace(/☆|★/g, '').trim()));
  assert.ok(labels.length > 100, 'the palette lists its rows (' + labels.length + ')');

  const from = SLICE * PER_SLICE, to = Math.min(from + PER_SLICE, labels.length);
  assert.ok(from < labels.length, 'slice ' + SLICE + ' starts inside the list (' + labels.length + ' rows)');

  // Every row is measured from the same starting page, or a row that scrolls to a place the page is already scrolled to
  // reads as silent - which is what "Notes" did on the first run of this test, after an earlier row had scrolled there.
  const reset = async () => {
    await p.evaluate(() => {
      try { window.__vpPalette.close(); } catch (e) {}
      window.scrollTo(0, 0);
      const t = document.getElementById('vpToast');
      if (t) t.textContent = '';
      const live = document.getElementById('vpPalLive');
      if (live) live.textContent = '';
    });
    await p.waitForTimeout(80);
  };

  const dead = [];
  for (let i = from; i < to; i++) {
    const label = labels[i];
    await reset();
    const before = await sig();
    await openPal();
    const clicked = await p.evaluate((label) => {
      const row = [...document.querySelectorAll('.vp-pal-item')]
        .find((x) => (x.textContent || '').replace(/☆|★/g, '').trim() === label);
      if (!row) return false;
      row.click();
      return true;
    }, label);
    await p.waitForTimeout(280);
    const after = await sig();
    if (clicked && before === after) {
      const said = await p.evaluate(() => {
        const t = document.getElementById('vpToast'), live = document.getElementById('vpPalLive');
        return [((t && t.textContent) || ''), ((live && live.textContent) || '')].join(' ').trim();
      });
      if (!said) dead.push(label);
    }
  }

  assert.deepEqual(dead, [], 'every picked row either changed the page or said why it could not: ' + JSON.stringify(dead));
  console.log('PASS slice ' + SLICE + ' (' + from + '-' + (to - 1) + ' of ' + labels.length + ') - every row did something or said why');
});
