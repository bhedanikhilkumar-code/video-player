// Round 8965 (w6): the queue's Next played the link box, not the queued row. 8918 stopped playQueueAt writing the row's
// id into the box whenever the box already held text (so a paste was not replaced) - but loadVideo learns what to play
// by reading that box, so with anything typed in it Next played the typed link, or said the link was not valid. The row
// now travels to loadVideo as an argument. This guard fails on main: Next there plays the id typed into the box.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, origin }) => {
  await p.goto(origin + '/index.html', { waitUntil: 'domcontentloaded' });
  await p.waitForSelector('#linkInput', { timeout: 40000 });
  const rows = ['aaaaaaaaaa1', 'bbbbbbbbbb2', 'cccccccccc3'];
  await p.evaluate((ids) => {
    const box = document.getElementById('linkInput');
    box.value = ids.map((i) => 'https://www.youtube.com/watch?v=' + i).join(' ');
    box.dispatchEvent(new Event('input', { bubbles: true }));
    document.getElementById('queueBtn').click();
  }, rows);
  await p.waitForFunction(() => document.querySelectorAll('#queueList > *').length >= 3, null, { timeout: 30000 });
  // a link the person typed after queuing, which is NOT in the queue
  const typed = 'https://www.youtube.com/watch?v=dddddddddd4';
  await p.evaluate((t) => { const b = document.getElementById('linkInput'); b.value = t; b.dispatchEvent(new Event('input', { bubbles: true })); }, typed);
  await p.evaluate(() => document.getElementById('nextBtn').click());
  await p.waitForTimeout(2500);
  const state = await p.evaluate(() => ({ src: (document.querySelector('iframe') || {}).src || '', box: (document.getElementById('linkInput') || {}).value || '', err: (document.getElementById('libError') || {}).textContent || '' }));
  assert.match(state.src, /bbbbbbbbbb2/, 'Next plays the next queued row, not the box: iframe src ' + state.src + ' error ' + state.err);
  assert.ok(state.src.indexOf('dddddddddd4') < 0, 'and not the link typed into the box: ' + state.src);
  assert.equal(state.box, typed, 'and the link the person typed is still in the box: ' + state.box);
  console.log('Round 8965: the queue Next plays the queued row while the box keeps the typed link');
});
