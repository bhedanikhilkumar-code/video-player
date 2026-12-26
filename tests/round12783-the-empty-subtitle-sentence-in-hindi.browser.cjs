// The sentence a subtitle file with nothing in it says, in Hindi, on a Hindi page.
//
// The behaviour and the two translation rows landed in round 12768. What did not land with them is a standing check on
// the Hindi rendering: it was measured once, by hand, and a round is not a guard. This is that guard and nothing else - no
// app code changes, one boot on a Hindi page, the sentence measured painted and measured against the box it is drawn in,
// because a Devanagari string that clips looks fine in English.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const test = require('./round538-harness.cjs');

const INFO = { duration: 62, formats: [], site: 'TedTalk', thumbnail: null, title: 'A talk', subtitles: { ar: [{ ext: 'vtt', url: 'https://hls.example/subs/ar.m3u8' }] } };
const PLAYLIST = '#EXTM3U\n#EXTINF:30.0000,\nseg0.vtt\n#EXTINF:30.0000,\nseg1.vtt\n#EXTINF:30.0000,\nseg2.vtt\n#EXT-X-ENDLIST\n';
const PAGE = '<!DOCTYPE html><html><body>Just a moment...</body></html>';
const HI = '3 में से कोई भी हिस्सा नहीं मिल सका - कुछ सेव नहीं हुआ.';

test(async ({ p, boot }) => {
  const API = 'https://vp-downloader.onrender.com';
  await p.route(API + '/health', (r) => r.fulfill({ status: 200, body: 'ok' }));
  await p.route(API + '/tasks', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'info-1' }) }));
  await p.route(API + '/tasks/info-1', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'info-1', status: 'done', progress: 100, result: INFO }) }));
  await p.route('https://hls.example/subs/ar.m3u8', (r) => r.fulfill({ status: 200, contentType: 'application/vnd.apple.mpegurl', body: PLAYLIST }));
  for (const n of ['0', '1', '2']) {
    await p.route('https://hls.example/subs/seg' + n + '.vtt', (r) => r.fulfill({ status: 200, contentType: 'text/html', body: PAGE }));
  }
  await p.evaluate(() => localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'hi', langPick360: true, lowFxHinted: true })));
  await boot();
  await p.locator('#dlUrl').fill('https://www.ted.com/talks/a_talk');
  await p.locator('#dlInfoBtn').click();
  await p.waitForTimeout(1500);

  await p.evaluate(() => {
    window.__subhiPaint = [];
    const t0 = Date.now();
    const tick = () => {
      const span = document.querySelector('span.vp-toast-text3391');
      const box = span && span.parentElement;
      if (box) {
        const r = box.getBoundingClientRect();
        window.__subhiPaint.push({ ms: Date.now() - t0, op: parseFloat(getComputedStyle(box).opacity || '0'), text: (span.textContent || '').replace(/\s+/g, ' ').trim(), x: Math.round(r.x), w: Math.round(r.width), over: box.scrollWidth - box.clientWidth, vw: window.innerWidth });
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

  assert.equal(saved, null, 'nothing is saved when no piece could be built, on a Hindi page too: ' + JSON.stringify(saved === null ? null : saved.slice(0, 120)));

  let paint = null;
  for (let i = 0; i < 60; i++) {
    paint = await p.evaluate((w) => (window.__subhiPaint || []).find((e) => e.op > 0.5 && e.text.includes(w)) || null, HI);
    if (paint) break;
    await p.waitForTimeout(80);
  }
  const seen = await p.evaluate(() => (window.__subhiPaint || []).map((e) => e.text).filter((t, i, a) => a.indexOf(t) === i).slice(0, 4));
  if (process.env.VP_SUBHI_REPORT) console.log('SUBHI paint=' + JSON.stringify(paint) + ' seen=' + JSON.stringify(seen));
  assert.notEqual(paint, null, 'the Hindi sentence is painted on a Hindi page, not just present in the DOM: ' + JSON.stringify(seen));
  assert.ok(paint.over <= 2, 'and it is not clipped sideways: ' + JSON.stringify(paint));
  assert.ok(paint.x >= 0 && paint.x + paint.w <= paint.vw + 1, 'and the box is inside the window: ' + JSON.stringify(paint));

  console.log('PASS the empty-subtitle sentence is drawn in Hindi on a Hindi page');
});
