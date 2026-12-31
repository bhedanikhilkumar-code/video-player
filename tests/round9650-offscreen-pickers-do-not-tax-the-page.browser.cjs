// Round 9650 (w2): four cards holding 2,000-option cue pickers taxed every reflow on the page.
//
// Measured on a 2,000-cue file: typing in the reader's search box cost 292-412 ms a keystroke with those cards in
// the layout. Each picker's option list is re-laid out by any reflow anywhere on the page, so a search box in a card
// at the top of the page was paying for four pickers far below it. With the pickers out of the layout the same
// keystrokes cost 93-166 ms; with every card but the reader out of it (round 9651) they cost 46-208 ms on a loaded
// box, and hiding the pickers altogether costs 21-33 ms - so the rest is the reader's own rows.
//
// The cards are off screen in exactly that case, so content-visibility keeps them out of layout until they are
// scrolled to. What this file checks: the keystroke cost while they are off screen, and that a card still renders
// its picker when it is scrolled into view - the fix must not make the card lighter by making it empty.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.setViewportSize({ width: 390, height: 900 });
  await p.evaluate(() => { document.querySelectorAll('details').forEach((d) => { if (!d.open) d.open = true; }); });
  await p.locator('#trFile261').setInputFiles('/tmp/big.vtt');
  await p.waitForTimeout(3000);

  const times = await p.evaluate(async () => {
    const el = document.getElementById('trSearch261');
    el.scrollIntoView({ block: 'center' });
    await new Promise((r) => setTimeout(r, 300));
    el.value = '';
    el.dispatchEvent(new Event('input', { bubbles: true }));
    await new Promise((r) => setTimeout(r, 250));
    const out = [];
    for (let i = 1; i <= 5; i++) {
      const t0 = performance.now();
      el.value = 'cue li'.slice(0, i);
      el.dispatchEvent(new Event('input', { bubbles: true }));
      document.body.offsetHeight;
      out.push(Math.round(performance.now() - t0));
      await new Promise((r) => setTimeout(r, 150));
    }
    return out;
  });
  const worst = Math.max(...times);
  assert.ok(worst < 260, 'a keystroke in the search box costs a fraction of the 303-417 ms it did: ' + JSON.stringify(times));

  // The picker is still there when its card is scrolled to.
  await p.evaluate(() => document.getElementById('subtitleEdit262').scrollIntoView({ block: 'center' }));
  await p.waitForTimeout(600);
  const card = await p.evaluate(() => {
    const c = document.getElementById('subtitleEdit262');
    const sel = document.getElementById('edCue262');
    const r = c.getBoundingClientRect();
    return { h: Math.round(r.height), options: sel.options.length, selH: Math.round(sel.getBoundingClientRect().height), visible: r.height > 100 };
  });
  assert.ok(card.options > 1000, 'the picker still holds every cue: ' + JSON.stringify(card));
  assert.ok(card.selH > 10, 'and is laid out on screen: ' + JSON.stringify(card));

  assert.deepEqual(errors, []);
  console.log('PASS an off-screen picker no longer taxes the page, and still renders when scrolled to');
}).catch((e) => { console.error(e); process.exitCode = 1; });
