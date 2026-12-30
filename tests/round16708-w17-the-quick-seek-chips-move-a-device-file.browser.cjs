// Round 16708 (lane w17): the quick-seek chips move a device file too.
// The two chips under the seek bar ("- 10s" / "10s +", the double-tap skip size) pressed the link player and nothing else, so
// with a video from your own device open they were chips that did nothing: measured on the base with /tmp/clip.webm loaded and
// paused at 15 s, pressing back left currentTime at 15 and pressing forward left it at 15, with nothing said. They are on screen
// the whole time a device file plays. Round 15100 pointed the dock's Play chip at the local element for exactly this reason; the
// same rule was never applied to these two.
//
// The pin carries the fix's own promise and what it must not break: with a device file open, back moves the file back one skip
// size and forward brings it back, the file still reports itself as the local source, and the chips keep their labels.
// GUARD-BUDGET: 120 s - measured 65 s on this box (57 s on the red run): one boot pair from the harness, the shared local fixture written and
// loaded, two chip presses with a 700 ms wait each.
const assert = require('node:assert/strict');
require('./local-fixture.cjs')();
require('./round538-harness.cjs')(async ({ p, origin }) => {
  const clip = () => p.evaluate(() => {
    const v = document.getElementById('lpVideo');
    return v ? { t: Math.round(v.currentTime * 10) / 10, dur: v.duration, paused: v.paused } : null;
  });
  const seek = (t) => p.evaluate(async (tt) => {
    const v = document.getElementById('lpVideo');
    v.currentTime = tt;
    await new Promise((r) => setTimeout(r, 500));
    return Math.round(v.currentTime * 10) / 10;
  }, t);
  const press = async (id) => {
    await p.evaluate(() => { window.__w17said = []; });
    await p.click('#' + id);
    await p.waitForTimeout(700);
    return p.evaluate(() => window.__w17said.slice());
  };

  await p.goto(origin + '/', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(1200);
  await p.setInputFiles('#lpFile', '/tmp/clip.webm');
  await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.readyState >= 1 && v.duration > 5; }, null, { timeout: 30000 });
  await p.waitForTimeout(800);

  // premise: a device file is the source, and both chips are on screen
  assert.equal(await p.evaluate(() => window.__vpSourceLocal12980 === true), true, 'premise: the open file is the device source');
  assert.equal(await p.evaluate(() => { const b = document.getElementById('quickSeekBack'); return !!(b && b.offsetParent); }), true,
    'premise: the back chip is on screen with a device file open');
  assert.equal(await p.evaluate(() => { const b = document.getElementById('quickSeekForward'); return !!(b && b.offsetParent); }), true,
    'premise: the forward chip is on screen with a device file open');
  assert.equal(await p.evaluate(() => {
    window.__w17said = [];
    const seen = new Map();
    new MutationObserver((ms) => {
      for (const m of ms) {
        const t = m.target.nodeType === 1 ? m.target : m.target.parentElement;
        if (!t) continue;
        let e = t;
        while (e && e !== document.body && !(e.getAttribute && (e.getAttribute('aria-live') !== null || e.getAttribute('role') === 'status' || e.getAttribute('role') === 'alert'))) e = e.parentElement;
        if (!e || e === document.body || e.getAttribute('aria-live') === 'off') continue;
        const txt = (e.textContent || '').trim();
        if (!txt || seen.get(e) === txt) continue;
        if (/taking too long to load|Check your internet/i.test(txt)) continue;
        seen.set(e, txt);
        window.__w17said.push(txt.slice(0, 60));
      }
    }).observe(document.body, { subtree: true, childList: true, characterData: true });
    return true;
  }), true, 'the page was watched for what it says');

  const dur = (await clip()).dur;
  assert.equal(dur > 20, true, 'premise: the fixture is long enough for a 10 s step, it is ' + dur + ' s');

  // the promise: back moves the device file back, forward brings it forward
  const at = await seek(15);
  assert.equal(Math.abs(at - 15) < 1, true, 'premise: the file sits at 15 s, it is at ' + at);
  const saidBack = await press('quickSeekBack');
  const afterBack = (await clip()).t;
  assert.equal(afterBack < 8, true, 'the back chip moved the device file back, it is at ' + afterBack + ' s (said ' + JSON.stringify(saidBack) + ')');
  const saidFwd = await press('quickSeekForward');
  const afterFwd = (await clip()).t;
  assert.equal(afterFwd > afterBack + 5, true, 'the forward chip moved the device file forward, it is at ' + afterFwd + ' s (said ' + JSON.stringify(saidFwd) + ')');

  // and the chips keep their words
  assert.equal(await p.evaluate(() => (document.getElementById('quickSeekBackText') || {}).textContent || ''), '10s', 'the back chip still reads its step');
  assert.equal(await p.evaluate(() => (document.getElementById('quickSeekForwardText') || {}).textContent || ''), '10s', 'the forward chip still reads its step');
});
