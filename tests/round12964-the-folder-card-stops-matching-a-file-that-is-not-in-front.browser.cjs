// Round 12964 (w11): the folder card stops matching a file that is not in front.
//
// Measured on the base: with film.mp4 open and film.srt picked, the card said "Matched subtitle film.srt" - and opening a
// YouTube link over it left that sentence standing, a match for a video that was not in the player. With a link open and no
// local file ever chosen it said "Choose a video to match subtitles." to someone who had already chosen one.
const assert = require('node:assert/strict');
const test = require('./round538-harness.cjs');
const fx = require('./vp-fixtures.cjs');

const line = (i, head) => i + '\n' + head + '\nLine number ' + i;
const SRT = [
  line(1, '00:00:00,000 --> 00:00:01,000'),
  line(2, '00:00:01,000 --> 00:00:02,000'),
].join('\n\n') + '\n';
const LINK = 'This card matches local video files. A link has no file name to match.';

test(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
  });
  await boot();
  const fake = require('./fake-player-iframe.cjs');
  await fake.install(p);
  const waitPanel = async () => {
    // Round 16111 (w11): the panel opens on its own 2.1-3.7 s after a link loads, and later than that when the box is
    // busy landing other rounds - measured here, a 30 s visibility wait lost the race while the same run passed alone.
    // Poll the attribute the app actually flips, and give a contended box a minute.
    for (let i = 0; i < 120; i++) {
      const hidden = await p.evaluate(() => { const c = document.getElementById('controls'); return c ? c.hidden : true; });
      if (!hidden) return;
      await p.waitForTimeout(500);
    }
    throw new Error('the controls panel never opened');
  };
  const read = () => p.evaluate(() => {
    const g = (id) => { const e = document.getElementById(id); return e ? (e.textContent || '').replace(/\s+/g, ' ').trim() : '(none)'; };
    return { status: g('batchStatus276'), chips: Array.from(document.querySelectorAll('#batchMatches276 button')).map((b) => b.textContent) };
  });
  const openLink = async () => {
    await p.evaluate(() => {
      document.getElementById('linkInput').value = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
      document.getElementById('loadBtn').click();
    });
    await waitPanel();
    await p.waitForTimeout(2400);
    const frame = await fake.playerFrame(p);
    await frame.evaluate(() => reply({ event: 'onReady' }));
    await p.waitForTimeout(300);
  };

  // no video at all: ask for one
  await p.setInputFiles('#batchFiles276', [{ name: 'film.srt', mimeType: 'text/plain', buffer: Buffer.from(SRT) }], { timeout: 60000 });
  await p.waitForTimeout(900);
  const none = await read();
  assert.equal(none.status, 'Choose a video to match subtitles.', 'with nothing open the card asks for a video: ' + JSON.stringify(none));

  // a link open, no local file: the card must say what it is for, not ask for a video again
  await openLink();
  await p.setInputFiles('#batchFiles276', [{ name: 'film.srt', mimeType: 'text/plain', buffer: Buffer.from(SRT) }], { timeout: 60000 });
  await p.waitForTimeout(900);
  const linkOnly = await read();
  assert.equal(linkOnly.status, LINK, 'with a link open the card says what it matches, not "Choose a video": ' + JSON.stringify(linkOnly));
  assert.deepEqual(linkOnly.chips, [], 'and it offers no file for it: ' + JSON.stringify(linkOnly));

  // a local file in front: the match is real and offered
  await p.setInputFiles('#lpFile', fx.clip('film.mp4', 6), { timeout: 60000 });
  await p.waitForTimeout(2500);
  await p.setInputFiles('#batchFiles276', [{ name: 'film.srt', mimeType: 'text/plain', buffer: Buffer.from(SRT) }], { timeout: 60000 });
  await p.waitForTimeout(900);
  const local = await read();
  assert.notEqual(local.status.indexOf('Matched subtitle film.srt'), -1, 'a local file in front is matched: ' + JSON.stringify(local));
  // Round 16083 (w11): round 12975 made an exact match load itself and left the row offering the language-suffixed
  // files for the same video, so one file in the batch has no chip - the offer is the set beside the one that loaded.
  assert.deepEqual(local.chips, [], 'the one exact match loads itself and needs no chip: ' + JSON.stringify(local));
  // the same video with a sibling file beside it: the exact one still loads itself, the sibling is offered
  await p.setInputFiles('#batchFiles276', [
    { name: 'film.srt', mimeType: 'text/plain', buffer: Buffer.from(SRT) },
    { name: 'film.hi.srt', mimeType: 'text/plain', buffer: Buffer.from(SRT) },
  ], { timeout: 60000 });
  await p.waitForTimeout(900);
  const sib = await read();
  assert.notEqual(sib.status.indexOf('Matched subtitle film.srt'), -1, 'the exact file still loads itself: ' + JSON.stringify(sib));
  assert.deepEqual(sib.chips, ['film.hi.srt'], 'and its language-suffixed sibling is offered: ' + JSON.stringify(sib));

  // a link takes over: the match must go with it
  await openLink();
  await p.setInputFiles('#batchFiles276', [{ name: 'film.srt', mimeType: 'text/plain', buffer: Buffer.from(SRT) }], { timeout: 60000 });
  await p.waitForTimeout(900);
  const taken = await read();
  assert.equal(taken.status, LINK, 'a link in front leaves no match behind: ' + JSON.stringify(taken));
  assert.deepEqual(taken.chips, [], 'and no chip for a video that is not playing: ' + JSON.stringify(taken));

  assert.deepEqual(errors, [], 'the page threw nothing');
  console.log('PASS none=' + JSON.stringify(none) + ' linkOnly=' + JSON.stringify(linkOnly) + ' local=' + JSON.stringify(local) + ' taken=' + JSON.stringify(taken));
}).catch((e) => { console.error(e); process.exitCode = 1; });
