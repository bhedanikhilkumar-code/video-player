// Round 8207: "Search subtitles" could not see an own subtitle file.
//
// With only an own subtitle file loaded there is no <track>, so the search row had no cues and told
// the person "Load a subtitle file first, then search." - about a file that was loaded - and typing a
// word that is plainly on screen found nothing. The row reads the own row's cues now, through the
// same parser it uses for the video's own captions.
// Mutation check: drop the own-cues fallback and this pin goes red at the match count.
const assert = require('node:assert/strict');
const path = require('node:path');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());
  await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2);
  await p.waitForTimeout(400);
  const st = () => p.evaluate(() => ({
    list: (document.getElementById('lpSubSearchList') || {}).textContent,
    msg: (document.getElementById('lpSubSearchMsg') || {}).textContent,
  }));
  const type = async (word) => {
    await p.evaluate((w) => { const q = document.getElementById('lpSubSearchQ'); q.value = w; q.dispatchEvent(new Event('input', { bubbles: true })); }, word);
    await p.waitForTimeout(600);
  };

  await type('आँकड़े');
  const none = await st();
  assert.match(none.msg, /Load a subtitle file first/, 'with nothing loaded the row still says so: ' + JSON.stringify(none.msg));

  await p.locator('#subFile314').setInputFiles(path.join(__dirname, 'round6010-hindi.vtt'));
  await p.waitForTimeout(900);
  await type('आँकड़े');
  const own = await st();
  assert.match(own.list, /आँकड़े बढ़ रहे हैं/, 'the own file\'s line is found: ' + JSON.stringify(own.list));
  assert.match(own.msg, /1 match/, 'and counted: ' + JSON.stringify(own.msg));
  assert.ok(!/Load a subtitle file first/.test(own.msg), 'and it no longer claims no file is loaded: ' + JSON.stringify(own.msg));

  await type('nothingmatchesthis');
  const miss = await st();
  assert.match(miss.msg, /No matches|0 matches| matches/, 'a real miss still reports itself: ' + JSON.stringify(miss.msg));

  assert.deepEqual(errors, []);
  console.log('PASS the subtitle search finds lines in an own subtitle file');
}).catch((e) => { console.error(e); process.exitCode = 1; });
