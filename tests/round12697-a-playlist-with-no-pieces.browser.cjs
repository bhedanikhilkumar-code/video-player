// A playlist with no pieces saved an empty subtitle file, and said nothing.
//
// Measured with a stubbed playlist carrying a header and no segments: the click saved a file whose whole content was
// "WEBVTT" and three newlines, named for the language, and the page said nothing. A person opens a blank subtitle file
// with no way to know whether it is broken or the server simply had no subtitles.
const assert = require('node:assert/strict');
const test = require('./round538-harness.cjs');

const INFO = { duration: 0, formats: [], site: 'TedTalk', thumbnail: null, title: 'A talk', subtitles: { ar: [{ ext: 'vtt', url: 'https://hls.example/subs/ar.m3u8' }] } };
const EMPTY_PLAYLIST = '#EXTM3U\n#EXT-X-VERSION:4\n#EXT-X-ENDLIST\n';

test(async ({ p, boot }) => {
  const API = 'https://vp-downloader.onrender.com';
  await p.route(API + '/health', (r) => r.fulfill({ status: 200, body: 'ok' }));
  await p.route(API + '/tasks', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'info-1' }) }));
  await p.route(API + '/tasks/info-1', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'info-1', status: 'done', progress: 100, result: INFO }) }));
  await p.route('https://hls.example/subs/ar.m3u8', (r) => r.fulfill({ status: 200, contentType: 'application/vnd.apple.mpegurl', body: EMPTY_PLAYLIST }));
  await boot();

  await p.locator('#dlUrl').fill('https://www.ted.com/talks/a_talk');
  await p.locator('#dlInfoBtn').click();
  await p.waitForTimeout(1500);

  let downloaded = false;
  p.once('download', () => { downloaded = true; });
  await p.evaluate(() => document.querySelector('#dlSubs a').click());
  await p.waitForTimeout(2500);

  const said = await p.evaluate(() => {
    const nodes = Array.from(document.querySelectorAll('[role="status"], .toast'));
    return nodes.map((n) => (n.textContent || '').replace(/\s+/g, ' ').trim()).filter((t) => /no pieces|nothing was saved/i.test(t));
  });
  if (process.env.VP_EMPTY_REPORT) console.log('EMPTY downloaded=' + downloaded + ' said=' + JSON.stringify(said));

  assert.equal(downloaded, false, 'an empty build does not save a blank subtitle file');
  assert.match(said.join(' | '), /no pieces - nothing was saved/i, 'and the page says why: ' + JSON.stringify(said));

  console.log('PASS a playlist with no pieces saves nothing and says so');
});
