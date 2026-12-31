// Round 8204: the own-subtitle row could not read an .ass or .ssa file.
//
// The <track> row has converted .ass / .ssa through assToVtt since round 3200, and its button names
// those formats. The own-subtitle row read srt, vtt and lrc only, and its picker did not even offer
// .ass, so the same file loaded in one row and was refused with "No subtitle lines found in that
// file." in the other. It goes through the same converter now, and the picker offers the formats.
// Mutation check: drop the ASS branch from the own row's handler and this pin goes red.
const assert = require('node:assert/strict');
const fs = require('node:fs');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const ass = '/tmp/round8204.ass';
  fs.writeFileSync(ass, [
    '[Script Info]', 'Title: Round 8204', 'ScriptType: v4.00+', '',
    '[Events]',
    'Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text',
    'Dialogue: 0,0:00:00.50,0:00:02.00,Default,,0,0,0,,First ass line',
    'Dialogue: 0,0:00:02.50,0:00:04.00,Default,,0,0,0,,Second ass line',
  ].join('\n'));

  await boot();
  await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());
  await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2);
  await p.waitForTimeout(400);

  const accept = await p.evaluate(() => document.getElementById('subFile314').getAttribute('accept'));
  assert.match(accept, /\.ass/, 'the own picker offers .ass: ' + JSON.stringify(accept));
  assert.match(accept, /\.ssa/, 'and .ssa: ' + JSON.stringify(accept));

  await p.locator('#subFile314').setInputFiles(ass);
  await p.waitForTimeout(900);
  const msg = await p.evaluate(() => document.getElementById('subMsg314').textContent);
  assert.match(msg, /Subtitles loaded: round8204\.ass \(2 lines\)/, 'both Dialogue lines became cues: ' + JSON.stringify(msg));

  await p.evaluate(() => { lpVideo.currentTime = 1.0; });
  await p.waitForTimeout(400);
  const line = await p.evaluate(() => (document.getElementById('subOv314') || {}).textContent);
  assert.equal(line, 'First ass line', 'and the line is painted on the video: ' + JSON.stringify(line));

  assert.deepEqual(errors, []);
  console.log('PASS the own-subtitle row reads an .ass file and paints its line');
}).catch((e) => { console.error(e); process.exitCode = 1; });
