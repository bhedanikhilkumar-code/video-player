// The subtitle builder saved a file with a silent hole in it.
//
// Measured with a stubbed playlist of three 30-second segments where the middle one answers 404: the click saved a .vtt
// with "one" at 00:00 and "three" at 01:00, a thirty-second gap where the middle window should be, and the app said
// nothing. A person cannot tell a complete subtitle file from one missing half a minute in the middle.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const test = require('./round538-harness.cjs');

const INFO = { duration: 92, formats: [], site: 'TedTalk', thumbnail: null, title: 'A talk', subtitles: { ar: [{ ext: 'vtt', url: 'https://hls.example/subs/ar.m3u8' }] } };
const PLAYLIST = '#EXTM3U\n#EXTINF:30.0000,\nseg0.vtt\n#EXTINF:30.0000,\nseg1.vtt\n#EXTINF:30.0000,\nseg2.vtt\n#EXT-X-ENDLIST\n';

test(async ({ p, boot }) => {
  const API = 'https://vp-downloader.onrender.com';
  await p.route(API + '/health', (r) => r.fulfill({ status: 200, body: 'ok' }));
  await p.route(API + '/tasks', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'info-1' }) }));
  await p.route(API + '/tasks/info-1', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'info-1', status: 'done', progress: 100, result: INFO }) }));
  await p.route('https://hls.example/subs/ar.m3u8', (r) => r.fulfill({ status: 200, contentType: 'application/vnd.apple.mpegurl', body: PLAYLIST }));
  await p.route('https://hls.example/subs/seg0.vtt', (r) => r.fulfill({ status: 200, contentType: 'text/vtt', body: 'WEBVTT\n\n00:00:00.000 --> 00:00:02.000\none\n' }));
  await p.route('https://hls.example/subs/seg1.vtt', (r) => r.fulfill({ status: 404, body: 'gone' }));
  await p.route('https://hls.example/subs/seg2.vtt', (r) => r.fulfill({ status: 200, contentType: 'text/vtt', body: 'WEBVTT\n\n00:00:00.000 --> 00:00:02.000\nthree\n' }));
  await boot();

  await p.locator('#dlUrl').fill('https://www.ted.com/talks/a_talk');
  await p.locator('#dlInfoBtn').click();
  await p.waitForTimeout(1500);
  const dl = p.waitForEvent('download', { timeout: 20000 });
  await p.evaluate(() => document.querySelector('#dlSubs a').click());
  const download = await dl;
  const text = fs.readFileSync(await download.path(), 'utf8');
  await p.waitForTimeout(600);

  const said = await p.evaluate(() => {
    const nodes = Array.from(document.querySelectorAll('[role="status"], .toast, .note'));
    return nodes.map((n) => (n.textContent || '').replace(/\s+/g, ' ').trim()).filter((t) => /piece|could not be fetched/i.test(t));
  });
  if (process.env.VP_GAP_REPORT) console.log('GAP text=' + JSON.stringify(text.slice(0, 160)) + ' said=' + JSON.stringify(said));

  assert.match(text, /one/, 'the pieces that did arrive are in the file: ' + JSON.stringify(text));
  assert.match(text, /three/, 'including the one after the gap');
  const line = said.join(' | ');
  assert.match(line, /1 of 3 pieces could not be fetched/i, 'the app says the file has a hole in it: ' + JSON.stringify(said));
  assert.match(line, /gap/i, 'and names what that means: ' + JSON.stringify(said));

  console.log('PASS a missing piece is named after saving, not dropped in silence');
});
