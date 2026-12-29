// Round 9097: the Watch later, Favourites and Recently watched cards each carry a chip whose words are "Save as
// text file". Typing those words into the finder (Ctrl+K) returned nothing at all - the history row was named
// "History as text file" and the other two lists had no row - so the words printed on the button were not words
// the finder answered, which is the rule rounds 9409 to 9422 settled one control at a time. Each list has its row.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const open = async () => {
    await boot();
    await p.evaluate(() => document.activeElement && document.activeElement.blur());
    await p.keyboard.press('Control+k');
    await p.waitForFunction(() => { const i = document.getElementById('vpPalIn'); return i && i.offsetParent !== null; }, null, { timeout: 10000 });
  };
  const ask = (q) => p.evaluate((qq) => {
    const i = document.getElementById('vpPalIn'); i.value = qq; i.dispatchEvent(new Event('input', { bubbles: true }));
    return new Promise((r) => setTimeout(() => r([...document.querySelectorAll('.vp-pal-item')].map((d) => (d.getAttribute('aria-label') || d.textContent || '').replace(/\s+/g, ' ').trim())), 420));
  }, q);

  await open();

  // The chip's own words, typed as they are printed, answer with one row per list.
  const typed = await ask('save as text file');
  const names = typed.join(' | ');
  assert.ok(typed.length >= 3, 'the chip\'s words find the list rows (' + typed.length + ': ' + names + ')');
  assert.ok(typed.some((t) => /watch later/i.test(t)), 'Watch later is among them (' + names + ')');
  assert.ok(typed.some((t) => /favourites/i.test(t)), 'so is Favourites (' + names + ')');
  assert.ok(typed.some((t) => /history|recently watched/i.test(t)), 'and Recently watched (' + names + ')');

  // And each chip on the page, read for its own words, finds a row that names its list.
  const chips = await p.evaluate(() => ['laterTxtBtn', 'favTxtBtn', 'histTxtBtn'].map((id) => {
    const b = document.getElementById(id);
    return { id, label: b ? (b.textContent || '').replace(/\s+/g, ' ').trim() : '' };
  }));
  for (const c of chips) {
    assert.equal(c.label, 'Save as text file', 'the chip still carries those words (' + c.id + ': ' + c.label + ')');
    const rows = await ask(c.label);
    assert.ok(rows.length >= 3, 'typing it finds the rows for every list (' + c.id + ': ' + rows.length + ')');
  }

  assert.deepEqual(errors, []);
  console.log('PASS the words on the Save as text file chips find their rows in the finder');
}).catch((e) => { console.error(e); process.exitCode = 1; });
