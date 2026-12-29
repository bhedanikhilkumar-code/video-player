// Round 14314 (w29): the QR caption described the clock instead of the link its own code carries.
//
// Measured on the base (14273) at 390x780 with the YouTube stub, loop set from the A-B controls: the QR chip draws a code
// for the share link, which carries from=<A>&to=<B>, and captioned it from the clock - "QR code for this video at 0:03."
// over a code that opens at 0:02 and loops to 0:05. The share chip beside it, for the same link, already names the loop.
//
// Two phases, read on the caption a person reads (#shareMsg) after pressing the QR chip:
//   a loop set   the caption names the link's own start and the same range the loop label names
//   loop cleared the caption is the one it always was, so the first phase is not "a loop line is always printed"
const assert = require('node:assert/strict');
const stub = require('./yt-stub9886.cjs');
require('./round538-harness.cjs')(async ({ c, boot, origin }) => {
  const c2 = await c.browser().newContext({ serviceWorkers: 'block' });
  // the catch-all goes FIRST: playwright matches routes in reverse registration order, so a catch-all registered last
  // aborts the stub's own youtube requests and the player never mounts at all
  await c2.route('**/*', (r) => (r.request().url().startsWith(origin) ? r.continue() : r.abort()));
  await c2.route('https://www.youtube.com/**', (r) => r.fulfill({ status: 200, contentType: 'text/html', body: stub.HTML }));
  await c2.route('https://www.youtube-nocookie.com/**', (r) => r.fulfill({ status: 200, contentType: 'text/html', body: stub.HTML }));
  const p2 = await c2.newPage();
  await p2.goto(origin + '/?v=dQw4w9WgXcQ', { waitUntil: 'domcontentloaded' });
  await p2.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
  await p2.waitForTimeout(3000);

  const read = () => p2.evaluate(() => ({
    caption: (document.getElementById('shareMsg') || {}).textContent || '',
    label: (document.getElementById('abLabel') || {}).textContent || '',
    clock: (document.getElementById('timeLabel') || {}).textContent || '',
  }));

  // a loop, set the way a person sets one: A at the clock, then B two seconds later
  await p2.click('#aBtn');                 // A at the clock
  await p2.waitForTimeout(2200);
  await p2.click('#bBtn');                 // B two seconds later, so the range is A..B
  await p2.waitForTimeout(300);
  const set = await read();
  console.log('loop set ' + JSON.stringify(set));
  const pair = set.label.match(/(\d+):(\d\d)/g) || [];
  assert.ok(pair.length >= 2, 'the premise: the A-B label names a range after A and B are set, got "' + set.label + '"');
  const a = pair[0], b = pair[1];
  await p2.click('#qrBtn');
  await p2.waitForTimeout(600);
  const looped = await read();
  console.log('caption  ' + JSON.stringify(looped));
  assert.ok(/QR code for this video at /.test(looped.caption), 'the premise: the QR chip printed a caption, got "' + looped.caption + '"');
  assert.ok(looped.caption.indexOf('at ' + a + '.') > -1, 'the caption names the link\'s own start (' + a + '), got "' + looped.caption + '"');
  assert.ok(looped.caption.indexOf('It loops ' + a + ' to ' + b + '.') > -1, 'the caption names the range the loop label names (' + a + ' to ' + b + '), got "' + looped.caption + '"');

  // the loop cleared: the caption is the old one, and prints no loop line
  await p2.click('#abClearBtn');
  await p2.waitForTimeout(300);
  // the QR chip toggles: one press closes the code it drew a moment ago, so the caption is read on a fresh press
  await p2.click('#qrBtn');
  await p2.waitForTimeout(400);
  await p2.click('#qrBtn');
  await p2.waitForTimeout(600);
  const plain = await read();
  console.log('cleared  ' + JSON.stringify(plain));
  assert.ok(plain.caption.indexOf('It loops') === -1, 'with no loop the caption says nothing about a loop, got "' + plain.caption + '"');
  assert.ok(/QR code for this video at \d+:\d\d\./.test(plain.caption), 'with no loop the caption is the old one, got "' + plain.caption + '"');

  await c2.close();
  console.log('PASS the QR caption names the link\'s own start and the loop its code carries, and says nothing extra without a loop');
});
