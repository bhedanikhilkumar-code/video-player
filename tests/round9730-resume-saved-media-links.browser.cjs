// Round 9730 (w2): Resume saved media links, end to end.
//
// This is the last of the settings that could not be measured: it is about saved links rather than picked files, and
// it needs a real source with a stable URL. tests/fake-media-url.cjs serves a local fixture at a made-up https URL
// with byte ranges, so the link is the same across a reload and the element can seek.
//
// Measured: play the saved link, move the playhead to ten seconds, and the app records the position for that URL;
// reload, press the card's own "Resume at 0:10" button, and the video comes back paused at ten seconds with the card
// saying it restored the saved position. The second scenario is the control: with the setting off, nothing is
// recorded, so the first cannot pass on a page that records regardless.
const assert = require('node:assert/strict');
const path = require('node:path');
const fakeMedia = require('./fake-media-url.cjs');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const URL_ = 'https://media.example.test/clip.mp4';
  // Round 9453: this path named one machine's worktree (/tmp/vp2/...), so anywhere else the run died with ENOENT
  // and read like a broken app. The clip lives in this directory and the path is built from it.
  const FIXTURE = path.resolve(__dirname, 'round9218-thirty-seconds.mp4');
  const KEY = 'vp-media-progress347.v1';
  const SHELF = 'vp-media-shelf346.v1';

  const seed = async (resumeOn) => {
    await p.evaluate(([on, url, shelf]) => {
      const prefs = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}');
      prefs.mediaResume347 = on;
      localStorage.setItem('vp-prefs.v1', JSON.stringify(prefs));
      localStorage.setItem(shelf, JSON.stringify([{ url: url, name: 'clip' }]));
      localStorage.removeItem('vp-media-progress347.v1');
    }, [resumeOn, URL_, SHELF]);
    await p.reload();
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    // Clear the key after the reload, not before: the page being left records a position on pagehide from the
    // prefs it loaded with, so a clear before the reload is written again by the page that is going away.
    await p.evaluate((k) => localStorage.removeItem(k), KEY);
  };

  const playSaved = async () => {
    await p.evaluate((url) => { window.__lpShowUrl303(url); }, URL_);
    await p.waitForFunction(() => {
      const v = document.getElementById('lpVideo');
      return v && v.readyState >= 1 && v.duration > 0;
    }, null, { timeout: 20000 });
    await p.waitForTimeout(400);
  };

  // Routes belong to the page, not the document, so one serve covers every reload below.
  await fakeMedia.serve(p, URL_, FIXTURE);

  // 1. with the setting on, a position is recorded for the saved link
  await seed(true);
  await playSaved();
  await p.evaluate(() => { document.getElementById('lpVideo').currentTime = 10; });
  await p.waitForTimeout(900);
  const stored = await p.evaluate((k) => JSON.parse(localStorage.getItem(k) || '[]'), KEY);
  assert.equal(stored.length, 1, 'one position is recorded: ' + JSON.stringify(stored));
  assert.ok(Math.abs(stored[0].time - 10) < 0.6, 'the recorded time is where the playhead was (got ' + stored[0].time + ')');

  // 2. after a reload, the card offers that position and the video comes back there
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
  await p.evaluate(() => { const b = document.getElementById('mediaResume347'); if (b) b.open = true; });
  await p.waitForTimeout(400);
  const button = await p.evaluate(() => {
    const b = document.querySelector('#mediaResumeRows347 button');
    return b ? b.textContent.trim() : '';
  });
  assert.match(button, /Resume at 0:10/, 'the card offers the saved position (got ' + JSON.stringify(button) + ')');
  await p.evaluate(() => { const b = document.querySelector('#mediaResumeRows347 button'); if (b) b.click(); });
  await p.waitForFunction(() => {
    const v = document.getElementById('lpVideo');
    return v && v.currentTime > 8;
  }, null, { timeout: 15000 });
  const resumed = await p.evaluate(() => ({
    t: document.getElementById('lpVideo').currentTime,
    paused: document.getElementById('lpVideo').paused,
    msg: (document.getElementById('mediaResumeMsg347') || {}).textContent,
  }));
  assert.ok(Math.abs(resumed.t - 10) < 0.6, 'the video comes back at the saved position (got ' + resumed.t + ')');
  assert.match(resumed.msg, /restored/i, 'the card says it restored the position (got ' + JSON.stringify(resumed.msg) + ')');

  // 3. the control: with the setting off, nothing is recorded
  await seed(false);
  await playSaved();
  await p.evaluate(() => { document.getElementById('lpVideo').currentTime = 10; });
  await p.waitForTimeout(900);
  const none = await p.evaluate((k) => JSON.parse(localStorage.getItem(k) || '[]'), KEY);
  assert.equal(none.length, 0, 'with the setting off nothing is recorded (got ' + JSON.stringify(none) + ')');

  assert.deepEqual(errors, []);
}).catch((e) => { console.error(e); process.exitCode = 1; });
