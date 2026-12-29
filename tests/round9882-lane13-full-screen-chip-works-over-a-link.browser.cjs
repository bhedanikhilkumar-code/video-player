// Run with: node tests/round9882-lane13-full-screen-chip-works-over-a-link.browser.cjs
//
// Round 9882 (lane 13): with a link playing, the Full screen chip does what the F key does.
//
// The chip answered "Play a file first" whenever the local video element had nothing loaded, and a YouTube link never
// loads that element: measured with the stub player and a link open, the play chip read "Pause" (the page knew it was
// playing), the Full screen chip answered "Play a file first" and nothing entered full screen - while the F key in the
// same state put the frame on the full screen (fullscreenElement "frameBox"). So the page could do it and the chip
// denied the video instead.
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

  const chip = () => p.evaluate(() => document.getElementById('lpFullBtn').textContent);
  const full = () => p.evaluate(() => (document.fullscreenElement ? document.fullscreenElement.id : null));

  // nothing loaded: the file sentence stays true
  await p.evaluate(() => document.getElementById('lpFullBtn').click());
  await p.waitForTimeout(300);
  assert.equal(await chip(), 'Play a file first', 'with nothing open the chip still asks for a file');
  await p.waitForTimeout(2200);

  // a link is open
  await p.evaluate((a) => { document.getElementById('linkInput').value = 'https://youtu.be/' + a; document.getElementById('queueBtn').click(); }, A);
  await p.waitForFunction(() => { const b = document.getElementById('playBtn'); return document.querySelector('#frameBox iframe') && b && /Pause/.test(b.textContent); }, null, { timeout: 20000 });
  assert.equal(await full(), null, 'nothing is full screen yet');

  await p.evaluate(() => document.getElementById('lpFullBtn').click());
  await p.waitForTimeout(1200);
  assert.equal(await full(), 'frameBox', 'the link player goes full screen, the way the F key does it');
  assert.equal(await chip(), 'Exit full screen', 'and the chip offers the way back out');

  // and the chip leaves full screen again
  await p.evaluate(() => document.getElementById('lpFullBtn').click());
  await p.waitForTimeout(1200);
  assert.equal(await full(), null, 'the same chip leaves full screen');
  assert.equal(await chip(), 'Full screen', 'and offers it again');

  assert.deepEqual(errors, []);
  console.log('PASS with a link open the Full screen chip enters and leaves full screen, and with nothing open it still asks for a file.');
}).catch((e) => { console.error(e); process.exitCode = 1; });
