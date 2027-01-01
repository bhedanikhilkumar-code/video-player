// Round 11952 (w2): a subtitle link that is not a subtitle file.
//
// Measured against the real server: a TED talk's info result carries subtitles whose urls are HLS playlists served as
// application/vnd.apple.mpegurl, each listing ar.vtt?segment=N&duration=30 - 30-second WebVTT windows that all start at
// 00:00. The card labelled that "(vtt)" and opened the playlist in a new tab, so a person got a playlist, not subtitles.
// The playlist and the segments both allow this origin, so the page builds the file: segments fetched, cues shifted by
// the segment's start time, saved as one .vtt.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const test = require('./round538-harness.cjs');

const INFO = {
  duration: 62, formats: [], site: 'TedTalk', thumbnail: null, title: 'A talk',
  subtitles: { ar: [{ ext: 'vtt', url: 'https://hls.example/subs/ar.m3u8' }] },
};
const PLAYLIST = '#EXTM3U\n#EXT-X-VERSION:4\n#EXTINF:30.0000,\nar.vtt?segment=0&duration=30\n#EXTINF:30.0000,\nar.vtt?segment=1&duration=30\n#EXT-X-ENDLIST\n';
const SEG = {
  'ar.vtt?segment=0&duration=30': 'WEBVTT\n\n00:00:00.000 --> 00:00:02.000\nfirst\n',
  'ar.vtt?segment=1&duration=30': 'WEBVTT\n\n00:00:00.000 --> 00:00:02.000\nsecond\n',
};

test(async ({ p, boot }) => {
  const API = 'https://vp-downloader.onrender.com';
  await p.route(API + '/health', (r) => r.fulfill({ status: 200, body: 'ok' }));
  await p.route(API + '/tasks', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'info-1' }) }));
  await p.route(API + '/tasks/info-1', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'info-1', status: 'done', progress: 100, result: INFO }) }));
  await p.route('https://hls.example/subs/ar.m3u8', (r) => r.fulfill({ status: 200, contentType: 'application/vnd.apple.mpegurl', body: PLAYLIST }));
  for (const [seg, body] of Object.entries(SEG)) {
    await p.route('https://hls.example/subs/' + seg, (r) => r.fulfill({ status: 200, contentType: 'text/vtt', body }));
  }
  await boot();

  await p.locator('#dlUrl').fill('https://www.ted.com/talks/a_talk');
  const got = p.waitForResponse((r) => r.url().includes('/tasks/info-1') && r.status() === 200, { timeout: 30000 });
  await p.locator('#dlInfoBtn').click();
  await got.catch(() => {});
  await p.waitForTimeout(1500);

  const links = await p.evaluate(() => Array.from(document.querySelectorAll('#dlSubs a')).map((a) => ({ text: a.textContent.trim(), href: a.getAttribute('href') })));
  if (process.env.VP_S_REPORT) console.log('SUBS links=' + JSON.stringify(links));
  assert.equal(links.length, 1, 'the card offers one subtitle link: ' + JSON.stringify(links));
  assert.match(links[0].text, /stream/, 'a playlist is labelled a stream, not a vtt file: ' + JSON.stringify(links[0].text));
  assert.equal(/\(vtt\)/.test(links[0].text), false, 'and it no longer claims to be a vtt: ' + JSON.stringify(links[0].text));

  const dl = p.waitForEvent('download', { timeout: 30000 });
  await p.evaluate(() => { const a = document.querySelector('#dlSubs a'); a.click(); });
  const download = await dl;
  const file = await download.path();
  const text = fs.readFileSync(file, 'utf8');
  if (process.env.VP_S_REPORT) console.log('SUBS file=' + JSON.stringify(text.slice(0, 220)) + ' name=' + download.suggestedFilename());
  assert.match(download.suggestedFilename(), /ar\.vtt$/, 'it saves as the language .vtt: ' + download.suggestedFilename());
  assert.match(text, /^WEBVTT/, 'the file is a subtitle file: ' + JSON.stringify(text.slice(0, 40)));
  assert.match(text, /00:00:00\.000 --> 00:00:02\.000\s*\nfirst/, 'the first window keeps its own time: ' + JSON.stringify(text));
  assert.match(text, /00:00:30\.000 --> 00:00:32\.000\s*\nsecond/, 'the second window is shifted by its 30 s start: ' + JSON.stringify(text));
  assert.equal(/EXTM3U/.test(text), false, 'and no playlist leaks into the file');

  console.log('PASS a playlist subtitle is labelled a stream and saved as one shifted .vtt');
});
