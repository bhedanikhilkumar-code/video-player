// Round 9398: the typed box shows the timing that is set, not the last thing typed.
//
// The box held whatever was last typed while the chips, Reset and a restored correction moved the timing around it: the
// row read "+5.5 s" with "12.3" still sitting in the box beside it. Two numbers on one line disagreeing is the kind of
// thing a person notices and cannot resolve. The box now mirrors the timing, and is empty when the timing is zero.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await p.setInputFiles('#lpFile', __dirname + '/round9218-thirty-seconds.mp4');
  await p.waitForTimeout(1200);
  await p.setInputFiles('#subFile314', __dirname + '/f6-sync.vtt');
  await p.waitForTimeout(1200);
  const st = () => p.evaluate(() => ({
    box: document.getElementById('lpSubTypedIn').value,
    row: document.getElementById('lpSubSyncVal').textContent.trim(),
  }));
  const type = async (v) => {
    await p.evaluate((val) => {
      const i = document.getElementById('lpSubTypedIn');
      i.value = String(val);
      i.dispatchEvent(new Event('input', { bubbles: true }));
      document.getElementById('lpSubTypedGo').click();
    }, v);
    await p.waitForTimeout(400);
  };

  await type('12.3');
  const typed = await st();
  assert.equal(typed.box, '12.3', 'the box keeps what was typed (' + typed.box + ')');

  await p.click('#lpSubSyncReset');
  await p.waitForTimeout(500);
  const reset = await st();
  assert.equal(reset.row, '0.0 s', 'Reset puts the timing at zero (' + reset.row + ')');
  assert.equal(reset.box, '', 'and the box is empty, not still holding 12.3 (' + reset.box + ')');

  await p.click('#lpSubPlus5');
  await p.waitForTimeout(400);
  const five = await st();
  assert.equal(five.row, '+5.0 s', 'the chip sets five seconds (' + five.row + ')');
  assert.equal(five.box, '5', 'and the box shows the timing the chips set (' + five.box + ')');

  await p.click('#lpSubPlus05');
  await p.waitForTimeout(400);
  const half = await st();
  assert.equal(half.box, '5.5', 'half a second later the box follows again (' + half.box + ')');

  // The same on the local-file path, where the timing lives in the own-subtitle store.
  await type('-3');
  const local = await st();
  assert.equal(local.box, '-3', 'a typed negative value stays in the box (' + local.box + ')');
  await boot();
  await p.setInputFiles('#lpFile', __dirname + '/round9218-thirty-seconds.mp4');
  await p.waitForTimeout(1400);
  await p.setInputFiles('#subFile314', __dirname + '/f6-sync.vtt');
  await p.waitForTimeout(1400);
  const restored = await st();
  assert.equal(restored.row, '-3.0 s', 'the correction comes back with the file (' + restored.row + ')');
  assert.equal(restored.box, '-3', 'and the box shows it rather than starting empty (' + restored.box + ')');

  console.log('Round 9398: typed 12.3 -> Reset row ' + reset.row + ' box "' + reset.box + '" -> +5 chip box "' + five.box + '" -> +0.5 box "' + half.box + '" -> restored box "' + restored.box + '"');
  process.exit(0);
});
