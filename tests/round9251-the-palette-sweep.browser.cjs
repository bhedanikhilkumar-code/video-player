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
      document.querySelectorAll('[role=dialog],dialog[open]').length,
      // the palette flashes the control it took you to, for 2.4 s; a row whose target is already on screen scrolls
      // nowhere and this flash is the only sign it did anything
      document.querySelectorAll('.vp-find-flash').length].join('|');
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
  // Round 9252 (w2): the reset scrolled to the top and read the page at once, and a row can start a smooth scroll to
  // its own control - that animation outlives the pick, so the next row was measured from wherever the last one was
  // still travelling. Four rows in slice 2 (the volume and copy chips in the local-file card) read as dead for exactly
  // that reason and were fine. The page now has to be still at the top before anything is measured.
  const reset = async () => {
    await p.evaluate(() => { try { window.__vpPalette.close(); } catch (e) {} });
    await p.waitForTimeout(120);
    await p.evaluate(() => {
      const t = document.getElementById('vpToast');
      if (t) t.textContent = '';
      const live = document.getElementById('vpPalLive');
      if (live) live.textContent = '';
      document.querySelectorAll('.vp-find-flash').forEach((n) => n.classList.remove('vp-find-flash'));
    });
    let settled = false;
    for (let k = 0; k < 6 && !settled; k++) {
      await p.evaluate(() => { window.scrollTo(0, 0); document.documentElement.scrollTop = 0; document.body.scrollTop = 0; });
      await p.waitForTimeout(120);
      const a = await p.evaluate(() => Math.round(window.scrollY));
      await p.waitForTimeout(80);
      const b = await p.evaluate(() => Math.round(window.scrollY));
      settled = a === 0 && b === 0;
    }
    assert.ok(settled, 'the page is back at the top and still before the next row is measured');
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
    // A pick can scroll to its control with a smooth animation, which takes longer than a fixed wait: reading at a
    // fixed 280 ms caught the page before it had moved and called the row silent. Wait until the scroll stops.
    let last = -1;
    for (let k = 0; k < 12; k++) {
      await p.waitForTimeout(120);
      const now = await p.evaluate(() => Math.round(window.scrollY));
      if (now === last) break;
      last = now;
    }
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
