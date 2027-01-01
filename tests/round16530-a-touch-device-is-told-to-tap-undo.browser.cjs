// GUARD-BUDGET: 120 s - one boot at a phone width, a queued link, one removal, one read; measured ~30 s (runs twice:
// fine pointer, then the harness's coarse-pointer pass)
// Run: node tests/round16530-a-touch-device-is-told-to-tap-undo.browser.cjs
// Round 16530 (w30): the undo note named a keyboard key on every device. Measured on a coarse-pointer phone at 390x844:
// remove a queued video and the line reads "Removed from queue - press Alt+Z to undo", with an Undo chip on screen and no
// key to press.
//
// The guard holds the claim in both passes: where the pointer is a finger the note asks for a tap and never names Alt+Z;
// where there is a keyboard the key is still named.
const assert = require('node:assert/strict');

process.chdir(__dirname + '/..');
require('./round538-harness.cjs')(async ({ p }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(1200);
  const coarse = await p.evaluate(() => matchMedia('(pointer:coarse)').matches);

  await p.evaluate(() => { const l = document.getElementById('linkInput'); l.value = 'https://youtu.be/dQw4w9WgXcQ'; });
  await p.locator('#queueBtn').click();
  await p.waitForTimeout(1200);
  const marked = await p.evaluate(() => {
    const b = [...document.querySelectorAll('#queueList button')].find(x => /remove/i.test((x.getAttribute('aria-label') || '') + (x.textContent || '')));
    if (b) b.setAttribute('data-w30rm', '1');
    return !!b;
  });
  assert.ok(marked, 'the queued video has a remove control');
  await p.locator('[data-w30rm="1"]').click();
  await p.waitForTimeout(1300);

  const read = await p.evaluate(() => {
    const chip = document.querySelector('.vp-undo');
    const box = chip ? (chip.closest('[role=status],[aria-live]') || chip.parentElement) : null;
    return {
      note: box ? (box.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 160) : '',
      chip: chip ? (chip.getAttribute('aria-label') || chip.textContent || '').trim() : '',
      chipVisible: !!(chip && chip.getBoundingClientRect().width > 0),
    };
  });

  assert.ok(read.note, 'the removal is announced: ' + JSON.stringify(read));
  assert.ok(read.chipVisible, 'the Undo control is on screen to be tapped: ' + JSON.stringify(read));

  if (coarse) {
    assert.ok(!/Alt\+Z/i.test(read.note), 'a touch device is not told to press a key it does not have; the note says ' + JSON.stringify(read.note));
    assert.match(read.note, /tap Undo/i, 'the note asks for a tap; it says ' + JSON.stringify(read.note));
    assert.ok(!/Alt\+Z/i.test(read.chip), 'the Undo control does not lead with a key on touch; it reads ' + JSON.stringify(read.chip));
  } else {
    assert.match(read.note, /Alt\+Z/i, 'with a keyboard the note still names the key; it says ' + JSON.stringify(read.note));
    assert.match(read.chip, /Alt\+Z/i, 'the Undo control still names the key with a keyboard; it reads ' + JSON.stringify(read.chip));
  }
  console.log('PASS round16530 (' + (coarse ? 'coarse pointer' : 'fine pointer') + '): note "' + read.note + '" chip "' + read.chip + '"');
});
