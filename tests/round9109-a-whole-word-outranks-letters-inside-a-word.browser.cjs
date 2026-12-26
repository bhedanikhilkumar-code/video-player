// Round 9109: the finder matched by substring alone, so a query could open a row that only contains its letters inside a
// longer word. Measured over 96 plain queries, exactly one first place was that: "cut" opened "Your own shortcut keys"
// because shortcut contains cut, with "Listening cut list" behind it. "print" carried the same defect one place lower,
// where "File integrity" ranked second on the "fingerprint" in its search text.
//
// The fix is the matcher's, not the catalogue's: the four ranking tiers still decide first, so nothing moves across them,
// and inside a tier a match that starts a word comes before one that starts inside a word. Two of the 96 changed, both
// for the better; the other 94 were byte-identical.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.waitForTimeout(900);
  await p.evaluate(() => document.activeElement && document.activeElement.blur());
  await p.keyboard.press('Control+k');
  await p.waitForFunction(() => { const i = document.getElementById('vpPalIn'); return i && i.offsetParent !== null; }, null, { timeout: 10000 });

  const read = (q) => p.evaluate((q) => {
    const i = document.getElementById('vpPalIn');
    i.value = q; i.dispatchEvent(new Event('input', { bubbles: true }));
    return [...document.querySelectorAll('.vp-pal-item')].map((d) => d.getAttribute('aria-label') || d.textContent.trim());
  }, q);

  const cut = await read('cut');
  assert.equal(cut[0], 'Listening cut list', 'a word match comes before the same letters inside "shortcut" (' + JSON.stringify(cut) + ')');
  assert.ok(cut.some((l) => /shortcut/i.test(l)), 'and the row that only carries the letters is still in the results, not dropped (' + JSON.stringify(cut.slice(0, 6)) + ')');

  const print = await read('print');
  assert.equal(print[0], 'Print your lists', 'the row that prints comes first (' + JSON.stringify(print) + ')');
  assert.ok(!/File integrity/.test(print.slice(0, 2).join('|')), 'and the fingerprint row is not ranked above a printing one (' + JSON.stringify(print.slice(0, 4)) + ')');

  // The tiers are untouched: an exact label still beats a longer label that starts with the same words, which is what
  // round 9086 put there. "skip silence" is the row whose label is the phrase.
  const skip = await read('skip silence');
  assert.equal(skip[0], 'Skip silence', 'the exact label still opens on its own words (' + JSON.stringify(skip) + ')');

  assert.deepEqual(errors, []);
  console.log('PASS a whole word outranks the same letters inside a longer one (' + JSON.stringify({ cut: cut[0], print: print[0], skip: skip[0] }) + ')');
}).catch((e) => { console.error(e); process.exitCode = 1; });
