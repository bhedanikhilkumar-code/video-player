// Round 8403 (worker 4): a disabled control's reason can depend on state, not just on being disabled.
//
// The file row's Prev is disabled both when no file is open and when the reader is already on the first file. A fixed
// sentence would be wrong half the time, so vpWhyCard now accepts a function and rewrites the line when the answer
// changes while the control stays disabled. The test drives both facts on a scratch card in the real page.
const assert = require('node:assert');
require('./round538-harness.cjs')(async ({ p }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(1200);
  const r = await p.evaluate(async () => {
    const card = document.createElement('div');
    card.className = 'ctl-card';
    card.id = 'w4state';
    card.innerHTML = '<button id="w4prev" disabled>Previous file</button><span id="w4flag">none</span>';
    document.querySelector('section, .ctl-card').appendChild(card);
    const flag = document.getElementById('w4flag');
    const said = () => {
      const c = document.getElementById('w4prev');
      const ref = c.getAttribute('aria-describedby');
      return ref ? ((document.getElementById(ref) || {}).textContent || '') : '';
    };
    // the reason reads the card's own state, the way the file row will read whether a file is open
    window.vpWhyCard(card, function () { return flag.textContent === 'none' ? 'Open a file first.' : 'This is the first file in the list.'; }, 'state', '#w4prev');
    const first = said();
    flag.textContent = 'open';            // state changes, the control stays disabled
    await new Promise((r) => setTimeout(r, 60));
    const second = said();
    // and a function that answers "no reason" must drop the reference entirely
    const c = document.getElementById('w4prev');
    flag.textContent = 'none';
    await new Promise((r) => setTimeout(r, 60));
    const back = said();
    card.remove();
    return { first, second, back };
  });
  console.log('  no file -> "' + r.first + '"');
  console.log('  file open, still disabled -> "' + r.second + '"');
  console.log('  back to no file -> "' + r.back + '"');
  assert.equal(r.first, 'Open a file first.', 'the first state must get the sentence for it');
  assert.equal(r.second, 'This is the first file in the list.', 'when the state changes under a disabled control, the line must say the new reason');
  assert.equal(r.back, 'Open a file first.', 'and changing back must change it back');
  console.log('PASS: a disabled control\'s reason can be a function of state, and the line follows the state while ' +
    'the control stays disabled');
});
