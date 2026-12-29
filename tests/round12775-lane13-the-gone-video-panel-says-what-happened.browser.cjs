// Run with: node tests/round12775-lane13-the-gone-video-panel-says-what-happened.test.cjs
//
// Round 12775 (lane 13): a link whose video is gone. The player answers onError 100 or 150, and the panel is what a person reads
// then - so it has to name the likely causes, offer the one control that helps (open the video on YouTube) and not offer the
// one that cannot (retry the same dead video). The other branch matters as much: a transient error must not be described as
// a dead video, and the app retries it once instead.
//
// The fake player gains an error driver for this: window.__fakeError(code) posts the same onError a real player posts, so the
// panel is measured on the app's own path rather than on a message this test invented.
const assert = require('node:assert/strict');
process.chdir(require('node:path').join(__dirname, '..'));

const fake = require('./fake-player-iframe.cjs');
const GONE = 'This video cannot be embedded here - it may be private, deleted, or its owner has turned off playback on other sites. Try another link.';

require('./round538-harness.cjs')(async ({ p, boot }) => {
  const thrown = [];
  p.on('pageerror', (e) => thrown.push(String(e.message).split('\n')[0].slice(0, 160)));
  await p.setViewportSize({ width: 390, height: 844 });
  await boot();
  await p.waitForTimeout(1200);
  await fake.install(p);

  const load = async () => {
    await p.evaluate(() => {
      const inp = document.querySelector('#url, #linkInput, input[type="url"]');
      inp.value = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
      inp.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await p.locator('#loadBtn, #load, button:has-text("Load video")').first().click();
    await p.waitForFunction(() => [...document.querySelectorAll('iframe')].some((f) => /youtube/.test(f.src)), null, { timeout: 30000 });
    await fake.waitForCommand(p, 'setVolume', 15000);
    await p.waitForTimeout(1500);
  };
  const fire = (code) => p.frames().find((f) => /youtube/.test(f.url())).evaluate((c) => window.__fakeError(c), code);
  const panel = () => p.evaluate(() => {
    const el = document.getElementById('playerError');
    const vis = (id) => { const b = document.getElementById(id); return !!(b && !b.hidden && b.getBoundingClientRect().height > 0); };
    return { shown: !!(el && !el.hidden && el.getBoundingClientRect().height > 0),
      text: el ? (el.textContent || '').replace(/\s+/g, ' ').trim() : '',
      retry: vis('playerRetryBtn'), yt: vis('playerYtBtn') };
  });

  await load();
  await fire(150);
  await p.waitForTimeout(2000);
  const gone = await panel();
  assert.equal(gone.shown, true, 'a video the player cannot show opens the panel');
  assert.equal(gone.text, GONE, 'and it says what the player said, in its own words: ' + gone.text);
  assert.equal(gone.retry, false, 'Retry is withheld, because retrying a deleted video cannot help');
  assert.equal(gone.yt, true, 'and the control that does help is offered: open it on YouTube');

  await p.reload({ waitUntil: 'load' });
  await p.waitForTimeout(1200);
  await fake.install(p);
  await load();
  await fire(5);
  await p.waitForTimeout(1200);
  const hiccup = await panel();
  const toast = await p.evaluate(() => (document.getElementById('vpToast') || {}).textContent || '');
  assert.match(toast, /trying the video again once/, 'a transient error says it is retrying, not that the video is gone: ' + toast);
  assert.ok(!/cannot be embedded/.test(hiccup.text), 'and the panel does not accuse the video of being deleted: ' + hiccup.text);

  assert.deepEqual(thrown, [], 'the page throws nothing through any of this: ' + JSON.stringify(thrown));
  console.log('PASS a gone video names its causes and offers YouTube, and a hiccup is retried instead of being called gone.');
}).catch((e) => { console.error(e); process.exitCode = 1; });
