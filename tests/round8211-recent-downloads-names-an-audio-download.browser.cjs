// Round 8211: the downloader writes three kinds - "video", "mp3" and "audio" (the "Audio file (no
// conversion)" button) - and the download queue card already names all three. The recent-downloads
// card, Copy list, Save as text file, the backup export and the restore flattened "audio" to "video",
// so a song downloaded as an audio file was drawn, copied and backed up as a video.
// This test touches all five readers: the card's labels for one row of each kind, the copied list and
// the written file (the audio row is marked, the video row is not), the backup export (kind audio is
// carried, not turned into video) and the restore (an audio row comes back as audio).
const assert = require('node:assert/strict'), fs = require('node:fs');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  const rows = [
    { url: 'https://example.test/song-audio.m4a', title: 'Song audio only', kind: 'audio', t: 20 },
    { url: 'https://example.test/clip.mp4', title: 'A video clip', kind: 'video', t: 19 },
    { url: 'https://example.test/song.mp3', title: 'Song as mp3', kind: 'mp3', t: 18 }
  ];
  await p.evaluate((r) => localStorage.setItem('vp-dl-hist', JSON.stringify(r)), rows);
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325);
  await p.waitForTimeout(400);

  // 1. the card names each kind, the way the queue card already does
  const labels = await p.evaluate(() => Array.from(document.querySelectorAll('#dlHist li button')).map(b => b.textContent));
  assert.equal(labels.length, 3, 'all three downloads are drawn: ' + JSON.stringify(labels));
  assert.equal(labels[0], 'Audio - Song audio only', 'an audio download is named as audio');
  assert.equal(labels[1], 'Video - A video clip', 'a video download is still named as video');
  assert.equal(labels[2], 'MP3 - Song as mp3', 'an mp3 download is still named as mp3');

  // 2. Copy list: the audio row is marked, the video row is not
  await p.evaluate(() => { window.__copied8211 = ''; window.vpCopySafe = function (t, cb) { window.__copied8211 = t; if (cb) cb(true); }; document.getElementById('dlHistCopy').click(); });
  await p.waitForTimeout(200);
  const copied = (await p.evaluate(() => window.__copied8211)).split('\n');
  assert.equal(copied.length, 3, 'the list holds three lines: ' + JSON.stringify(copied));
  assert.match(copied[0], /Song audio only \(audio\) - /, 'the audio row is marked as audio in the copied list: ' + copied[0]);
  assert.doesNotMatch(copied[1], /\((audio|MP3)\)/, 'the video row carries no kind marker: ' + copied[1]);
  assert.match(copied[2], /Song as mp3 \(MP3\) - /, 'the mp3 row is still marked MP3: ' + copied[2]);

  // 3. Save as text file: the same list, same markers
  const [txt] = await Promise.all([p.waitForEvent('download'), p.evaluate(() => document.getElementById('dlHistTxtBtn').click())]);
  const body = fs.readFileSync(await txt.path(), 'utf8').trim().split('\n');
  assert.equal(body.length, 3, 'the text file holds three lines: ' + JSON.stringify(body));
  assert.match(body[0], /Song audio only \(audio\) - /, 'the audio row is marked as audio in the text file: ' + body[0]);
  assert.doesNotMatch(body[1], /\((audio|MP3)\)/, 'the video row carries no kind marker in the text file: ' + body[1]);

  // 4. the backup export carries kind audio instead of turning it into video
  if (await p.locator('#library').evaluate(e => e.classList.contains('sec-collapsed'))) await p.locator('#library .sec-toggle').click();
  const [download] = await Promise.all([p.waitForEvent('download'), p.locator('#libExport').click()]);
  const data = JSON.parse(fs.readFileSync(await download.path(), 'utf8'));
  const kinds = (data.dlHistory || []).map(r => r.kind + ' ' + r.url);
  assert.deepEqual(kinds, ['audio https://example.test/song-audio.m4a', 'video https://example.test/clip.mp4', 'mp3 https://example.test/song.mp3'], 'the backup carries all three kinds: ' + JSON.stringify(kinds));

  // 5. the restore: an audio row comes back as audio, not as a video
  const incoming = Object.assign({}, data, { dlHistory: [{ url: 'https://example.test/restored.m4a', title: 'Restored audio', kind: 'audio', t: 40 }] });
  await p.evaluate(() => { window.vpConfirm = null; });
  const loaded = p.waitForEvent('load').catch((e) => { throw new Error('round8211-recent-downloads-names-an-audio-download: the page\'s load event never fired within its timeout - the state this guard reads below comes after that load, so a timeout here is the finding, not a slow box: ' + e.message); });
  await p.locator('#libImportFile').setInputFiles({ name: 'dl.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(incoming)) });
  await p.waitForTimeout(2500);
  await loaded; await p.waitForFunction(() => window.__vpMainOk325);
  const stored = await p.evaluate(() => JSON.parse(localStorage.getItem('vp-dl-hist') || '[]'));
  const restored = stored.filter(r => r.url === 'https://example.test/restored.m4a');
  assert.equal(restored.length, 1, 'the audio row came back: ' + JSON.stringify(stored.map(r => r.kind + ' ' + r.url)));
  assert.equal(restored[0].kind, 'audio', 'the restored row is still an audio download, not a video');
  assert.deepEqual(errors, []);
  console.log('PASS the recent downloads card, copy, text file, backup and restore name an audio download as audio');
}).catch(e => { console.error(e); process.exitCode = 1; });
