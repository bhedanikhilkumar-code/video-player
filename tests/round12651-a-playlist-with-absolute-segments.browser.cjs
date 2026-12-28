// Round 12651 (w2): a playlist whose segments are absolute urls.
//
// Round 11952 builds the .vtt by fetching each segment as `base + seg`, which works for the real TED playlist because its
// segments are relative. A playlist may list absolute urls instead, and then `base + seg` asks for a url with a url inside
// it: measured, the fetch failed, the click fell through to opening the playlist in a tab, and no subtitle file was saved.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const test = require('./round538-harness.cjs');

const INFO = { duration: 62, formats: [], site: 'TedTalk', thumbnail: null, title: 'A talk', subtitles: { ar: [{ ext: 'vtt', url: 'https://hls.example/subs/ar.m3u8' }] } };
const PLAYLIST = '#EXTM3U\n#EXTINF:30.0000,\nhttps://cdn.other.example/seg0.vtt\n#EXTINF:30.0000,\n/root/seg1.vtt\n#EXTINF:30.0000,\nseg2.vtt\n#EXT-X-ENDLIST\n';
const SEGS = {
  'https://cdn.other.example/seg0.vtt': 'WEBVTT\n\n00:00:00.000 --> 00:00:02.000\nabsolute\n',
  'https://hls.example/root/seg1.vtt': 'WEBVTT\n\n00:00:00.000 --> 00:00:02.000\nroot-relative\n',
  'https://hls.example/subs/seg2.vtt': 'WEBVTT\n\n00:00:00.000 --> 00:00:02.000\nrelative\n',
};

test(async ({ p, boot }) => {
  const API = 'https://vp-downloader.onrender.com';
  await p.route(API + '/health', (r) => r.fulfill({ status: 200, body: 'ok' }));
  await p.route(API + '/tasks', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'info-1' }) }));
  await p.route(API + '/tasks/info-1', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'info-1', status: 'done', progress: 100, result: INFO }) }));
  await p.route('https://hls.example/subs/ar.m3u8', (r) => r.fulfill({ status: 200, contentType: 'application/vnd.apple.mpegurl', body: PLAYLIST }));
  for (const [u, body] of Object.entries(SEGS)) await p.route(u, (r) => r.fulfill({ status: 200, contentType: 'text/vtt', body }));
  await boot();

  await p.locator('#dlUrl').fill('https://www.ted.com/talks/a_talk');
  await p.locator('#dlInfoBtn').click();
  await p.waitForTimeout(1500);
  const dl = p.waitForEvent('download', { timeout: 30000 });
  await p.evaluate(() => document.querySelector('#dlSubs a').click());
  const download = await dl;
  const text = fs.readFileSync(await download.path(), 'utf8');
  if (process.env.VP_ABS_REPORT) console.log('ABS ' + JSON.stringify(text.slice(0, 240)));
  assert.match(text, /00:00:00\.000 --> 00:00:02\.000\s*\nabsolute/, 'an absolute segment url is fetched: ' + JSON.stringify(text));
  assert.match(text, /00:00:30\.000 --> 00:00:32\.000\s*\nroot-relative/, 'a root-relative segment resolves against the playlist host: ' + JSON.stringify(text));
  assert.match(text, /00:01:00\.000 --> 00:01:02\.000\s*\nrelative/, 'and a relative one still resolves against the playlist path: ' + JSON.stringify(text));
  console.log('PASS absolute, root-relative and relative segments all build into one .vtt');
});
