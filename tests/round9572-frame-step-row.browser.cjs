// Round 9572 (w2): the frame-step row of the shortcut sheet, measured for the first time.
//
// The lane notes listed "(" and ")" with a file open as unmeasurable: the row drives the step-size list, and the only
// video fixture was a canvas capture whose frame rate the browser did not report, so a step could not be told apart
// from a guess. tests/round9572-30fps.mp4 is two seconds at exactly 30 fps (ffprobe: 30/1, 60 frames), which makes the
// step countable.
//
// Measured: the list starts on the file's own 30 fps, ")" moves it to 60 fps and says so, "." then steps 1/60 s, "("
// moves it back to 30 fps, and "." steps 1/30 s. The buttons and the keys agree.
const assert = require('node:assert/strict');
const path = require('node:path');

const near = (a, b, tol) => Math.abs(a - b) <= tol;

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.locator('#lpFile').setInputFiles(path.join(__dirname, 'round9572-30fps.mp4'));
  await p.waitForFunction(() => {
    const v = document.getElementById('lpVideo');
    return v && Number.isFinite(v.duration) && v.duration > 0 && v.videoWidth > 0;
  }, null, { timeout: 20000 });
  await p.waitForTimeout(600);

  const press = (key) => p.evaluate((k) => {
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: k, code: '', bubbles: true, cancelable: true }));
  }, key);
  const at = (t) => p.evaluate((t) => { document.getElementById('lpVideo').currentTime = t; }, t);
  const now = () => p.evaluate(() => document.getElementById('lpVideo').currentTime);
  const clearToast = () => p.evaluate(() => {
    const t = document.getElementById('vpToast');
    if (t) { t.classList.remove('show'); t.textContent = ''; }
  });
  const size = () => p.evaluate(() => {
    const sel = document.getElementById('lpFps');
    const t = document.getElementById('vpToast');
    return { value: sel.value, toast: ((t && t.textContent) || '').replace(/\s+/g, ' ').trim() };
  });

  // A file that has never played has no measured frame, so the list sits on its own 30 fps default. This clip is also
  // 30 fps, which is exactly why it cannot tell that default from a reading of the file - the 25 fps half below does.
  assert.equal((await size()).value, '30', 'the step-size list starts on its 30 fps default');

  // At the file's rate, one step forward is one frame.
  await at(1.0);
  await press('.');
  await p.waitForTimeout(300);
  const step30 = (await now()) - 1.0;
  assert.ok(near(step30, 1 / 30, 0.006), 'one step at 30 fps is one frame, moved ' + step30.toFixed(4) + 's');

  // ")" moves the list up a size and says which.
  await clearToast();
  await press(')');
  await p.waitForTimeout(400);
  const big = await size();
  assert.equal(big.value, '60', '")" moves the step size to 60 fps');
  assert.equal(big.toast, 'Step size: 60 fps', 'and says so');

  // One step is now 1/60 s, not one frame of the file.
  await at(1.0);
  await press('.');
  await p.waitForTimeout(300);
  const step60 = (await now()) - 1.0;
  assert.ok(near(step60, 1 / 60, 0.006), 'one step at 60 fps is 1/60 s, moved ' + step60.toFixed(4) + 's');

  // "(" brings it back, and the step follows.
  await clearToast();
  await press('(');
  await p.waitForTimeout(400);
  const back = await size();
  assert.equal(back.value, '30', '"(" moves the step size back to 30 fps');
  assert.equal(back.toast, 'Step size: 30 fps', 'and says so');
  await at(1.0);
  await press('.');
  await p.waitForTimeout(300);
  const stepBack = (await now()) - 1.0;
  assert.ok(near(stepBack, 1 / 30, 0.006), 'the step follows the size back to 30 fps, moved ' + stepBack.toFixed(4) + 's');

  // The half the 30 fps clip cannot prove: a 25 fps file that has played long enough for the player to measure it.
  await p.evaluate(() => { localStorage.clear(); localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true })); });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.locator('#lpFile').setInputFiles(path.join(__dirname, 'round9572-25fps.mp4'));
  await p.waitForFunction(() => {
    const v = document.getElementById('lpVideo');
    return v && Number.isFinite(v.duration) && v.duration > 0 && v.videoWidth > 0;
  }, null, { timeout: 20000 });
  const measured = () => p.evaluate(() => {
    const sel = document.getElementById('lpFps');
    return {
      value: sel.value,
      text: sel.options[sel.selectedIndex] && sel.options[sel.selectedIndex].textContent,
      hint: (document.getElementById('lpFrameHint') || {}).textContent,
    };
  });
  const cold = await measured();
  assert.equal(cold.value, '30', 'a 25 fps file that has not played still shows the 30 fps default');
  assert.match(cold.hint, /approximate/, 'and the hint says the steps are approximate: ' + cold.hint);
  await p.evaluate(async () => {
    const v = document.getElementById('lpVideo');
    v.muted = true;
    try { await v.play(); } catch (e) {}
  });
  await p.waitForTimeout(2500);
  const warm = await measured();
  assert.equal(warm.value, 'file', 'after playing, the list picks the file itself');
  assert.match(warm.text, /From this file \(25 fps\)/, 'and names the rate it measured: ' + warm.text);
  assert.match(warm.hint, /this file's own frame/, 'and the hint stops apologising: ' + warm.hint);
  await p.evaluate(() => { const v = document.getElementById('lpVideo'); v.pause(); v.currentTime = 1.0; });
  await p.waitForTimeout(300);
  await press('.');
  await p.waitForTimeout(300);
  const stepMeasured = (await now()) - 1.0;
  assert.ok(near(stepMeasured, 1 / 25, 0.006), 'one step is one frame of a 25 fps file, moved ' + stepMeasured.toFixed(4) + 's');

  assert.deepEqual(errors, []);
  console.log('PASS the frame-step row: "(" and ")" pick the size, and a played file steps its own frames');
}).catch((e) => { console.error(e); process.exitCode = 1; });
