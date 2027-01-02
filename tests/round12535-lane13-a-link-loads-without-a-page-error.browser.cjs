// Run with: node tests/round12535-lane13-a-link-loads-without-a-page-error.browser.cjs
//
// Round 12535 (lane 13): pressing "Load video" with a link in the box puts a player on the page, and the page throws nothing.
//
// Measured on the tip before this round: the press did nothing at all - no frame, no message, no toast - and the page had
// thrown "favRowById12486 is not defined" on the way. That name is called once, where the history list is painted, and it is
// defined nowhere: round 12510 built the same map as favRowById12510 and this call site kept the older name. The paint throws,
// and everything after it in that handler - the player included - never runs. A person sees a button that accepts a press and
// then nothing.
//
// This is the app's own path, not the fixture: the fake answers the embed route the page asks for, and the same probe with the
// one name corrected loads a https://www.youtube-nocookie.com/embed/... frame.
const assert = require('node:assert/strict');
process.chdir(require('node:path').join(__dirname, '..'));

const fake = require('./fake-player-iframe.cjs');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  const thrown = [];
  p.on('pageerror', (e) => thrown.push(String(e.message).split('\n')[0].slice(0, 160)));
  await p.setViewportSize({ width: 390, height: 844 });
  await boot();
  await p.waitForTimeout(1200);
  await fake.install(p);
  await p.locator('#linkInput').fill('https://www.youtube.com/watch?v=dQw4w9WgXcQ');
  await p.locator('#loadBtn').click();
  await p.waitForTimeout(5000);

  const state = await p.evaluate(() => ({
    frames: [...document.querySelectorAll('iframe')].map((f) => f.src || ''),
    libErr: (document.getElementById('libError') || {}).textContent
  }));
  assert.deepEqual(thrown, [], 'the page throws nothing while it loads a link: ' + JSON.stringify(thrown));
  assert.equal(state.frames.length, 1, 'the press puts one player on the page (it left none): ' + JSON.stringify(state.frames));
  assert.ok(/youtube/.test(state.frames[0]), 'and it is the player for that link: ' + state.frames[0]);

  console.log('PASS pressing Load video loads the link and the page throws nothing.');
}).catch((e) => { console.error(e); process.exitCode = 1; });
