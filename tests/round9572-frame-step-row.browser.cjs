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

  // The list starts on the file's own rate.
  assert.equal((await size()).value, '30', 'the step-size list starts on the file\'s 30 fps');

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

  assert.deepEqual(errors, []);
  console.log('PASS the frame-step row: "(" and ")" pick the size and the step follows it');
}).catch((e) => { console.error(e); process.exitCode = 1; });
