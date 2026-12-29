// Round 9795 (w2): the bad_url sentence told a person with a perfectly good link to enter a full https link.
//
// Measured against the real free server, 2026-12-16. Two different things come back as `bad_url`:
//   "not a link at all"                 -> 400 bad_url "Only http/https links are supported."
//   "https://192.168.1.1/clip.mp4"      -> 400 bad_url "Invalid or disallowed web destination."
//   "https://no-such-host.invalid/v/1"  -> 400 bad_url "Invalid or disallowed web destination."
// The second and third are full, well-formed https links that the server refuses as a destination, and the app answered
// both with "That link doesn't look right. Enter the full https:// link." - an instruction the person had already
// followed. This is round 9790's shape one code over: one code, two causes, and the app asserting the cause it cannot know.
//
// The sentence now has to cover both: the https:// form (for text that is not a link) and the destination requirement
// (for a link that is refused). This test stubs the response the measurement observed for the refused destination and
// reads #dlError; the stub is deliberate, because the real server is a free box that sleeps.
const test = require('./round538-harness.cjs');

test(async ({ p }) => {
  const API = 'https://vp-downloader.onrender.com';
  await p.route(API + '/health', (r) => r.fulfill({ status: 200, body: 'ok' }));
  await p.route(API + '/tasks', (r) => r.fulfill({
    status: 400, contentType: 'application/json',
    body: JSON.stringify({ error: { code: 'bad_url', message: 'Invalid or disallowed web destination.' } }),
  }));

  await p.locator('#dlUrl').fill('https://192.168.1.1/clip.mp4');
  await p.locator('#dlInfoBtn').click();
  await p.waitForFunction(() => {
    const e = document.getElementById('dlError');
    return !!e && !e.hidden && e.textContent.trim().length > 0;
  }, null, { timeout: 30000 });
  const en = (await p.locator('#dlError').textContent()).trim();
  if (process.env.VP_DL_REPORT) console.log('BAD_URL_EN ' + JSON.stringify(en));

  // the malformed-link half: the https:// form still has to be named.
  if (!/https:\/\//.test(en)) {
    throw new Error('the bad_url sentence no longer says what a link should look like: ' + JSON.stringify(en));
  }
  // the refused-destination half: a well-formed link was refused, so the sentence has to name what the destination has
  // to be, not only the form it already had.
  if (!/public/i.test(en)) {
    throw new Error('the bad_url sentence tells a person with a full https link only to enter a full https link: ' + JSON.stringify(en));
  }

  // and it must say the same thing in Hindi.
  await p.evaluate(() => {
    const raw = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}');
    raw.lang = 'hi'; raw.langPick360 = true;
    localStorage.setItem('vp-prefs.v1', JSON.stringify(raw));
  });
  await p.reload({ waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.locator('#dlUrl').fill('https://192.168.1.1/clip.mp4');
  await p.locator('#dlInfoBtn').click();
  await p.waitForFunction(() => {
    const e = document.getElementById('dlError');
    return !!e && !e.hidden && e.textContent.trim().length > 0;
  }, null, { timeout: 30000 });
  const hi = (await p.locator('#dlError').textContent()).trim();
  if (process.env.VP_DL_REPORT) console.log('BAD_URL_HI ' + JSON.stringify(hi));
  if (/[A-Za-z]{4,}/.test(hi.replace(/https/g, ''))) {
    throw new Error('the bad_url sentence is still English in Hindi: ' + JSON.stringify(hi));
  }

  console.log('PASS the bad_url sentence covers a refused destination as well as a malformed link, in both languages');
});
