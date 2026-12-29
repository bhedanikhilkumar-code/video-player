// Round 14524 (w5): the speed the app saved was never the speed it played.
// The player row's speed chips write their choice into vp-lp.v1's rate, and nothing read it back: measured with a
// local file, 1.5x saved as rate:1.5, and after a reload the next file opened and played at 1x while the speed card
// still showed its default. The saved rate is applied when a file's metadata arrives and the card's own custom-speed
// field shows it, so the number the app kept is the number the person hears and sees - and playback does not quietly
// put it back to 1.
const assert = require('node:assert/strict');
require('./round445-harness.cjs')(async ({ p, boot, pick, files, errors }) => {
  await pick([files[0]]);
  await p.waitForTimeout(400);
  await p.locator('#lpSpeed15Btn').click();
  await p.waitForTimeout(400);
  const saved = await p.evaluate(() => { try { return JSON.parse(localStorage.getItem('vp-lp.v1')).rate; } catch (e) { return null; } });
  assert.equal(saved, 1.5, 'the chip wrote 1.5 into the player controls store (' + JSON.stringify(saved) + ')');
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
  await p.waitForTimeout(700);
  await pick([files[0]]);
  await p.waitForTimeout(600);
  const reopened = await p.evaluate(() => ({ rate: document.getElementById('lpVideo').playbackRate, custom: (document.getElementById('speedCustom') || {}).value }));
  assert.ok(Math.abs(reopened.rate - 1.5) < 0.001, 'the file opens at the speed that was saved (' + JSON.stringify(reopened) + ')');
  assert.equal(reopened.custom, '1.5', 'and the speed card shows it (' + JSON.stringify(reopened) + ')');
  await p.evaluate(() => document.getElementById('lpVideo').play().catch(() => {}));
  await p.waitForTimeout(900);
  const playing = await p.evaluate(() => ({ rate: document.getElementById('lpVideo').playbackRate, custom: (document.getElementById('speedCustom') || {}).value }));
  assert.ok(Math.abs(playing.rate - 1.5) < 0.001, 'and playback keeps it (' + JSON.stringify(playing) + ')');
  assert.deepEqual(errors, []);
  console.log('PASS 1.5x saved in vp-lp.v1 comes back on the next open and on playback, and the speed card shows 1.5');
});
