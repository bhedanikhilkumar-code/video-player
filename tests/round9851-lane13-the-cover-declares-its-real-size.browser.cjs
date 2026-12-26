// Run with: node tests/round9851-lane13-the-cover-declares-its-real-size.browser.cjs
//
// Round 9851 (lane 13): the cover declares the size it really has.
//
// The lock-screen card carries the cover stored inside an MP3. Every cover was declared to the OS as "512x512"
// whatever it was, because that string was written once and never measured - a 300x300 JPEG told the OS a size it
// does not have, and an OS that picks artwork by size is picking on a false number. Measured before this round on a
// 300x300 JPEG and a 200x200 PNG: both arrived as "512x512".
//
// Two shapes, because a fix keyed on one image type would pass on the other by luck: a JPEG cover (the common case)
// and a PNG cover, each with a size that is not 512.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const cp = require('node:child_process');

// An MP3 whose only cover is `size` big, in `ext`, with a title so the card is written at all.
function covered(size, ext, title) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-cover9851-'));
  try {
    const img = path.join(dir, 'cover.' + ext);
    const mp3 = path.join(dir, 'covered.mp3');
    cp.execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-f', 'lavfi', '-i', 'color=c=green:s=' + size,
      '-frames:v', '1', '-y', img]);
    cp.execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-f', 'lavfi', '-i', 'sine=frequency=440:duration=5',
      '-i', img, '-map', '0:a', '-map', '1:v', '-c:v', 'copy', '-id3v2_version', '3',
      '-metadata', 'title=' + title, '-metadata', 'artist=Cover Artist', '-y', mp3]);
    return { name: title.replace(/\s+/g, '-').toLowerCase() + '.mp3', mimeType: 'audio/mpeg', buffer: fs.readFileSync(mp3) };
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  const card = () => p.evaluate(() => {
    const m = navigator.mediaSession.metadata;
    if (!m) return null;
    return { title: m.title, art: m.artwork.map(a => ({ sizes: a.sizes || '', type: a.type })) };
  });
  const load = async (file) => {
    await p.locator('#lpFile').setInputFiles(file);
    await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2, null, { timeout: 60000 });
    await p.evaluate(() => lpVideo.play().catch(() => {}));
    await p.waitForTimeout(1600);
  };

  for (const [size, ext, title] of [['300x300', 'jpg', 'Jpeg Cover'], ['200x200', 'png', 'Png Cover']]) {
    await load(covered(size, ext, title));
    const c = await card();
    assert.ok(c && c.art.length === 1, 'the cover reached the card for ' + title + ' (card: ' + JSON.stringify(c) + ')');
    assert.equal(c.art[0].type, 'image/' + (ext === 'jpg' ? 'jpeg' : 'png'), 'and it is the picture from the file');
    assert.equal(c.art[0].sizes, size,
      'the ' + ext.toUpperCase() + ' cover declares the size it really has (' + size + '), not a size it was never measured at (card: ' + JSON.stringify(c.art[0]) + ')');
  }

  assert.deepEqual(errors, []);
  console.log('PASS the cover declares its real size: a 300x300 JPEG and a 200x200 PNG each reach the lock-screen card ' +
    'as the picture they are, declared at 300x300 and 200x200.');
}).catch((e) => { console.error(e); process.exitCode = 1; });
