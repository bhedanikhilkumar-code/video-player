// The local seek bar's thumbnail bubble answered only the pointer: focusing the
// bar and scrubbing with arrow keys never showed the time or chapter bubble.
// Focus and arrows now show it at the playhead; blur hides it.
require('./round445-harness.cjs')(async ({ p, pick, errors }) => {
  await pick();
  await p.waitForTimeout(1200);
  await p.focus('#lpSeekBar');
  await p.waitForTimeout(300);
  let st = await p.evaluate(() => ({ hidden: document.getElementById('lpThumb').hidden, txt: document.getElementById('lpThumbT').textContent }));
  if (st.hidden) throw new Error('thumbnail bubble stayed hidden when the bar gained keyboard focus');
  await p.evaluate(() => { document.getElementById('lpSeekBar').dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })); });
  await p.waitForTimeout(300);
  st = await p.evaluate(() => ({ hidden: document.getElementById('lpThumb').hidden, txt: document.getElementById('lpThumbT').textContent, t: document.getElementById('lpVideo').currentTime }));
  if (st.hidden) throw new Error('bubble did not stay up while arrow-key scrubbing');
  if (st.t < 9) throw new Error('arrow key did not seek (currentTime ' + st.t + ')');
  if (!/^0:1[01]/.test(st.txt)) throw new Error('bubble reads "' + st.txt + '" after the arrow seek (expected 0:10-ish)');
  await p.evaluate(() => { document.getElementById('lpSeekBar').blur(); });
  await p.waitForTimeout(150);
  st = await p.evaluate(() => ({ hidden: document.getElementById('lpThumb').hidden }));
  if (!st.hidden) throw new Error('bubble stayed up after the bar lost focus');
  require('node:assert/strict').deepEqual(errors, []);
  console.log('PASS local seek bubble follows keyboard focus and arrows, hides on blur');
});
