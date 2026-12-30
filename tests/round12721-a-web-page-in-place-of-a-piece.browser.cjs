// A segment that answered with a web page was pasted into the subtitle file.
//
// Measured with a stubbed playlist whose second piece answers 200 with an HTML challenge page: the saved .vtt held the
// first cue and then "<!DOCTYPE html><html><body>Just a moment...</body></html>" as if it were dialogue. The builder asks
// each piece for its text and trusts whatever comes back; a server answering 200 with a page is not a piece.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const test = require('./round538-harness.cjs');

const INFO = { duration: 62, formats: [], site: 'TedTalk', thumbnail: null, title: 'A talk', subtitles: { ar: [{ ext: 'vtt', url: 'https://hls.example/subs/ar.m3u8' }] } };
const PLAYLIST = '#EXTM3U\n#EXTINF:30.0000,\nseg0.vtt\n#EXTINF:30.0000,\nseg1.vtt\n#EXTINF:30.0000,\nseg2.vtt\n#EXT-X-ENDLIST\n';

test(async ({ p, boot }) => {
  const API = 'https://vp-downloader.onrender.com';
  await p.route(API + '/health', (r) => r.fulfill({ status: 200, body: 'ok' }));
  await p.route(API + '/tasks', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'info-1' }) }));
  await p.route(API + '/tasks/info-1', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'info-1', status: 'done', progress: 100, result: INFO }) }));
  await p.route('https://hls.example/subs/ar.m3u8', (r) => r.fulfill({ status: 200, contentType: 'application/vnd.apple.mpegurl', body: PLAYLIST }));
  await p.route('https://hls.example/subs/seg0.vtt', (r) => r.fulfill({ status: 200, contentType: 'text/vtt', body: 'WEBVTT\n\n00:00:00.000 --> 00:00:02.000\none\n' }));
  await p.route('https://hls.example/subs/seg1.vtt', (r) => r.fulfill({ status: 200, contentType: 'text/html', body: '<!DOCTYPE html><html><body>Just a moment...</body></html>' }));
  await p.route('https://hls.example/subs/seg2.vtt', (r) => r.fulfill({ status: 200, contentType: 'text/vtt', body: '\uFEFFWEBVTT\n\n00:00:00.000 --> 00:00:02.000\nthree\n' }));
  await boot();

  await p.locator('#dlUrl').fill('https://www.ted.com/talks/a_talk');
  await p.locator('#dlInfoBtn').click();
  await p.waitForTimeout(1500);
  const dl = p.waitForEvent('download', { timeout: 20000 });
  await p.evaluate(() => document.querySelector('#dlSubs a').click());
  const download = await dl;
  const text = fs.readFileSync(await download.path(), 'utf8');
  await p.waitForTimeout(500);

  const said = await p.evaluate(() => Array.from(document.querySelectorAll('[role="status"], .toast')).map((n) => (n.textContent || '').replace(/\s+/g, ' ').trim()).filter((t) => /could not be fetched/i.test(t)));
  if (process.env.VP_HTML_REPORT) console.log('HTML text=' + JSON.stringify(text.slice(0, 200)) + ' said=' + JSON.stringify(said));

  assert.equal(/DOCTYPE|Just a moment|<html/i.test(text), false, 'no web page leaks into the subtitle file: ' + JSON.stringify(text.slice(0, 200)));
  assert.match(text, /one/, 'the piece that was a real subtitle file is kept');
  assert.match(text, /three/, 'and so is the one after the page, byte-order mark and all');
  assert.match(said.join(' | '), /1 of 3 pieces could not be fetched/i, 'the page is counted as a missing piece: ' + JSON.stringify(said));

  console.log('PASS a web page in place of a piece is counted as missing, not pasted in');
});
