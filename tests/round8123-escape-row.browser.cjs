/* Round 8123 (w2): the two-way audit found one real gap in the other direction - Escape is bound in
   four places and the sheet never named it, so a key that works was undocumented. The row is written
   only after driving all four states, because a row that says "closes the command palette" and is
   silent about the touch lock is the half-truth the audit exists to catch.
   Measured before the row existed: the sheet had no Escape row at all. States driven here, each with
   Escape and each required to change: the command palette (element present, then gone), cinema mode
   (#cinemaBtn adds cinema-on to <html>, Escape takes it off), the touch lock (#lockBtn aria-pressed
   true, then false) and the library search box (typed "abc", Escape empties it). */
const assert = require('node:assert/strict');
require('./round445-harness.cjs')(async ({ p, pick, files, origin }) => {
  await p.goto(origin + '/?v=dQw4w9WgXcQ&cb=8123');
  await p.waitForFunction(() => window.__vpMainOk325 && !document.getElementById('controls').hidden);
  await pick(files.slice(0, 1));
  await p.waitForFunction(() => document.querySelector('#lpVideo').readyState >= 2);
  await p.waitForTimeout(600);

  const row = await p.evaluate(() => {
    const li = document.getElementById('sc58');
    return li ? li.textContent.replace(/\s+/g, ' ').trim() : null;
  });
  assert.ok(row, 'the sheet has an Escape row');
  ['command palette', 'cinema mode', 'touch lock', 'library search'].forEach((what) => {
    assert.ok(row.toLowerCase().includes(what), 'the row names ' + what + ': ' + JSON.stringify(row));
  });

  const esc = async () => { await p.keyboard.press('Escape'); await p.waitForTimeout(450); };

  // 1 the command palette
  await p.evaluate(() => window.__vpPalette.open());
  await p.waitForTimeout(350);
  assert.equal(await p.evaluate(() => !!document.querySelector('.vp-pal, #vpPal')), true, 'the palette is open');
  await esc();
  assert.equal(await p.evaluate(() => !!document.querySelector('.vp-pal, #vpPal')), false, 'Escape closes the palette');

  // 2 cinema mode
  await p.click('#cinemaBtn');
  await p.waitForTimeout(450);
  assert.match(await p.evaluate(() => document.documentElement.className), /cinema-on/, 'cinema mode is on');
  await esc();
  assert.doesNotMatch(await p.evaluate(() => document.documentElement.className), /cinema-on/, 'Escape leaves cinema mode');

  // 3 the touch lock
  await p.click('#lockBtn');
  await p.waitForTimeout(400);
  assert.equal(await p.evaluate(() => document.getElementById('lockBtn').getAttribute('aria-pressed')), 'true', 'the touch lock is on');
  await esc();
  assert.equal(await p.evaluate(() => document.getElementById('lockBtn').getAttribute('aria-pressed')), 'false', 'Escape unlocks it');

  // 4 the library search box
  await p.evaluate(() => { const i = document.getElementById('libSearch'); i.focus(); i.value = 'abc'; i.dispatchEvent(new Event('input', { bubbles: true })); });
  await p.waitForTimeout(300);
  assert.equal(await p.evaluate(() => document.getElementById('libSearch').value), 'abc', 'the search box holds a word');
  await esc();
  assert.equal(await p.evaluate(() => document.getElementById('libSearch').value), '', 'Escape clears it');

  console.log('Round 8123 escape row: the sheet names Escape, and all four states it closes do close');
});
