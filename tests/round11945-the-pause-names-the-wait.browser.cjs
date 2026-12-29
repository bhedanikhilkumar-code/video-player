// Round 11945 (w2): the free server asks for a pause and the card said "Something went wrong".
//
// Measured against the live server today: twelve quick lookups, and from the eleventh the server answers
//   HTTP 429 {"error":{"code":"rate_limited","message":"Please wait a minute before trying again."}}
// The app had no sentence for that code, so it fell through to "Something went wrong. Please try again." - no cause, no
// wait - and the start request's retry loop asked again three more times with 6, 12 and 18 second pauses.
//
// This stubs exactly that answer and holds both halves: the sentence names the wait, and the app asks once.
const assert = require('node:assert/strict');
const test = require('./round538-harness.cjs');

test(async ({ p }) => {
  const API = 'https://vp-downloader.onrender.com';
  let posts = 0;
  await p.route(API + '/health', (r) => r.fulfill({ status: 200, body: 'ok' }));
  await p.route(API + '/tasks', (r) => {
    posts++;
    return r.fulfill({
      status: 429,
      contentType: 'application/json',
      body: JSON.stringify({ error: { code: 'rate_limited', message: 'Please wait a minute before trying again.' } }),
    });
  });

  await p.locator('#dlUrl').fill('https://soundcloud.com/forss/flickermood');
  await p.locator('#dlInfoBtn').click();
  await p.waitForFunction(() => {
    const e = document.getElementById('dlError');
    return !!e && !e.hidden && e.textContent.trim().length > 0;
  }, null, { timeout: 60000 });
  const said = (await p.locator('#dlError').textContent()).trim();
  if (process.env.VP_RL_REPORT) console.log('RATE_LIMITED ' + JSON.stringify(said) + ' posts=' + posts);

  assert.equal(/Something went wrong/i.test(said), false, 'the sentence no longer falls through to the generic one: ' + JSON.stringify(said));
  assert.match(said, /minute/i, 'it names the wait the server asked for: ' + JSON.stringify(said));
  await p.waitForTimeout(7000);
  assert.equal(posts, 1, 'the app asks once for a pause, not again 6, 12 and 18 seconds later: ' + posts + ' POSTs');

  // and the same sentence in Hindi is not left in English
  await p.evaluate(() => {
    const raw = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}');
    raw.lang = 'hi'; raw.langPick360 = true;
    localStorage.setItem('vp-prefs.v1', JSON.stringify(raw));
  });
  await p.reload({ waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  posts = 0;
  await p.route(API + '/health', (r) => r.fulfill({ status: 200, body: 'ok' }));
  await p.route(API + '/tasks', (r) => {
    posts++;
    return r.fulfill({ status: 429, contentType: 'application/json', body: JSON.stringify({ error: { code: 'rate_limited', message: 'x' } }) });
  });
  await p.locator('#dlUrl').fill('https://soundcloud.com/forss/flickermood');
  await p.locator('#dlInfoBtn').click();
  await p.waitForFunction(() => {
    const e = document.getElementById('dlError');
    return !!e && !e.hidden && e.textContent.trim().length > 0;
  }, null, { timeout: 60000 });
  const hi = (await p.locator('#dlError').textContent()).trim();
  if (process.env.VP_RL_REPORT) console.log('RATE_LIMITED_HI ' + JSON.stringify(hi));
  assert.match(hi, /[\u0900-\u097F]/, 'the pause sentence is in Devanagari in Hindi: ' + JSON.stringify(hi));

  console.log('PASS a rate-limited answer names the pause, asks once, and says it in Hindi');
});
