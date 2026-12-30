/* Round 8101 (w2): the subtitle-timing keys were untestable until round 6136 gave a local file a
   working subtitle path. The sheet says F6 and F7 move the subtitles half a second earlier or later,
   Shift makes that five seconds, and F8 puts the timing back to zero. Those are the keys round 5934
   found mis-wired - F7 stepped backwards because the chips were found by position - so they are
   checked against the timing line itself rather than against a chip's identity. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
require('./round445-harness.cjs')(async ({ p, pick, files, origin }) => {
  const srt = '/tmp/round8101.srt';
  fs.writeFileSync(srt, '1\n00:00:00,000 --> 00:00:04,000\nFirst line\n\n2\n00:00:04,000 --> 00:00:08,000\nSecond line\n');
  await p.goto(origin + '/?v=dQw4w9WgXcQ&cb=8101');
  await p.waitForFunction(() => window.__vpMainOk325 && !document.getElementById('controls').hidden);
  await pick(files.slice(0, 1));
  await p.waitForFunction(() => { const v = document.querySelector('#lpVideo'); return v && v.readyState >= 1; });
  await p.evaluate(() => { const v = document.querySelector('#lpVideo'); v.muted = true; v.play().catch(() => {}); });
  await p.waitForTimeout(700);
  await p.setInputFiles('#subFile314', srt);
  await p.waitForTimeout(800);

  const timing = () => p.evaluate(() => {
    const el = document.getElementById('lpSubSyncVal');
    return el ? el.textContent.trim() : '(missing)';
  });
  const press = async (k) => {
    await p.evaluate(() => { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); });
    await p.keyboard.press(k);
    await p.waitForTimeout(220);
    return timing();
  };

  // The row reads the file back from the track's blob URL asynchronously, so the chips refuse for a
  // moment after the pick. Wait for the row to answer before measuring anything.
  await p.waitForFunction(() => {
    const b = document.getElementById('lpSubMinus05'), v = document.getElementById('lpSubSyncVal');
    if (!b || !v) return false;
    const before = v.textContent;
    b.click();
    const moved = v.textContent !== before;
    if (moved) document.getElementById('lpSubSyncReset').click();
    return moved;
  }, null, { timeout: 10000 });
  assert.equal(await timing(), '0.0 s', 'the timing starts at zero');
  assert.equal(await press('F6'), '-0.5 s', 'F6 moves the subtitles half a second earlier');
  assert.equal(await press('F7'), '0.0 s', 'F7 moves them back');
  assert.equal(await press('F7'), '+0.5 s', 'F7 moves them later');
  assert.equal(await press('Shift+F7'), '+5.5 s', 'Shift+F7 moves them five seconds later');
  assert.equal(await press('Shift+F6'), '+0.5 s', 'Shift+F6 moves them five seconds earlier');
  assert.equal(await press('F8'), '0.0 s', 'F8 puts the timing back to zero');

  // the one-minute ceiling: the chips go aria-disabled and the line stops at 60
  for (let i = 0; i < 13; i++) await press('Shift+F7');
  const atCeiling = await timing();
  assert.equal(atCeiling, '+60.0 s', 'the timing stops at the one-minute ceiling: ' + atCeiling);
  const disabled = await p.evaluate(() => { const b = document.getElementById('lpSubPlus5'); return b ? b.getAttribute('aria-disabled') : '(missing)'; });
  assert.equal(disabled, 'true', 'the chip says it cannot go further: ' + disabled);
  assert.equal(await press('Shift+F7'), '+60.0 s', 'and another press does not pass it');

  console.log('Round 8101 subtitle timing keys: F6, F7, Shift+F6, Shift+F7 and F8 move the timing line, and it stops at the ceiling');
});
