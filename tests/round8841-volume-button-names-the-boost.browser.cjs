// Round 8841 (w6): "Volume up a little" stops at 100% and its toast said only "Volume: 100%.", while the Volume boost
// slider below it reaches 300%. A person who wanted louder sound pressed the button, read the number and had no reason to
// look further. At the ceiling the toast now names the control that goes further; below it, nothing is added.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, openSource }) => {
  await openSource();
  const click = (startVol) => p.evaluate(async (sv) => {
    const v = window.lpVideo || document.getElementById('lpVideo');
    v.volume = sv;
    const toastEl = document.getElementById('vpToast');
    if (toastEl) toastEl.textContent = '';
    document.getElementById('lpVolUpBtn').click();
    await new Promise((r) => setTimeout(r, 300));
    return { endVol: v.volume, toast: (toastEl ? toastEl.textContent : '').trim() };
  }, startVol);

  const below = await click(0.5);
  assert.equal(below.toast, 'Volume: 60%', 'below the ceiling the toast is unchanged: ' + below.toast);
  await p.waitForTimeout(1200);

  const ceiling = await click(0.95);
  assert.equal(ceiling.endVol, 1, 'the button still stops at 100%');
  assert.match(ceiling.toast, /Volume: 100%\. For louder sound, use Volume boost below - it goes up to 300%\./, 'at the ceiling it says where the rest is: ' + ceiling.toast);
  await p.waitForTimeout(1200);

  const full = await click(1);
  assert.match(full.toast, /use Volume boost below/, 'and it keeps saying so while the button cannot go further: ' + full.toast);

  // and the control it names really does go to 300
  const boost = await p.evaluate(async () => {
    const g = document.getElementById('lpGain');
    g.value = 300; g.dispatchEvent(new Event('input', { bubbles: true }));
    await new Promise((r) => setTimeout(r, 200));
    return { max: g.max, label: document.getElementById('lpGainVal').textContent };
  });
  assert.equal(boost.max, '300', 'the slider the sentence names reaches 300');
  assert.equal(boost.label, '300%', 'and its label says so: ' + boost.label);
  console.log('Round 8841: the volume button names Volume boost when it stops at 100%, and only then');
});
