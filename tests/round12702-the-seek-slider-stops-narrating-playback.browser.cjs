// Round 12702 (w16): the seek slider's spoken value is rewritten from the playback clock, so a person who tabs to the slider
// to seek is told the time again every second and cannot hear anything else. 12513 fixed the same disease in a live
// region; this is the control itself, and it is the one a person is most likely to be sitting on while playback runs.
//
// Measured on the tip: with the slider focused, its aria-valuetext was written 6 times in 5 seconds - "0:02 / 1:00",
// "0:03 / 1:00", and on. The value belongs to the person while they are on the control; it should be quiet there and
// current when they leave.
const assert = require('node:assert/strict');
process.chdir(require('node:path').join(__dirname, '..'));

const fake = require('./fake-player-iframe.cjs');

require('./round538-harness.cjs')(async ({ p }) => {
  await p.waitForTimeout(1200);
  await fake.install(p);
  await p.evaluate(() => {
    const inp = document.querySelector('#url, #linkInput, input[type="url"]');
    inp.value = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
    inp.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await p.locator('#loadBtn, #load, button:has-text("Load video")').first().click();
  await p.waitForFunction(() => [...document.querySelectorAll('iframe')].some((f) => /youtube/.test(f.src)), null, { timeout: 30000 });
  assert.ok(await fake.waitForCommand(p, 'setVolume', 15000), 'the app is talking to the player');
  await p.waitForTimeout(600);

  const focusedWrites = await p.evaluate(async () => {
    const s = document.getElementById('seek');
    s.focus();
    let n = 0;
    const mo = new MutationObserver(() => n++);
    mo.observe(s, { attributes: true, attributeFilter: ['aria-valuetext'] });
    await new Promise((r) => setTimeout(r, 5000));
    mo.disconnect();
    return { n, focused: document.activeElement === s, text: s.getAttribute('aria-valuetext') };
  });
  console.log('writes to the spoken value while the slider has focus, over 5 s: ' + focusedWrites.n + ' (' + focusedWrites.text + ')');
  assert.equal(focusedWrites.focused, true, 'the slider had focus for the measurement');
  assert.ok(focusedWrites.n <= 1, 'a slider nobody is touching narrates nothing to the person on it (' + focusedWrites.n + ' writes)');

  const afterBlur = await p.evaluate(async () => {
    const s = document.getElementById('seek');
    s.blur();
    let n = 0;
    const mo = new MutationObserver(() => n++);
    mo.observe(s, { attributes: true, attributeFilter: ['aria-valuetext'] });
    await new Promise((r) => setTimeout(r, 3000));
    mo.disconnect();
    return { n, text: s.getAttribute('aria-valuetext') };
  });
  console.log('writes after the focus leaves, over 3 s: ' + afterBlur.n + ' (' + afterBlur.text + ')');
  assert.ok(afterBlur.n >= 2, 'and it keeps the spoken time current once the person has left it (' + afterBlur.n + ' writes)');
});
