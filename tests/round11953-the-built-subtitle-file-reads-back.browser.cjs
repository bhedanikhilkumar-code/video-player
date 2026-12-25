// Round 11952 loop (w2): the file the app builds must be a file the app can read.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const test = require('./round538-harness.cjs');

const INFO = { duration: 62, formats: [], site: 'TedTalk', thumbnail: null, title: 'A talk',
  subtitles: { ar: [{ ext: 'vtt', url: 'https://hls.example/subs/ar.m3u8' }] } };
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
  for (const [seg, body] of Object.entries(SEG)) await p.route('https://hls.example/subs/' + seg, (r) => r.fulfill({ status: 200, contentType: 'text/vtt', body }));
  await boot();

  await p.locator('#dlUrl').fill('https://www.ted.com/talks/a_talk');
  await p.locator('#dlInfoBtn').click();
  await p.waitForTimeout(1500);
  const dl = p.waitForEvent('download', { timeout: 30000 });
  await p.evaluate(() => document.querySelector('#dlSubs a').click());
  const built = path.join('/tmp', 'built-' + Date.now() + '.vtt');
  await (await dl).saveAs(built);
  const text = fs.readFileSync(built, 'utf8');
  assert.match(text, /00:00:30\.000 --> 00:00:32\.000/, 'the built file carries the shifted cue: ' + JSON.stringify(text));

  // open a local clip, then load the built file through the app's own subtitle picker
  const clip = '/tmp/loop-clip.mp4';
  if (!fs.existsSync(clip)) execFileSync('sh', ['scripts/make-clip.sh', clip], { cwd: path.join(__dirname, '..') });
  const sameStem = path.join('/tmp', 'loop-clip.vtt');
  fs.writeFileSync(sameStem, text);
  await p.locator('#lpFile').setInputFiles(clip);
  await p.waitForTimeout(1500);
  await p.locator('#lpSubFile').setInputFiles(sameStem);
  await p.waitForTimeout(2500);

  const cues = await p.evaluate(() => {
    const v = document.getElementById('lpVideo');
    const t = v && v.textTracks && v.textTracks[0];
    if (!t || !t.cues) return null;
    return Array.from(t.cues).map((c) => [c.startTime, c.endTime, String(c.text).trim()]);
  });
  console.log('LOOP cues=' + JSON.stringify(cues));
  assert.ok(cues && cues.length >= 2, 'the app reads the file it built: ' + JSON.stringify(cues));
  assert.equal(cues[0][0], 0, 'the first cue starts at 0');
  assert.equal(cues[1][0], 30, 'the shifted cue starts at 30 s');
  assert.match(cues[1][2], /second/, 'and carries its own text');
  console.log('PASS the app reads back the subtitle file it built');
});
