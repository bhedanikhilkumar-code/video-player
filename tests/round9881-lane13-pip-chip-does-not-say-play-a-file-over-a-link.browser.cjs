// Run with: node tests/round9881-lane13-pip-chip-does-not-say-play-a-file-over-a-link.browser.cjs
//
// Round 9881 (lane 13): with a link playing, the PiP chip does not tell the person to play a file.
//
// The PiP chip answers "Play a file first" when the local video element has nothing loaded. That is true when nothing is
// playing, but it is false while a YouTube link is playing in the frame: measured with the stub player, the card read
// "Video A" and the session state was "playing", and the press still answered "Play a file first", then went back to
// "PiP" two seconds later. A link cannot be floated by the page (the iframe belongs to YouTube), so the honest answer is
// that PiP is for local files - not that nothing is playing.
const assert = require('node:assert/strict');
const stub = require('./yt-stub9886.cjs');

const A = 'aaaaaaaaaaa';

require('./round538-harness.cjs')(async ({ p, c, boot, errors }) => {
  const route = (r) => r.fulfill({
    status: 200, contentType: 'text/html',
    body: stub.HTML.split("'dQw4w9WgXcQ'").join(JSON.stringify(A)).split("'Stub video'").join('"Video A"')
  });
  await c.route('https://www.youtube.com/**', route);
  await c.route('https://www.youtube-nocookie.com/**', route);
  await boot();

  const chip = () => p.evaluate(() => document.getElementById('lpPip').textContent);
  const pipOpen = () => p.evaluate(() => !!document.pictureInPictureElement);

  // nothing is playing yet: the old answer is the true one and must stay
  await p.evaluate(() => document.getElementById('lpPip').click());
  await p.waitForTimeout(300);
  assert.equal(await chip(), 'Play a file first', 'with nothing playing the chip still asks for a file');
  await p.waitForTimeout(2200);

  // a link is playing
  await p.evaluate((a) => { document.getElementById('linkInput').value = 'https://youtu.be/' + a; document.getElementById('queueBtn').click(); }, A);
  // The page's own play chip is the signal that a video is playing: the session state depends on the player's own
  // reports and lags them, and this test is about what the chip answers over a playing video.
  await p.waitForFunction(() => { const b = document.getElementById('playBtn'); return document.querySelector('#frameBox iframe') && b && /Pause/.test(b.textContent); }, null, { timeout: 20000 });

  await p.evaluate(() => document.getElementById('lpPip').click());
  await p.waitForTimeout(300);
  assert.equal(await chip(), 'PiP is for local files', 'the chip says what is true: this needs a local file, not that nothing is playing');
  assert.equal(await pipOpen(), false, 'and nothing was floated');

  // and it goes back to offering itself
  await p.waitForTimeout(2200);
  assert.equal(await chip(), 'PiP', 'the chip is back to PiP');

  assert.deepEqual(errors, []);
  console.log('PASS with a link playing the PiP chip says PiP is for local files, and with nothing playing it still asks for a file.');
}).catch((e) => { console.error(e); process.exitCode = 1; });
