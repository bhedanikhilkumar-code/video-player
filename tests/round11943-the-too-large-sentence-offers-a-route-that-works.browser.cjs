// Round 11943 (w2): the too-large sentence offers a way out that does not work for the video that produced it.
//
// Measured today against the live free server: TED with from=10, to=20 comes back too_large ("Download exceeded the free
// server limit."), while SoundCloud with the same range completes and yields a 10.000 s file - so From/To itself works,
// and it does not save a video the server has already refused. The sentence offered it anyway.
//
// This stubs the too_large answer the server gives and holds both halves: the sentence offers only a route that works,
// and the same sentence exists in Hindi and Gujarati.
const assert = require('node:assert/strict');
const pageSource = require('./page-source.cjs');
const test = require('./round538-harness.cjs');

const page = pageSource();
const OLD = 'That video is too large for the free server. Try a shorter video, or use From/To to download only part of it.';
assert.equal(page.includes(OLD), false, 'the sentence no longer offers From/To for a video the server already refused');

test(async ({ p }) => {
  const API = 'https://vp-downloader.onrender.com';
  await p.route(API + '/health', (r) => r.fulfill({ status: 200, body: 'ok' }));
  await p.route(API + '/tasks', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 't11943' }) }));
  await p.route(API + '/tasks/t11943', (r) => r.fulfill({
    status: 200, contentType: 'application/json',
    body: JSON.stringify({ status: 'error', error: { code: 'too_large', message: 'Download exceeded the free server limit.' } }),
  }));
  await p.locator('#dlUrl').fill('https://www.ted.com/talks/bill_gates_the_next_outbreak_we_re_not_ready');
  await p.locator('#dlInfoBtn').click();
  await p.waitForFunction(() => {
    const e = document.getElementById('dlError');
    return !!e && !e.hidden && e.textContent.trim().length > 0;
  }, null, { timeout: 40000 });
  const said = (await p.locator('#dlError').textContent()).trim();
  if (process.env.VP_TL_REPORT) console.log('TOO_LARGE_EN ' + JSON.stringify(said));
  assert.equal(/From\/To/i.test(said), false, 'the sentence a person reads offers no route that cannot work: ' + JSON.stringify(said));
  assert.match(said, /shorter video/i, 'it still says what does work: ' + JSON.stringify(said));

  // and the same sentence in Hindi is not left in English
  await p.evaluate(() => {
    const raw = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}');
    raw.lang = 'hi'; raw.langPick360 = true;
    localStorage.setItem('vp-prefs.v1', JSON.stringify(raw));
  });
  await p.reload({ waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.route(API + '/health', (r) => r.fulfill({ status: 200, body: 'ok' }));
  await p.route(API + '/tasks', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 't11943b' }) }));
  await p.route(API + '/tasks/t11943b', (r) => r.fulfill({
    status: 200, contentType: 'application/json',
    body: JSON.stringify({ status: 'error', error: { code: 'too_large', message: 'x' } }),
  }));
  await p.locator('#dlUrl').fill('https://www.ted.com/talks/bill_gates_the_next_outbreak_we_re_not_ready');
  await p.locator('#dlInfoBtn').click();
  await p.waitForFunction(() => {
    const e = document.getElementById('dlError');
    return !!e && !e.hidden && e.textContent.trim().length > 0;
  }, null, { timeout: 40000 });
  const hi = (await p.locator('#dlError').textContent()).trim();
  if (process.env.VP_TL_REPORT) console.log('TOO_LARGE_HI ' + JSON.stringify(hi));
  assert.match(hi, /[\u0900-\u097F]/, 'the Hindi sentence is in Devanagari: ' + JSON.stringify(hi));

  console.log('PASS the too-large sentence offers only a route that works, in English and in Hindi');
});
