// Round 9118: a row whose control is off looked exactly like one that works. Measured with a file open, 108 rows point at
// a control that is disabled at that moment, and the person only found out after picking one - a wasted trip and a box
// that had already closed.
//
// The state now sits on a second line under the row's words, so the words a person searches for are exactly what they
// were. When the control carries its own reason - rounds 8429 and 8430 put those on the control as a line with the "why"
// class - the row quotes that sentence rather than inventing a second wording for the same state.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.waitForTimeout(900);
  await p.evaluate(() => document.activeElement && document.activeElement.blur());
  const fixture = require('./round590-opening.test.cjs');
  await p.locator('#lpFile').setInputFiles({ name: 'Owned steps.wav', mimeType: 'audio/wav', buffer: fixture() });
  await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2, null, { timeout: 30000 });
  await p.waitForTimeout(500);
  await p.evaluate(() => {
    document.querySelectorAll('section.sec-collapsed').forEach((x) => x.classList.remove('sec-collapsed'));
    document.querySelectorAll('details').forEach((d) => { d.open = true; });
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
  });
  await p.waitForTimeout(600);
  await p.keyboard.press('Control+k');
  await p.waitForFunction(() => { const i = document.getElementById('vpPalIn'); return i && i.offsetParent !== null; }, null, { timeout: 10000 });

  const row = (q) => p.evaluate((q) => {
    const i = document.getElementById('vpPalIn');
    i.value = q; i.dispatchEvent(new Event('input', { bubbles: true }));
    const d = document.querySelector('.vp-pal-item');
    if (!d) return null;
    const sub = d.querySelector('.vp-pal-rowsub9118');
    return {
      label: ((d.firstElementChild || {}).textContent || '').trim(),
      sub: sub ? sub.textContent.trim() : null,
      aria: d.getAttribute('aria-label') || '',
      key: d.getAttribute('data-key') || '',
    };
  }, q);

  // A control that is off and carries its own reason: the row quotes that sentence.
  const reason = await row('Jump to the highlight');
  assert.equal(reason.label, 'Jump to the highlight', 'the row still reads exactly what it read before (' + JSON.stringify(reason) + ')');
  assert.equal(reason.sub, 'Load a YouTube video first.', 'and the second line is the reason the control itself gives (' + JSON.stringify(reason) + ')');
  assert.ok(reason.aria.indexOf('Load a YouTube video first.') > 0, 'the state is in the row\'s accessible name too (' + JSON.stringify(reason.aria) + ')');

  // A control that is off with no reason line: the row says the state in the app's own words.
  const plain = await row('Redo excerpt range edit');
  assert.equal(plain.label, 'Redo excerpt range edit', 'the label is untouched (' + JSON.stringify(plain) + ')');
  assert.equal(plain.sub, 'Off right now', 'and the row says it is off (' + JSON.stringify(plain) + ')');

  // A control that works: no second line, and the accessible name is the label alone.
  const on = await row('Full screen button');
  assert.equal(on.sub, null, 'a row whose control works carries no state line (' + JSON.stringify(on) + ')');
  assert.equal(on.aria, on.label, 'and its accessible name is still just the label (' + JSON.stringify(on) + ')');

  // The words a person searches for are unchanged: the same query still finds the same row first.
  const byWords = await row('redo excerpt range');
  assert.equal(byWords.key, 'feat:#exRedo831', 'searching the label words still finds the row (' + JSON.stringify(byWords) + ')');

  assert.deepEqual(errors, []);
  console.log('PASS a row whose control is off says so on its own line, with the reason the control gives (' + JSON.stringify({ reason: reason.sub, plain: plain.sub }) + ')');
}).catch((e) => { console.error(e); process.exitCode = 1; });
