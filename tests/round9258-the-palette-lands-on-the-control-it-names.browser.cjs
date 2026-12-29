// Round 9258: a palette row that names a control lands on that control.
//
// The sweep in round 9251 checks that a pick changes something - scroll, flash, focus. That is a weaker claim than "it
// took you to the thing it named": a row wired to the wrong control still scrolls and still flashes. This test picks
// rows whose label names a control (a button, a field, a chip), reads the element the pick flashed, and holds it to the
// words in the row. A row that lands nowhere is only a failure when nothing explained it, and an abbreviation the row
// itself uses ("10s" for "10 seconds") is not a mismatch.
//
// SLICE picks the window, forty rows at a time, like the sweep: VP_PALETTE_TARGET_SLICE=0, 1, 2 ...
const assert = require('node:assert/strict');

const SLICE = Math.max(0, parseInt(process.env.VP_PALETTE_TARGET_SLICE || '0', 10) || 0);
const PER_SLICE = 40;

const norm = (s) => String(s || '').toLowerCase()
  .replace(/(\d+)\s*s\b/g, '$1 seconds')            // the rows say "10s" where the control says "10 seconds"
  .replace(/(\d+)\s*m\b/g, '$1 minutes')
  .replace(/[^a-z0-9 ]/g, ' ')
  .replace(/\b(button|field|chip)\b/g, ' ')
  .replace(/\s+/g, ' ').trim();

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();

  const openPal = async () => {
    await p.evaluate(() => { if (!document.getElementById('vpPalIn')) window.__vpPalette.open(); });
    await p.waitForTimeout(90);
  };
  const reset = async () => {
    await p.evaluate(() => { try { window.__vpPalette.close(); } catch (e) {} });
    // the palette locks page scrolling while it is open, so the close has to land before the scroll can be reset
    for (let k = 0; k < 10; k++) {
      const gone = await p.evaluate(() => !document.getElementById('vpPalIn'));
      if (gone) break;
      await p.waitForTimeout(80);
    }
    await p.waitForTimeout(80);
    await p.evaluate(() => {
      window.scrollTo(0, 0); document.documentElement.scrollTop = 0; document.body.scrollTop = 0;
      document.querySelectorAll('.vp-find-flash').forEach((n) => n.classList.remove('vp-find-flash'));
      const t = document.getElementById('vpToast'); if (t) t.textContent = '';
      const live = document.getElementById('vpPalLive'); if (live) live.textContent = '';
    });
    // What matters is that the page is still, not that it is exactly at zero: the app restores its own scroll position
    // on load and a fresh page can sit a hundred pixels down. A stable baseline is what makes the next reading a
    // measurement of the pick.
    let settled = false;
    for (let k = 0; k < 8 && !settled; k++) {
      await p.evaluate(() => { window.scrollTo(0, 0); document.documentElement.scrollTop = 0; document.body.scrollTop = 0; });
      await p.waitForTimeout(110);
      const a = await p.evaluate(() => Math.round(window.scrollY));
      await p.waitForTimeout(70);
      const b = await p.evaluate(() => Math.round(window.scrollY));
      settled = a === b;
    }
    if (!settled) {
      const dbg = await p.evaluate(() => ({ sy: Math.round(window.scrollY), h: document.documentElement.scrollHeight, ch: document.documentElement.clientHeight, bodyOv: getComputedStyle(document.body).overflow, pal: !!document.getElementById('vpPalIn') }));
      assert.fail('the page is still at the top before the next row is measured ' + JSON.stringify(dbg));
    }
  };

  await openPal();
  const labels = await p.evaluate(() => [...document.querySelectorAll('.vp-pal-item')]
    .map((r) => (r.textContent || '').replace(/☆|★/g, '').trim()));
  const named = labels.filter((l) => /\b(button|field|chip)\b/i.test(l));
  assert.ok(named.length > 100, 'the palette has rows that name a control (' + named.length + ')');

  const from = SLICE * PER_SLICE, to = Math.min(from + PER_SLICE, named.length);
  assert.ok(from < named.length, 'slice ' + SLICE + ' starts inside the list (' + named.length + ' rows)');

  const wrong = [];
  for (let i = from; i < to; i++) {
    const label = named[i];
    await reset();
    await openPal();
    const clicked = await p.evaluate((label) => {
      const row = [...document.querySelectorAll('.vp-pal-item')].find((x) => (x.textContent || '').replace(/☆|★/g, '').trim() === label);
      if (!row) return false;
      row.click();
      return true;
    }, label);
    let landed = null;
    for (let k = 0; k < 10 && !landed; k++) {
      await p.waitForTimeout(120);
      landed = await p.evaluate(() => {
        const el = document.querySelector('.vp-find-flash');
        return el ? { id: el.id || '', text: (el.textContent || '').replace(/\s+/g, ' ').trim(), aria: el.getAttribute('aria-label') || '' } : null;
      });
    }
    if (!clicked) continue;
    const said = await p.evaluate(() => {
      const t = document.getElementById('vpToast'), live = document.getElementById('vpPalLive');
      return [((t && t.textContent) || ''), ((live && live.textContent) || '')].join(' ').trim();
    });
    if (!landed) {
      // landing nowhere is fine only when the palette said why it could not take you there
      if (!said) wrong.push({ label, why: 'landed nowhere and said nothing' });
      continue;
    }
    const want = norm(label), hay = norm(landed.text + ' ' + landed.aria + ' ' + landed.id);
    const missing = want.split(' ').filter((w) => w.length > 2 && hay.indexOf(w) < 0);
    if (missing.length) wrong.push({ label, why: 'landed on #' + landed.id + ' "' + landed.text.slice(0, 40) + '" missing: ' + missing.join(',') });
  }

  assert.deepEqual(wrong, [], 'every row that names a control lands on that control: ' + JSON.stringify(wrong, null, 1));
  console.log('PASS slice ' + SLICE + ' (' + from + '-' + (to - 1) + ' of ' + named.length + ' control rows) - every pick landed on the control its label names');
});
