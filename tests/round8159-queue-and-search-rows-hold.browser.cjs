/* Round 8159 (w2): four more shortcut sheet rows driven against the app, in the half of the sheet this lane
   owns - the queue and the library search, as opposed to the player keys in a file-open or link-open state.
     N   next in queue: with two files picked, it moves to the second and stays there at the end
     P   previous in queue: it comes back to the first
     /   focuses the library search box
     Esc clears the library search box, which is one of the four things that row promises
   Each claim is read off the app: the file now playing is the name the player shows, not a variable the test
   set, and the search box is read from the focused element's own value.
   Not covered here: the other three things the Esc row promises (close the command palette, leave cinema
   mode, unlock the touch lock) - each needs its own state - and the queue rows that need a link, which are
   worker 5's half of the sheet. */
const assert = require('node:assert/strict');
require('./round445-harness.cjs')(async ({ p, pick, files, errors }) => {
  await pick([files[0], files[1]]);
  await p.waitForFunction(() => { const v = document.querySelector('#lpVideo'); return v && isFinite(v.duration); }, null, { timeout: 30000 });
  const playing = () => p.evaluate(() => { const n = document.querySelector('.pl-name'); return n ? n.textContent.trim() : null; });
  const press = async (k) => { await p.keyboard.press(k); await p.waitForTimeout(600); };

  assert.equal(await playing(), 'Opening.mp4', 'the first picked file is the one playing');
  await press('n');
  assert.equal(await playing(), 'Middle.mp4', 'N moves to the next file in the queue: ' + await playing());
  await press('n');
  assert.equal(await playing(), 'Middle.mp4', 'and at the end of the queue it stays on the last file: ' + await playing());
  await press('p');
  assert.equal(await playing(), 'Opening.mp4', 'P comes back to the previous file: ' + await playing());

  // / puts the cursor in the library search, and Esc empties it.
  await press('/');
  const focused = await p.evaluate(() => document.activeElement ? (document.activeElement.id || document.activeElement.tagName) : null);
  assert.equal(focused, 'libSearch', '/ focuses the library search box: ' + focused);
  await p.evaluate(() => { const el = document.activeElement; el.value = 'probe query'; el.dispatchEvent(new Event('input', { bubbles: true })); });
  await p.waitForTimeout(300);
  assert.equal(await p.evaluate(() => document.activeElement.value), 'probe query', 'the box holds what was typed');
  await press('Escape');
  assert.equal(await p.evaluate(() => document.activeElement.value), '', 'Esc empties the library search box: ' + JSON.stringify(await p.evaluate(() => document.activeElement.value)));
});
