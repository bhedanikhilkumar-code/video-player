// Round 9410: the words a person types find the typed box, at the top of the list.
//
// The finder matches a phrase by substring, not by single words - so an entry whose keywords hold "exact" and "shift" in
// different places answers "12.3" and finds nothing for "exact shift", which is the phrase somebody would actually type.
// The palette is opened through the app's own Search chip, and each phrase must return the typed box as the first row.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  // The app's own control, not a synthetic entry into a state nobody sees.
  await p.evaluate(() => document.getElementById('palBtn').click());
  await p.waitForTimeout(600);
  const opened = await p.evaluate(() => { const d = document.getElementById('vpPal'); return !!d && d.open && !!document.getElementById('vpPalIn'); });
  assert.ok(opened, 'the Search chip opens the palette with its box ready');

  const search = async (q) => {
    await p.evaluate((qq) => { const i = document.getElementById('vpPalIn'); i.value = qq; i.dispatchEvent(new Event('input', { bubbles: true })); }, q);
    await p.waitForTimeout(450);
    return p.evaluate(() => {
      const rows = Array.from(document.querySelectorAll('#vpPalList [role="option"], #vpPalList li, #vpPalList button'));
      return { n: rows.length, top: rows.length ? rows[0].textContent.replace(/\s+/g, ' ').trim() : '', all: rows.slice(0, 3).map((r) => r.textContent.replace(/\s+/g, ' ').trim()) };
    });
  };

  for (const q of ['12.3', 'exact shift', 'exact timing', 'type the shift', 'type the subtitle timing']) {
    const r = await search(q);
    assert.ok(r.n > 0, 'typing "' + q + '" finds something (' + r.n + ' rows)');
    assert.match(r.top, /^Type the subtitle timing/, 'and the typed box is the first row for "' + q + '": ' + JSON.stringify(r.all));
  }

  // A word that has nothing to do with it must not bring it up, or the entry is noise.
  const noise = await search('chapters');
  assert.doesNotMatch(noise.top, /Type the subtitle timing/, 'an unrelated word does not put it on top: ' + JSON.stringify(noise.all));

  console.log('Round 9410: 12.3 / exact shift / exact timing / type the shift / type the subtitle timing all return the typed box first');
  process.exit(0);
});
