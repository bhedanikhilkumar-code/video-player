// The sentence says the file has a gap. This checks that the gap is in the timings.
//
// Round 12666's guard asserts that the pieces that arrived are in the file and that the app says one of three could not be
// fetched. It does not assert where the piece after the hole sits, so a broken shift would leave both pieces starting at
// zero, the sentence would still say "the file has a gap", and 12666 would stay green.
//
// Measured with the middle piece answering 200 with a web page: the file is "00:00:00.000 --> 00:00:05.000 one" and
// "00:01:01.000 --> 00:01:06.000 three" - the hole is 56 seconds wide, which is what the sentence promises.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const test = require('./round538-harness.cjs');

const INFO = { duration: 90, formats: [], site: 'TedTalk', thumbnail: null, title: 'A talk', subtitles: { ar: [{ ext: 'vtt', url: 'https://hls.example/subs/ar.m3u8' }] } };
const PLAYLIST = '#EXTM3U\n#EXTINF:30.0000,\nseg0.vtt\n#EXTINF:30.0000,\nseg1.vtt\n#EXTINF:30.0000,\nseg2.vtt\n#EXT-X-ENDLIST\n';

test(async ({ p, boot }) => {
  const API = 'https://vp-downloader.onrender.com';
  await p.route(API + '/health', (r) => r.fulfill({ status: 200, body: 'ok' }));
  await p.route(API + '/tasks', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'info-1' }) }));
  await p.route(API + '/tasks/info-1', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'info-1', status: 'done', progress: 100, result: INFO }) }));
  await p.route('https://hls.example/subs/ar.m3u8', (r) => r.fulfill({ status: 200, contentType: 'application/vnd.apple.mpegurl', body: PLAYLIST }));
  await p.route('https://hls.example/subs/seg0.vtt', (r) => r.fulfill({ status: 200, contentType: 'text/vtt', body: 'WEBVTT\n\n00:00:00.000 --> 00:00:05.000\none\n' }));
  await p.route('https://hls.example/subs/seg1.vtt', (r) => r.fulfill({ status: 200, contentType: 'text/html', body: '<!DOCTYPE html><html><body>Just a moment...</body></html>' }));
  await p.route('https://hls.example/subs/seg2.vtt', (r) => r.fulfill({ status: 200, contentType: 'text/vtt', body: 'WEBVTT\n\n00:00:01.000 --> 00:00:06.000\nthree\n' }));
  await boot();

  await p.locator('#dlUrl').fill('https://www.ted.com/talks/a_talk');
  await p.locator('#dlInfoBtn').click();
  await p.waitForTimeout(1500);
  const dl = p.waitForEvent('download', { timeout: 20000 });
  await p.evaluate(() => document.querySelector('#dlSubs a').click());
  const download = await dl;
  const text = fs.readFileSync(await download.path(), 'utf8');
  if (process.env.VP_GAPSHIFT_REPORT) console.log('GAPSHIFT ' + JSON.stringify(text));

  const cues = text.split('\n').filter((l) => /-->/.test(l)).map((l) => l.trim());
  assert.equal(cues.length, 2, 'two pieces arrived, so two cues: ' + JSON.stringify(text));
  assert.equal(cues[0], '00:00:00.000 --> 00:00:05.000', 'the first piece sits where its own playlist window puts it: ' + JSON.stringify(cues));
  assert.equal(cues[1], '00:01:01.000 --> 00:01:06.000', 'and the piece after the hole is moved by the two windows before it, not left at its own zero: ' + JSON.stringify(cues));

  const secs = (t) => { const m = t.match(/(\d\d):(\d\d):(\d\d)\.(\d\d\d)/); return Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]) + Number(m[4]) / 1000; };
  const hole = secs(cues[1].split(' --> ')[0]) - secs(cues[0].split(' --> ')[1]);
  assert.equal(hole, 56, 'the hole between the two cues is the 30-second window that was missed plus the 26 seconds of the window after it: ' + hole);

  const said = await p.evaluate(() => Array.from(document.querySelectorAll('[role="status"], .toast')).map((n) => (n.textContent || '').replace(/\s+/g, ' ').trim()).filter((t) => /could not be fetched/i.test(t)).join(' | '));
  assert.match(said, /1 of 3 pieces could not be fetched/i, 'and the sentence still says one of three could not be fetched: ' + JSON.stringify(said));

  console.log('PASS the gap the sentence names is in the timings, not only in the words');
});
