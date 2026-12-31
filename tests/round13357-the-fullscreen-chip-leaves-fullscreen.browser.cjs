// GUARD-BUDGET: 60 s - measured against a 5 s default; it stubs the platform's state and reads the chip's own call.
// Run: node tests/round13357-the-fullscreen-chip-leaves-fullscreen.browser.cjs
// Round 13357 (lane 13): the fullscreen chip could only ever ask for fullscreen. Once the app was fullscreen, pressing it
// called requestFullscreen again, which does nothing, so the one control a person reaches for to leave was dead - the escape
// hatch was Esc and nothing on the page.
//
// The press cannot be driven for real here: requestFullscreen refuses a synthetic click, and ten consecutive clicks sent
// through Chrome's own input pipeline over CDP entered fullscreen zero times out of ten. So the guard stubs the state the
// platform reports - fullscreenElement set - and stubs exitFullscreen to record the call, then presses the chip. It proves
// the branch the app takes, not the browser's gesture: the chip must leave fullscreen rather than ask for it again.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();

  const result = await p.evaluate(() => {
    const calls = { exit: 0, request: 0 };
    const el = document.getElementById('frameBox') || document.body;
    Object.defineProperty(document, 'fullscreenElement', { configurable: true, get: () => el });
    Object.defineProperty(document, 'webkitFullscreenElement', { configurable: true, get: () => el });
    document.exitFullscreen = () => { calls.exit++; return Promise.resolve(); };
    document.webkitExitFullscreen = () => { calls.exit++; return Promise.resolve(); };
    el.requestFullscreen = () => { calls.request++; return Promise.resolve(); };
    el.webkitRequestFullscreen = () => { calls.request++; return Promise.resolve(); };
    document.dispatchEvent(new Event('fullscreenchange'));
    document.getElementById('fsBtn').click();
    return calls;
  });

  assert.equal(result.exit, 1, 'the chip leaves fullscreen when pressed while the page is fullscreen, saw exit called ' + result.exit + ' time(s)');
  assert.equal(result.request, 0, 'and it does not ask for fullscreen again, saw request called ' + result.request + ' time(s)');

  console.log('PASS 13357: the fullscreen chip leaves fullscreen when pressed while the page is fullscreen');
  process.exit(0);
}).catch((e) => { console.error('FAIL 13357: ' + e.message); process.exit(1); });
