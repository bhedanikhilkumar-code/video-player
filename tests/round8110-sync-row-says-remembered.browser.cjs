/* Round 8110 (w2): round 8109 made the own-subtitle row say that a restored correction was
   remembered. The Subtitle sync row beside it showed the same number with nothing under it, so two
   rows describing one state disagreed about what had happened. Measured on the tree before the fix:
   after a reload with +1.0 s restored, the sync row read "+1.0 s" and its own line was empty, while
   the own row said "Subtitles loaded: round8110.srt (1 lines) (Remembered for this video.)".
   Reading this test: the fixture pins the picked file's lastModified. Playwright stamps a picked
   file with the moment of the pick, so a test that pins nothing hands the app two different files
   across a reload - and round 8153 keys the remembered correction by name, size and timestamp, so
   the app is right to treat them as different. A fixture that changes the file between boots is
   measuring itself. If this test goes red, check the pin before checking the app.
*/
const assert = require('node:assert/strict');
const fs = require('node:fs');
require('./round445-harness.cjs')(async ({ p, pick, files, origin }) => {
  const srt = '/tmp/round8110.srt';
  // Round 9036: same cause as round 8109, which this test's sibling was red for. Playwright stamps a
  // picked file's lastModified with the moment of the pick, so the second boot handed the app a
  // different file by the timestamp round 8153 keys the correction by, and the row came back "0.0 s"
  // because it was a different file. A real file keeps its timestamp; the fixture pins one.
  await p.addInitScript(() => { try { Object.defineProperty(File.prototype, 'lastModified', { configurable: true, get() { return 1737000000000; } }); } catch (e) {} });
  fs.writeFileSync(srt, '1\n00:00:00,000 --> 00:00:04,000\nFirst line\n');
  const boot = async () => {
    await p.goto(origin + '/?v=dQw4w9WgXcQ&cb=8110');
    await p.waitForFunction(() => window.__vpMainOk325 && !document.getElementById('controls').hidden);
    await pick(files.slice(0, 1));
    await p.waitForFunction(() => document.querySelector('#lpVideo').readyState >= 2);
    await p.evaluate(() => { const v = document.querySelector('#lpVideo'); v.muted = true; const pr = v.play(); if (pr && pr.catch) pr.catch(() => {}); });
    await p.waitForTimeout(700);
    await p.setInputFiles('#subFile314', srt);
    await p.waitForTimeout(1000);
  };
  await boot();
  await p.waitForFunction(() => {
    const b = document.getElementById('lpSubMinus05'), v = document.getElementById('lpSubSyncVal');
    if (!b || !v) return false;
    const before = v.textContent;
    b.click();
    const moved = v.textContent !== before;
    if (moved) document.getElementById('lpSubSyncReset').click();
    return moved;
  }, null, { timeout: 10000 });
  await p.evaluate(() => { document.activeElement && document.activeElement.blur && document.activeElement.blur(); });
  await p.keyboard.press('F7');
  await p.waitForTimeout(250);
  await p.keyboard.press('F7');
  await p.waitForTimeout(350);

  await boot();
  const state = await p.evaluate(() => ({
    val: document.getElementById('lpSubSyncVal').textContent.trim(),
    syncMsg: (document.getElementById('lpSubSyncMsg') || {}).textContent || '',
    ownMsg: (document.getElementById('subMsg314') || {}).textContent || '',
  }));
  assert.equal(state.val, '+1.0 s', 'the correction came back: ' + JSON.stringify(state.val));
  assert.match(state.syncMsg, /Remembered for this video/, 'the sync row says the timing was remembered: ' + JSON.stringify(state.syncMsg));
  assert.match(state.syncMsg, /\+1\.0 s/, 'and names the timing it restored: ' + JSON.stringify(state.syncMsg));
  assert.match(state.ownMsg, /Remembered for this video/, 'while the own row still says it too: ' + JSON.stringify(state.ownMsg));

  // and an action still takes the line over, so this is not a line that can never change
  await p.evaluate(() => { document.activeElement && document.activeElement.blur && document.activeElement.blur(); });
  await p.keyboard.press('F7');
  await p.waitForTimeout(350);
  const after = await p.evaluate(() => ({
    val: document.getElementById('lpSubSyncVal').textContent.trim(),
    syncMsg: (document.getElementById('lpSubSyncMsg') || {}).textContent || '',
  }));
  assert.equal(after.val, '+1.5 s', 'a press still moves the timing: ' + JSON.stringify(after.val));
  assert.doesNotMatch(after.syncMsg, /Remembered for this video/, 'and the line now describes the press, not the restore: ' + JSON.stringify(after.syncMsg));

  console.log('Round 8110 sync row says remembered: both rows describe a restored correction, and an action replaces the line');
});
