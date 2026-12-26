// Round 8398 (worker 4): the disabled reason has to follow the control, not be written at the call site.
//
// The app sets .disabled in 163 places, so asking each one to remember a sentence would leave the next one out. A card
// declares its reason once with vpWhyCard and this watches the card: a control disabled at declaration time gets the
// sentence, a control disabled later gets it when it changes, and a control that comes back to life loses it - and the
// line itself goes away when nothing refers to it any more.
const assert = require('node:assert');
require('./round538-harness.cjs')(async ({ p }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(1200);

  const r = await p.evaluate(async () => {
    const card = document.createElement('div');
    card.className = 'ctl-card';
    card.id = 'w4whyCard';
    card.innerHTML = '<button id="w4off" disabled>Export clip</button>' +
      '<button id="w4later">Save clip</button>' +
      '<button id="w4live">Play</button>';
    document.querySelector('section, .ctl-card').appendChild(card);
    const why = (id) => { const c = document.getElementById(id); const ref = c.getAttribute('aria-describedby'); return ref ? ((document.getElementById(ref) || {}).textContent || '') : ''; };
    const before = { off: why('w4off'), later: why('w4later'), live: why('w4live') };
    window.vpWhyCard(card, 'Load a video first.', 'probe');
    const wired = { off: why('w4off'), later: why('w4later'), live: why('w4live') };

    // a control that is disabled after the card was declared must pick the reason up from the change
    document.getElementById('w4later').disabled = true;
    await new Promise((r) => setTimeout(r, 60));
    const afterDisable = why('w4later');

    // and a control that comes back must lose it
    document.getElementById('w4later').disabled = false;
    await new Promise((r) => setTimeout(r, 60));
    const afterEnable = why('w4later');

    // the line survives while another control still uses it, and goes when none does
    const ref = document.getElementById('w4off').getAttribute('aria-describedby');
    const lineId = ref;
    document.getElementById('w4off').disabled = false;
    await new Promise((r) => setTimeout(r, 60));
    const lineGone = !document.getElementById(lineId);
    const offCleared = !document.getElementById('w4off').getAttribute('aria-describedby');

    card.remove();
    return { before, wired, afterDisable, afterEnable, lineGone, offCleared };
  });

  console.log('  before declaration: ' + JSON.stringify(r.before));
  console.log('  after declaration:  ' + JSON.stringify(r.wired));
  console.log('  disabled later -> "' + r.afterDisable + '"; enabled again -> "' + r.afterEnable + '"; line removed: ' + r.lineGone);
  assert.equal(r.before.off, '', 'nothing should describe the control before the card declares a reason');
  assert.equal(r.wired.off, 'Load a video first.', 'a control already disabled must get the sentence when the card declares it');
  assert.equal(r.wired.later, '', 'a control that is not disabled must not be given a reason');
  assert.equal(r.wired.live, '', 'a control that is not disabled must not be given a reason');
  assert.equal(r.afterDisable, 'Load a video first.', 'a control disabled after the declaration must pick the reason up from the change');
  assert.equal(r.afterEnable, '', 'a control that becomes enabled again must lose the reason');
  assert.ok(r.offCleared, 'the control that came back must have no aria-describedby');
  assert.ok(r.lineGone, 'the reason line must be removed once no control refers to it');

  console.log('PASS: a card declares its disabled reason once, controls pick it up when they become disabled and drop ' +
    'it when they come back, and the line disappears when nothing refers to it');
});
