// Round 8451 (worker 4): the pressed chip's ring clears the 3:1 floor in both themes, measured, not assumed.
//
// Round 8450 replaced the 2px border with a 1px accent border plus a 1px inset ring, so the chip stops growing on a
// press. That makes the ring the only thing carrying the state, and the ring is --accent - a colour another lane can
// change. This pins the measurement: border against the card fill, and the label against the chip fill, in the light
// and the dark theme, with a planted low-contrast ring to prove the check can fail.
const assert = require('node:assert');
const fx = require('./vp-fixtures.cjs');

require('./round538-harness.cjs')(async ({ p }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(1500);
  const clip = fx.clip('sample.mp4', 5);
  await p.locator('#lpFile').setInputFiles(clip, { timeout: 60000 });
  await p.locator('#lcFile445').setInputFiles(clip, { timeout: 60000 });
  await p.waitForFunction(() => { const a = document.getElementById('lpVideo'), b = document.getElementById('lcVideo445'); return a.readyState >= 2 && b.readyState >= 2 && !a.seeking && !b.seeking; }, null, { timeout: 30000 });
  await p.evaluate(() => { let el = document.getElementById('soundCompare448'); while (el) { if (el.tagName === 'DETAILS') el.open = true; el = el.parentElement; } });
  await p.waitForTimeout(600);

  // contrast measured from the colours the page actually computed, in the same shape the contrast sweeps use
  // the app re-renders the player on a theme change, so a read in the same tick catches the old theme's fill - the
  // first version of this test reported 1.17:1 for a label that is 14:1 once the re-render has settled.
  const setTheme = async (t) => { await p.evaluate((x) => document.documentElement.setAttribute('data-theme', x), t); await p.waitForTimeout(400); };
  const read = (extraCss) => p.evaluate(async (css) => {
    if (css) { const st = document.createElement('style'); st.id = 'r8451Probe'; st.textContent = css; document.head.append(st); }
    // the card repaints its chips on every press, so a node held from before the click is detached and reads default
    // styles - the second version of this test measured white for a chip that is dark, for exactly that reason. Every
    // read re-queries the chip by id.
    const q = () => document.getElementById('acMain448');
    if (q().getAttribute('aria-pressed') === 'true') { q().click(); await new Promise((r) => setTimeout(r, 150)); }
    q().click();
    await new Promise((r) => setTimeout(r, 200));
    const b = q();
    const s = getComputedStyle(b), card = getComputedStyle(document.getElementById('soundCompare448'));
    const out = { pressed: b.getAttribute('aria-pressed'), border: s.borderTopColor, chipBg: s.backgroundColor, text: s.color, cardBg: card.backgroundColor, shadow: s.boxShadow };
    if (css) { const st = document.getElementById('r8451Probe'); if (st) st.remove(); }
    return out;
  }, extraCss);
  const parse = (s) => (s.match(/[\d.]+/g) || []).slice(0, 3).map(Number);
  const lum = (c) => { const [r, g, bl] = c.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * r + 0.7152 * g + 0.0722 * bl; };
  const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return +((x + 0.05) / (y + 0.05)).toFixed(2); };
  const ringOf = (r) => ratio(parse(r.border), parse(r.cardBg));
  const textOf = (r) => ratio(parse(r.text), parse(r.chipBg));

  for (const theme of ['light', 'dark']) {
    await setTheme(theme);
    const r = await read(null);
    assert.strictEqual(r.pressed, 'true', theme + ': the chip has to be pressed before the ring means anything');
    assert.ok(/inset/.test(r.shadow), theme + ': the second pixel has to be the inset ring, not a wider border (' + r.shadow + ')');
    console.log('  ' + theme + ': ring ' + r.border + ' on ' + r.cardBg + ' = ' + ringOf(r) + ':1, label ' + textOf(r) + ':1');
    assert.ok(ringOf(r) >= 3, theme + ': the pressed ring is ' + ringOf(r) + ':1 against the card, under the 3:1 floor');
    assert.ok(textOf(r) >= 4.5, theme + ': the pressed label is ' + textOf(r) + ':1 against the chip, under the 4.5:1 floor');
  }

  // the plant: a ring the same colour as the card has to be reported as failing
  await setTheme('light');
  const planted = await read('#soundCompare448 button[aria-pressed="true"]{border-color:#fdfdfd!important;box-shadow:inset 0 0 0 1px #fdfdfd!important}');
  console.log('  plant: ring ' + planted.border + ' on ' + planted.cardBg + ' = ' + ringOf(planted) + ':1');
  assert.ok(ringOf(planted) < 3, 'the check must report a ring the colour of the card: it read ' + ringOf(planted) + ':1');
  console.log('PASS: the pressed chip ring clears 3:1 and its label 4.5:1 in both themes, and a ring the colour of the card is reported');
});
