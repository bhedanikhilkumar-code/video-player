// GUARD-BUDGET: 60 s - one boot, one lookup answered by the server's live-stream refusal, and the card read.
// Round 16015 (downloader): a live stream is called a live stream.
//
// Measured on the live free server 2026-12-29: a live HLS link answered the lookup with a 1080p format and no duration, so the
// card offered chips and "Download video" for a stream it cannot download; the download then failed with extract_failed and the
// card said the link "may be private, or the site may block the free server" - both false for a public live stream.
//
// The server now refuses a running stream with its own code (server/app.py: is_live), and this drives the card with that answer:
// the person is told it is a live stream and what to do, and no download control is offered for it.
//
// Mutation: remove the live_stream row from the card's ERR table and the card falls back to "Something went wrong. Please try
// again." - red here, and false about a link that is neither broken nor private.
const assert = require('node:assert/strict');

const SAID = 'This link is a live stream, so the free server cannot record it. Wait until it ends, or try another link.';

require(__dirname + '/round538-harness.cjs')(async ({ p, boot }) => {
  const API = 'https://vp-downloader.onrender.com';
  await p.route(API + '/**', route => {
    const req = route.request(), url = req.url(), method = req.method();
    if (url.endsWith('/tasks') && method === 'POST') {
      return route.fulfill({ status: 400, contentType: 'application/json',
        body: JSON.stringify({ error: { code: 'live_stream',
          message: 'This link is a live stream, and the free server keeps only finished videos. Wait until it ends, or try another link.' } }) });
    }
    return route.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
  });
  await boot();
  if (await p.locator('#dl').evaluate(el => el.classList.contains('sec-collapsed'))) await p.locator('#dl .sec-toggle').click();

  await p.locator('#dlUrl').fill('https://fixture.example/live.m3u8');
  await p.locator('#dlInfoBtn').click();
  await p.waitForFunction((said) => ((document.getElementById('dlError') || {}).textContent || '').indexOf(said) >= 0,
    SAID, { timeout: 15000 }).catch(() => {});

  const read = await p.evaluate(() => ({
    err: (document.getElementById('dlError') || {}).textContent || '',
    video: (document.getElementById('dlVideoBtn') || {}).disabled,
    box: (document.getElementById('dlBox') || {}).hidden,
  }));
  console.log('card ' + JSON.stringify(read));
  assert.equal(read.err.trim(), SAID, 'a live stream is named as one, not as a link that may be private: ' + JSON.stringify(read));
  assert.equal(read.box, true, 'no download box is opened for a live stream: ' + JSON.stringify(read));
  console.log('PASS the card calls a live stream a live stream');
}).catch(error => { console.error(error); process.exitCode = 1; });
