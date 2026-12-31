// Round 9399: the listening card's YOUR VIDEO line names the file that is playing.
//
// The line was written for YouTube links only, so with a file from the device playing it still read "No video selected
// yet. Load one above." - under a heading that says YOUR VIDEO, while the app had known the file's name since it was
// picked. It names the file now, goes back to the empty sentence when nothing is loaded, and still shows the title for a
// link. Uses the YouTube stub, so no request leaves the machine.
const assert = require('node:assert/strict');
const { stubYouTube } = require('./youtube-stub-9332.cjs');

require('./round538-harness.cjs')(async ({ p }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  const line = () => p.evaluate(() => (document.getElementById('backgroundVideo') || {}).textContent.replace(/\s+/g, ' ').trim());

  assert.equal(await line(), 'No video selected yet. Load one above.', 'with nothing loaded the card says so');

  await p.setInputFiles('#lpFile', __dirname + '/round9218-thirty-seconds.mp4');
  await p.waitForTimeout(1500);
  const local = await line();
  assert.match(local, /Your file: round9218-thirty-seconds\.mp4/, 'a file from the device is named, not called "nothing" (' + local + ')');

  await p.evaluate(() => { const li = document.getElementById('linkInput'); li.value = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ'; document.getElementById('loadBtn').click(); });
  await stubYouTube(p);
  await p.waitForTimeout(1800);
  const link = await line();
  assert.doesNotMatch(link, /Your file:|No video selected/, 'a link replaces the file name with its title (' + link + ')');
  assert.ok(link.length > 0, 'and the line is not empty for a link (' + link + ')');

  await p.setInputFiles('#lpFile', __dirname + '/round9381-six-second-silence.mp4');
  await p.waitForTimeout(1500);
  const back = await line();
  assert.match(back, /Your file: round9381-six-second-silence\.mp4/, 'going back to a file names the new file, not the old one (' + back + ')');

  console.log('Round 9399: nothing -> "' + 'No video selected yet' + '"; file -> "' + local + '"; link -> "' + link + '"; back -> "' + back + '"');
  process.exit(0);
});
