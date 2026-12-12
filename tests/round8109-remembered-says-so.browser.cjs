/* Round 8109 (w2): round 8108 restores a local file's subtitle correction when the file comes back,
   but it arrived silently - the row read "+1.0 s" with nothing saying why, on a card whose own
   wording for the <track> path is "Subtitles shifted by +1.0 s. (Remembered for this video.)".
   Measured on the tree before the fix: after a reload the message under the own-subtitle row read
   "Subtitles loaded: round8109.srt (1 lines)" while the timing row already showed +1.0 s. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
require('./round445-harness.cjs')(async ({ p, pick, files, origin }) => {
  const srt = '/tmp/round8109.srt';
  fs.writeFileSync(srt, '1\n00:00:00,000 --> 00:00:04,000\nFirst line\n');
  const boot = async () => {
    await p.goto(origin + '/?v=dQw4w9WgXcQ&cb=8109');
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
  }, { timeout: 10000 });
  await p.evaluate(() => { document.activeElement && document.activeElement.blur && document.activeElement.blur(); });
  await p.keyboard.press('F7');
  await p.waitForTimeout(250);
  await p.keyboard.press('F7');
  await p.waitForTimeout(350);

  await boot();
  const state = await p.evaluate(() => ({
    val: document.getElementById('lpSubSyncVal').textContent.trim(),
    msg: (document.getElementById('subMsg314') || {}).textContent || '',
    toast: (document.getElementById('vpToast') || {}).textContent || '',
  }));
  assert.equal(state.val, '+1.0 s', 'the correction came back with the file: ' + JSON.stringify(state.val));
  assert.match(state.msg, /Remembered for this video/, 'and the row says the timing was remembered: ' + JSON.stringify(state.msg));
  assert.match(state.msg, /Subtitles loaded: round8109\.srt/, 'without losing what it said about the file: ' + JSON.stringify(state.msg));

  console.log('Round 8109 remembered says so: a restored correction says it was remembered');
});
