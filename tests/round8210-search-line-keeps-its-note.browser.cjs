// Round 8210: the line under the subtitle search box had two writers, and one of them dropped the
// news that the captions were off.
//
// The search pass wrote "1 match - Enter jumps to the next one" and, when the captions were hidden,
// added "Subtitles off" (round 6004) so a jump into a blank screen made sense. Pressing Enter then
// rewrote the line as "1 / 1 match" and dropped that note - so the very key the line invites you to
// press took the explanation away. The note also only knew the video's <track>: with an own subtitle
// file the row reads that file's cues (round 8207), and "Own subtitles: off" left the same blank
// screen with no word about why.
//
// One builder writes the line now, for both the search pass and the Enter key, and it asks the source
// the search itself reads whether those captions are on screen.
// Mutation check: drop the note from line8210 (or point captionsOff8210 at the <track> only) and the
// own-file half of this pin goes red at the "before Enter" assertion.
const assert = require('node:assert/strict');
const path = require('node:path');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());
  await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2);
  const msg = () => p.evaluate(() => (document.getElementById('lpSubSearchMsg') || {}).textContent || '');
  const type = async (w) => {
    await p.evaluate((word) => { const q = document.getElementById('lpSubSearchQ'); q.value = word; q.dispatchEvent(new Event('input', { bubbles: true })); }, w);
    await p.waitForTimeout(500);
  };
  const press = async () => { await p.evaluate(() => document.getElementById('lpSubSearchQ').focus()); await p.keyboard.press('Enter'); await p.waitForTimeout(300); };

  // --- an own subtitle file, with the own captions switched off
  await p.locator('#subFile314').setInputFiles(path.join(__dirname, 'round6010-hindi.vtt'));
  await p.waitForTimeout(900);
  await type('आँकड़े');
  const lit = await msg();
  assert.match(lit, /1 match/, 'the own file\'s single match is counted: ' + JSON.stringify(lit));
  assert.ok(!/Subtitles off/.test(lit), 'with the captions on screen the line says nothing about them being off: ' + JSON.stringify(lit));

  await p.evaluate(() => document.getElementById('subOff314').click());
  await p.waitForTimeout(400);
  const off = await msg();
  assert.match(off, /Subtitles off/, 'own captions off, and the line says so instead of leaving a blank screen unexplained: ' + JSON.stringify(off));
  assert.match(off, /1 match/, 'and still counts the match: ' + JSON.stringify(off));

  await press();
  const afterKey = await msg();
  assert.match(afterKey, /Subtitles off/, 'Enter keeps the note the line had before it: ' + JSON.stringify(afterKey));
  assert.match(afterKey, /1 \/ 1 match/, 'and still says where the jump went: ' + JSON.stringify(afterKey));

  await p.evaluate(() => document.getElementById('subOff314').click());
  await p.waitForTimeout(400);
  const backOn = await msg();
  assert.ok(!/Subtitles off/.test(backOn), 'captions back on, and the note goes away: ' + JSON.stringify(backOn));

  // --- the video's own <track>, hidden through the chip beside it. The own file stays loaded, so
  // this half also pins that the note follows the track when the track is what the search reads.
  await p.locator('#lpSubFile').setInputFiles(path.join(__dirname, 'round6010-hindi.vtt'));
  await p.waitForTimeout(1200);
  const trackLoaded = await p.evaluate(() => !!document.querySelector('#lpVideo track'));
  assert.ok(trackLoaded, 'a track is loaded for the second half');
  await p.evaluate(() => document.getElementById('lpSubOff').click());
  await p.waitForTimeout(400);
  await type('आँकड़े');
  await press();
  const trackOff = await msg();
  assert.match(trackOff, /Subtitles off/, 'the <track> path keeps the note through Enter too: ' + JSON.stringify(trackOff));

  assert.deepEqual(errors, []);
  console.log('PASS the subtitle search line keeps its "Subtitles off" note, before and after Enter, for an own file and a track');
}).catch((e) => { console.error(e); process.exitCode = 1; });
