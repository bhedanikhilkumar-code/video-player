// Round 9524 (w2): the study deck drew an opaque grey line where the rest of the app draws a glass edge.
//
// Measured at 1280 wide, before this round: section cards, help cards and the player's own control cards all carry a
// translucent hairline (rgba(255,255,255,.55) light, .1 dark), while the deck's cards (.r239-card) and its workbenches
// (.lp-workbench) carried the opaque --hairline (rgb 230,226,227 light, 59,52,56 dark). Two cards next to each other in
// one deck read as two different kinds of surface, in both themes.
//
// Matching the white hairline exactly was tried first and measured: on this page the card corner vanished, because a
// white line on a near-white page has nothing to contrast with. The line is translucent in both themes, tinted to the
// theme's ink so it still reads as an edge, and high contrast keeps its own opaque line.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.evaluate(() => { const c = document.getElementById('transcriptCard261'); if (c) c.open = true; });
  const border = (sel) => p.evaluate((s) => {
    const el = document.querySelector(s);
    if (!el) return null;
    const c = getComputedStyle(el).borderTopColor;
    const m = c.match(/rgba?\(([^)]+)\)/);
    const parts = m ? m[1].split(',').map((x) => x.trim()) : [];
    const alpha = parts.length === 4 ? Number(parts[3]) : 1;
    return { colour: c, alpha };
  }, sel);
  const theme = async (t) => { await p.evaluate((v) => { document.documentElement.setAttribute('data-theme', v); }, t); await p.waitForTimeout(300); };

  await theme('light');
  const deckLight = await border('#transcriptCard261');
  const helpLight = await border('.help-card');
  const workbenchLight = await border('.lp-workbench');
  assert.ok(deckLight && deckLight.alpha < 1, 'light: a deck card draws a translucent line, not the opaque hairline (' + (deckLight && deckLight.colour) + ')');
  assert.ok(helpLight && helpLight.alpha < 1, 'light: the help card it sits beside is translucent too (' + (helpLight && helpLight.colour) + ')');
  assert.ok(workbenchLight && workbenchLight.alpha < 1, 'light: so does a workbench (' + (workbenchLight && workbenchLight.colour) + ')');

  await theme('dark');
  const deckDark = await border('#transcriptCard261');
  assert.ok(deckDark && deckDark.alpha < 1, 'dark: the deck card is translucent too (' + (deckDark && deckDark.colour) + ')');
  assert.notEqual(deckDark.colour, deckLight.colour, 'dark: and the line changes with the theme');

  // High contrast keeps a drawn line on purpose; that is the one place an opaque border is the point.
  await p.evaluate(() => document.documentElement.classList.add('high-contrast'));
  await p.waitForTimeout(300);
  const hc = await border('#transcriptCard261');
  assert.ok(hc && hc.alpha === 1, 'high contrast: the deck card keeps an opaque line (' + (hc && hc.colour) + ')');
  assert.deepEqual(errors, []);
  console.log('PASS deck cards and workbenches draw a translucent hairline, and high contrast keeps a solid one');
}).catch((e) => { console.error(e); process.exitCode = 1; });
