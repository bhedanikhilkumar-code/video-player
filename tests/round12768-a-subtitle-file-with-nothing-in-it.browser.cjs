// A subtitle file with nothing in it was announced as saved.
//
// Measured with a stubbed playlist whose three pieces all answer 200 with an HTML challenge page: the app saved a 9-byte
// .vtt whose whole content was "WEBVTT" and said "Saved, but 3 of 3 pieces could not be fetched - the file has gaps."
// Nothing was built, so nothing should be saved, and the sentence must not open with the one word that is not true.
//
// The sentence is drawn in English here, and its Hindi and Gujarati rows are asserted from the tree: ci-static's
// trcoverage rule refuses a literal T() key with no translation row, so the rows have to land in the same round as the
// key, and a round that lands them should say what they are rather than trust that they are there.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const test = require('./round538-harness.cjs');

const INFO = { duration: 62, formats: [], site: 'TedTalk', thumbnail: null, title: 'A talk', subtitles: { ar: [{ ext: 'vtt', url: 'https://hls.example/subs/ar.m3u8' }] } };
const PLAYLIST = '#EXTM3U\n#EXTINF:30.0000,\nseg0.vtt\n#EXTINF:30.0000,\nseg1.vtt\n#EXTINF:30.0000,\nseg2.vtt\n#EXT-X-ENDLIST\n';
const PAGE = '<!DOCTYPE html><html><body>Just a moment...</body></html>';
const EN = 'None of the 3 pieces could be fetched - nothing was saved.';

test(async ({ p, boot }) => {
  const API = 'https://vp-downloader.onrender.com';
  await p.route(API + '/health', (r) => r.fulfill({ status: 200, body: 'ok' }));
  await p.route(API + '/tasks', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'info-1' }) }));
  await p.route(API + '/tasks/info-1', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'info-1', status: 'done', progress: 100, result: INFO }) }));
  await p.route('https://hls.example/subs/ar.m3u8', (r) => r.fulfill({ status: 200, contentType: 'application/vnd.apple.mpegurl', body: PLAYLIST }));
  for (const n of ['0', '1', '2']) {
    await p.route('https://hls.example/subs/seg' + n + '.vtt', (r) => r.fulfill({ status: 200, contentType: 'text/html', body: PAGE }));
  }
  await boot();
  await p.locator('#dlUrl').fill('https://www.ted.com/talks/a_talk');
  await p.locator('#dlInfoBtn').click();
  await p.waitForTimeout(1500);

  // The toast is measured painted, not merely present: its container fades in and out, so a single read can land on
  // opacity 0 with the sentence already in the DOM. A requestAnimationFrame loop drives the frames and records every one.
  await p.evaluate(() => {
    window.__allmissPaint = [];
    const t0 = Date.now();
    const tick = () => {
      const span = document.querySelector('span.vp-toast-text3391');
      const box = span && span.parentElement;
      if (box) {
        const r = box.getBoundingClientRect();
        window.__allmissPaint.push({ ms: Date.now() - t0, op: parseFloat(getComputedStyle(box).opacity || '0'), text: (span.textContent || '').replace(/\s+/g, ' ').trim(), x: Math.round(r.x), w: Math.round(r.width), over: box.scrollWidth - box.clientWidth, vw: window.innerWidth });
      }
      if (Date.now() - t0 < 5000) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });

  let saved = null;
  try {
    const dl = p.waitForEvent('download', { timeout: 6000 });
    await p.evaluate(() => document.querySelector('#dlSubs a').click());
    const download = await dl;
    saved = fs.readFileSync(await download.path(), 'utf8');
  } catch (e) {
    saved = null;
  }
  await p.waitForTimeout(800);

  const said = await p.evaluate(() => Array.from(document.querySelectorAll('[role="status"], .toast'))
    .map((n) => (n.textContent || '').replace(/\s+/g, ' ').trim())
    .filter((t) => /fetched|saved/i.test(t)));
  if (process.env.VP_ALLMISS_REPORT) console.log('ALLMISS saved=' + JSON.stringify(saved === null ? null : saved.slice(0, 120)) + ' said=' + JSON.stringify(said));

  assert.equal(saved, null, 'nothing is saved when no piece could be built: ' + JSON.stringify(saved === null ? null : saved.slice(0, 120)));
  assert.match(said.join(' | '), /none of the 3 pieces could be fetched/i, 'and the sentence says why, without claiming a save: ' + JSON.stringify(said));
  assert.equal(/^\s*Saved/i.test(said.join(' ')), false, 'no sentence opens with "Saved" for a file that was not saved: ' + JSON.stringify(said));

  let paint = null;
  for (let i = 0; i < 60; i++) {
    paint = await p.evaluate((w) => (window.__allmissPaint || []).find((e) => e.op > 0.5 && e.text.includes(w)) || null, EN);
    if (paint) break;
    await p.waitForTimeout(80);
  }
  assert.notEqual(paint, null, 'the sentence is painted, not just present: ' + JSON.stringify(await p.evaluate(() => (window.__allmissPaint || []).slice(-3))));
  assert.ok(paint.over <= 2, 'and it is not clipped sideways: ' + JSON.stringify(paint));
  assert.ok(paint.x >= 0 && paint.x + paint.w <= paint.vw + 1, 'and the box is inside the window: ' + JSON.stringify(paint));

  // The two rows, exactly as the dictionary carries them, read from the app-1 bundle this tree ships.
  const path = require('node:path');
  const root = path.join(__dirname, '..');
  // Round 13001 (w2): the bundle the page loads, through the reader the app's own tests use.
  const namedScripts = require('./page-source.cjs').namedScripts();
  const named = namedScripts.filter((n) => /^app-1\.[0-9a-f]{10}\.js$/.test(n))[0];
  assert.ok(named, 'the page names an app-1 bundle: ' + JSON.stringify(namedScripts));
  const dict = fs.readFileSync(path.join(root, named), 'utf8');
  const KEY = '"None of the {n} pieces could be fetched - nothing was saved."';
  const at = dict.indexOf(KEY);
  assert.notEqual(at, -1, 'the sentence has a row in the dictionary of ' + named);
  const row = dict.slice(at, dict.indexOf(']', at) + 1);
  assert.ok(row.includes('{n} में से कोई भी हिस्सा नहीं मिल सका - कुछ सेव नहीं हुआ.'), 'the Hindi row, placeholder and all: ' + JSON.stringify(row));
  assert.ok(row.includes('{n}માંથી કોઈ પણ ભાગ મળી શક્યો નહીં - કંઈ સેવ થયું નથી.'), 'the Gujarati row, placeholder and all: ' + JSON.stringify(row));

  console.log('PASS a subtitle file with nothing in it is not announced as saved');
});
