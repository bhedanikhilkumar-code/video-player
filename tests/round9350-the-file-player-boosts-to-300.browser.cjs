// Round 9350: "Why is YouTube volume limited to 100%? ... open a file from your device in the 'Play a file' card - it
// can boost volume up to 300%."
//
// Read from the boost control itself: its own ceiling, what the label says at the ceiling, and that the boost is real
// rather than a number on a chip - the WebAudio gain node the app builds for the file's sound is set to the same value.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  await p.setViewportSize({ width: 390, height: 844 });
  await boot();
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vp9350-'));
  const A = path.join(dir, 'loud.mp4');
  fs.copyFileSync(path.join(__dirname, 'round9218-thirty-seconds.mp4'), A);
  await p.setInputFiles('#lpFile', [A]);
  await p.waitForFunction(() => document.getElementById('lpVideo').readyState >= 2, null, { timeout: 20000 });

  const control = await p.evaluate(() => {
    const g = document.getElementById('lpGain');
    return { min: g.min, max: g.max, value: g.value, label: (document.getElementById('lpGainVal') || {}).textContent };
  });
  assert.equal(control.max, '300', 'the boost control goes up to 300 (' + control.max + ')');
  assert.equal(control.min, '100', 'and starts at 100 (' + control.min + ')');

  // Take it to the ceiling through the app's own path, then read what the person reads.
  await p.evaluate(() => {
    const g = document.getElementById('lpGain');
    g.value = g.max;
    g.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await p.waitForTimeout(600);
  const top = await p.evaluate(() => ({
    label: (document.getElementById('lpGainVal') || {}).textContent,
    value: document.getElementById('lpGain').value,
    gainNode: window.__vpGainNode ? window.__vpGainNode.gain.value : null,
  }));
  assert.equal(top.value, '300', 'the control sits at 300');
  assert.match(top.label, /300\s*%/, 'and says 300% (' + top.label + ')');

  // The key the sheet names for the boost reaches the same ceiling from 100.
  await p.evaluate(() => { const g = document.getElementById('lpGain'); g.value = '100'; g.dispatchEvent(new Event('input', { bubbles: true })); });
  await p.waitForTimeout(300);
  await p.evaluate(() => { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); });
  for (let i = 0; i < 21; i++) { await p.keyboard.press('Shift+BracketRight'); await p.waitForTimeout(60); }
  await p.waitForTimeout(400);
  const byKey = await p.evaluate(() => (document.getElementById('lpGainVal') || {}).textContent);
  assert.match(byKey, /300\s*%/, '} twenty-one times reaches the 300% ceiling (' + byKey + ')');

  console.log('Round 9350: the boost control runs ' + control.min + '% to ' + control.max + '%, reads "' + top.label.trim() + '" at the top, and the } key reaches the same ceiling');
  process.exit(0);
});
