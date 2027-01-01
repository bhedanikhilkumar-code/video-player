// Round 9698 (w2): the Gujarati "sort by plays" chip read "સૌથી વધુ ચલાવેલા પહેલા: બંધ" ("most played first"), and in the
// statistics panel at 320 px with big text that made it six lines tall - 114 px against the 89 px of the chips either
// side of it, in a row of chips that all take four. A chip half again as tall as its neighbours reads as broken.
//
// "ચલાવેલા પ્રમાણે" is "by plays" - the sort key the English chip names ("Sort by plays") rather than the longer
// "most played first" - and the chip now matches its row. The full explanation still reaches a screen reader through the
// chip's accessible name, which this test checks, so the shorter visible label does not lose what the chip does.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.setViewportSize({ width: 320, height: 900 });
  await p.evaluate(() => { localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'gu', bigText: true })); });
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });

  const read = () => p.evaluate(() => {
    const rows = ['weekCardBtn', 'statsPlaysBtn', 'statsTxtBtn'].map((id) => {
      const e = document.getElementById(id);
      if (!e) return { id, missing: true };
      const cs = getComputedStyle(e);
      const lh = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.2;
      return { id, text: (e.textContent || '').trim(), aria: e.getAttribute('aria-label') || '', h: Math.round(e.getBoundingClientRect().height), lines: Math.max(1, Math.round(e.getBoundingClientRect().height / lh)) };
    });
    return rows;
  });

  for (const where of ['page', 'stats']) {
    if (where === 'stats') { await p.evaluate(() => { const b = document.getElementById('statsBtn'); if (b) b.click(); }); await p.waitForTimeout(600); }
    const rows = await read();
    const plays = rows.find((r) => r.id === 'statsPlaysBtn');
    const others = rows.filter((r) => r.id !== 'statsPlaysBtn');
    assert.ok(plays && !plays.missing, 'the plays chip is on the ' + where + ' (' + JSON.stringify(rows) + ')');
    assert.match(plays.text, /ચલાવેલા/, 'the chip still says it sorts by plays (' + JSON.stringify(plays) + ')');
    assert.match(plays.text, /(બંધ|ચાલુ)/, 'and still says whether it is on or off (' + JSON.stringify(plays) + ')');
    assert.ok(plays.aria.length > 10, 'the accessible name still explains what the chip does (' + JSON.stringify(plays) + ')');
    const tallest = Math.max(...others.map((r) => r.h));
    assert.ok(plays.h <= tallest, 'the plays chip is no taller than the chips beside it on the ' + where + ' (' + plays.h + ' px against ' + tallest + ' px: ' + JSON.stringify(rows) + ')');
  }

  // It still works: the state word changes and the pressed state follows it.
  await p.evaluate(() => { const b = document.getElementById('statsPlaysBtn'); if (b) b.click(); });
  await p.waitForTimeout(400);
  const on = await p.evaluate(() => ({ text: (document.getElementById('statsPlaysBtn').textContent || '').trim(), pressed: document.getElementById('statsPlaysBtn').getAttribute('aria-pressed') }));
  assert.match(on.text, /ચાલુ/, 'turning it on says so (' + JSON.stringify(on) + ')');
  assert.equal(on.pressed, 'true', 'and the pressed state follows (' + JSON.stringify(on) + ')');

  assert.deepEqual(errors, []);
  console.log('PASS the Gujarati plays chip fits its row in both states and still says what it does');
}).catch((e) => { console.error(e); process.exitCode = 1; });
