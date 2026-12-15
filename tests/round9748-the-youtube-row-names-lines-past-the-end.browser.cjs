// Round 9748 (w2): the YouTube subtitle row kept cues that start after the video ends and said nothing about them,
// while the local file row has named them since round 9225. The row read the length from the local file player only,
// so for a link it was always 0 and the count was always 0.
//
// Both directions with one file: on a 60 s video the 10:00 cue is past the end and must be named; on a 700 s video the
// same cue is inside and must not be. Without the second half, a row that named every file's lines as past the end
// would pass the first one.
const assert = require('node:assert/strict');
const fake = require('./fake-player-iframe.cjs');
const path = require('node:path');

const fixture = path.join(__dirname, 'round9748-past-the-end.srt');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await fake.install(p);
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
  await p.evaluate(() => {
    const i = document.getElementById('linkInput');
    i.value = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
    i.dispatchEvent(new Event('input', { bubbles: true }));
    document.getElementById('loadBtn').click();
  });
  await p.waitForTimeout(2500);

  const frame = fake.playerFrame(p);
  const setDuration = async (d) => {
    await frame.evaluate((dd) => window.parent.postMessage(JSON.stringify({ event: 'infoDelivery', info: { currentTime: 5, duration: dd, playerState: 1 } }), '*'), d);
    await p.waitForTimeout(900);
  };
  const loadFile = async () => {
    await p.locator('#subFile314').setInputFiles(fixture);
    await p.waitForTimeout(1200);
    return p.evaluate(() => (document.getElementById('subMsg314') || {}).textContent.replace(/\s+/g, ' ').trim());
  };

  await setDuration(60);
  const short = await loadFile();
  assert.match(short, /2 lines/, 'both cues are counted on a 60 s video: ' + short);
  assert.match(short, /1 line starts after the video ends/, 'the cue at 10:00 is named as past the end on a 60 s video: ' + short);

  await setDuration(700);
  const long = await loadFile();
  assert.match(long, /2 lines/, 'both cues are counted on a 700 s video: ' + long);
  assert.doesNotMatch(long, /after the video ends/, 'on a 700 s video the same cue is inside and nothing is claimed: ' + long);

  assert.deepEqual(errors, []);
}).catch((e) => { console.error(e); process.exitCode = 1; });
