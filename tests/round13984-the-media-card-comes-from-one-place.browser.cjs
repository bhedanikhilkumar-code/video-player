// GUARD-BUDGET: 70 s - one boot, one local file, one library row, one more local file.
// Round 13984 (lane 13): the media card is built in one place, for both sources.
//
// The card used to be assembled by two branches, each with its own idea of "is it already saying this". This guard pins what both
// sources must keep saying after they share one setter, and that neither source's line survives into the other: a local file names
// itself without its extension, calls itself "Local file" and carries an EMPTY artwork list (it has no picture - empty is the truth,
// not "missing"); a link carries its own title, its author and its two thumbnails. Switching from one to the other must not leave the
// other's artist or artwork on the card.
const assert = require('node:assert/strict');
const path = require('node:path');

const EXT = /\.(mp4|m4v|mkv|webm|mov|avi|wmv|flv|mpg|mpeg|mts|m2ts|ogv|mp3|m4a|aac|wav|flac|ogg|oga|opus|wma|aif|aiff|m3u8)\b/i;

require('./round538-harness.cjs')(async ({ p, errors }) => {
  const card = () => p.evaluate(() => {
    const m = navigator.mediaSession.metadata;
    if (!m) return null;
    return { title: m.title, artist: m.artist, album: m.album, art: (m.artwork || []).length };
  });
  const openLink = () => p.evaluate(() => {
    const el = [...document.querySelectorAll('li')].find((x) => /dQw4w9WgXcQ/.test(x.outerHTML || ''));
    const btn = el && (el.querySelector('button') || el);
    if (btn) btn.click();
  });

  await p.evaluate(() => localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id: 'dQw4w9WgXcQ', title: 'Seeded video' }] })));
  await p.reload({ waitUntil: 'load' });
  await p.waitForTimeout(2000);

  await p.setInputFiles('#lpFile', path.join(__dirname, 'round9248-black-thirty-seconds.mp4'));
  await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.videoWidth > 0; },null,  { timeout: 25000 });
  await p.waitForTimeout(800);
  const local = await card();

  await openLink();
  await p.waitForTimeout(2500);
  const link = await card();

  await p.setInputFiles('#lpFile', path.join(__dirname, 'round9218-thirty-seconds.mp4'));
  await p.waitForTimeout(1500);
  const back = await card();

  console.log('local ' + JSON.stringify(local) + '\nlink ' + JSON.stringify(link) + '\nback ' + JSON.stringify(back));
  assert.ok(local, 'a local file puts a card up');
  assert.equal(EXT.test(local.title || ''), false, 'the local title carries no extension: ' + JSON.stringify(local.title));
  assert.equal(local.artist, 'Local file', 'the local artist says what it is: ' + JSON.stringify(local.artist));
  assert.equal(local.art, 0, 'a local file has an empty artwork list, not a borrowed one: ' + JSON.stringify(local));
  assert.equal(local.album, 'HD Video Player', 'the local album keeps the app name: ' + JSON.stringify(local.album));

  assert.ok(link, 'a link puts a card up');
  assert.equal(link.title, 'Seeded video', 'the link names itself: ' + JSON.stringify(link.title));
  assert.notEqual(link.artist, 'Local file', 'the link does not keep the local file\'s artist: ' + JSON.stringify(link));
  assert.equal(link.art, 2, 'the link carries its two thumbnails: ' + JSON.stringify(link));

  assert.ok(back, 'coming back to a local file puts its card up');
  assert.equal(back.artist, 'Local file', 'and the artist is the local one again: ' + JSON.stringify(back));
  assert.equal(back.art, 0, 'and the link\'s artwork does not linger: ' + JSON.stringify(back));
  assert.equal(EXT.test(back.title || ''), false, 'and its title carries no extension: ' + JSON.stringify(back.title));
  assert.deepEqual(errors, []);
}).catch((e) => { console.error('GUARD FAILED: ' + (e && e.message)); process.exit(1); });
