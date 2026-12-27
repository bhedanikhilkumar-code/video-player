// Round 9325: Y turns the file's subtitles off and on again, as the shortcut sheet says.
//
// The sheet lists "V / W / Y with a file open: mono sound, night sound, subtitles on / off". With the app's own
// subtitle file loaded - the overlay this player draws itself, not a <track> - Y did nothing at all: the key only
// knew the track's off button (#lpSubOff), and that button is hidden when the subtitles are the app's own. C was
// taught the same lesson in round 8141; Y was left behind, so the one row that names it could not be trusted.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  await p.setViewportSize({ width: 390, height: 844 });
  await boot();
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vp9325-'));
  const A = path.join(dir, 'a.mp4');
  fs.copyFileSync(path.join(__dirname, 'round9218-thirty-seconds.mp4'), A);
  await p.setInputFiles('#lpFile', [A]);
  await p.waitForFunction(() => document.getElementById('lpVideo').readyState >= 2, null, { timeout: 20000 });
  await p.setInputFiles('#subFile314', path.join(__dirname, 'f6-sync.vtt'));
  await p.waitForTimeout(500);
  await p.evaluate(() => {
    const v = document.getElementById('lpVideo');
    v.muted = true;
    v.pause();
    v.currentTime = 3;
  });
  await p.waitForTimeout(300);

  const press = async (k) => {
    await p.evaluate(() => { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); });
    await p.keyboard.press(k);
    await p.waitForTimeout(400);
  };
  // The chip the person reads: "Own subtitles: on" / "Own subtitles: off". It stays visible while a file is loaded,
  // so its words and aria-pressed carry the state - not its hidden flag.
  const state = () => p.evaluate(() => {
    const chip = document.getElementById('subOff314');
    const ov = document.getElementById('subOv314');
    return {
      on: chip ? chip.getAttribute('aria-pressed') === 'true' : null,
      word: chip ? chip.textContent.trim() : null,
      chipVisible: chip ? !chip.hidden : null,
      trackOffVisible: (() => { const b = document.getElementById('lpSubOff'); return b ? !b.hidden : null; })(),
      overlayHidden: ov ? ov.hidden : null,
    };
  });

  const a = await state();
  assert.equal(a.chipVisible, true, 'the own-subtitle chip is there once a subtitle file is loaded');
  assert.equal(a.on, true, 'the own subtitles start showing');
  assert.equal(a.trackOffVisible, false, 'the <track> off button is hidden for the app\'s own subtitles');

  await press('y');
  const b = await state();
  assert.equal(b.on, false, 'Y turns the own subtitles off (the chip reads "' + b.word + '")');
  assert.equal(b.overlayHidden, true, 'and the caption line is gone with them');

  await press('y');
  const c = await state();
  assert.equal(c.on, true, 'Y turns them back on (the chip reads "' + c.word + '")');

  console.log('Round 9325: Y turns the file\'s own subtitles off and on: ' + a.word + ' -> ' + b.word + ' -> ' + c.word);
  process.exit(0);
});
