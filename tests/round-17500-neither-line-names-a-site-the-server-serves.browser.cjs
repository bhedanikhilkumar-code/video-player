/* Round 17500 (About line and site_blocked): the card does not name a site the free server serves.
   Measured against the live server 2026-01-01 08:48-08:50 IST: a public Facebook video resolved 3/3 (title "How to
   Share With Just Friends", 74.304 s) and a real download finished at 5,388,007 bytes, while two Vimeo links failed
   with extract_failed. The About line named Facebook among the sites that block the free server, and so did the card's
   own sentence for the server's site_blocked code - both in English, Hindi and Gujarati. */
const assert = require('node:assert/strict');
const SERVER = {
  site_blocked: { code: 'site_blocked', message: 'The site blocked the free server.' },
  extract_failed: { code: 'extract_failed', message: 'The media request failed. Try another supported link.' },
  youtube_blocked: { code: 'youtube_blocked', message: "YouTube links can't be downloaded. Play them in the player." },
  bad_url: { code: 'bad_url', message: 'Only http/https links are supported.' }
};
const KEEP = {
  extract_failed: /Could not get a video from this link/i,
  youtube_blocked: /YouTube links can't be downloaded here/i,
  bad_url: /That link cannot be used/i
};
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  let mode = 'site_blocked';
  await require('./fixtures/dl-route.cjs').install(p, async (route) => {
    const u = new URL(route.request().url()).pathname;
    if (u === '/tasks') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ error: SERVER[mode] }) });
    return route.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
  });
  const setLang = async (lang) => {
    await p.evaluate((l) => {
      const pr = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}');
      pr.lang = l; pr.langPick360 = true;
      localStorage.setItem('vp-prefs.v1', JSON.stringify(pr));
    }, lang);
    await boot();
    await p.waitForFunction((l) => document.documentElement.lang === l, lang, { timeout: 30000 });
  };
  const openDl = async () => {
    if (await p.locator('#dl').evaluate(el => el.classList.contains('sec-collapsed'))) await p.locator('#dl .sec-toggle').click();
  };
  const about = () => p.evaluate(() => (document.getElementById('dlAboutHint') || {}).textContent || '');
  const say = async (code) => {
    mode = code;
    await openDl();
    await p.locator('#dlUrl').fill('https://example.com/');
    await p.locator('#dlInfoBtn').click();
    for (let i = 0; i < 40; i++) {
      const t = await p.evaluate(() => (document.getElementById('dlError') || {}).textContent || '');
      if (t.trim()) return t.trim();
      await p.waitForTimeout(250);
    }
    return '';
  };

  await setLang('en');
  const enAbout = await about();
  assert.ok(!/Facebook/i.test(enAbout), 'the About line does not name Facebook: ' + JSON.stringify(enAbout));
  assert.match(enAbout, /free server/i, 'and still says what the free server can refuse');
  const enBlocked = await say('site_blocked');
  assert.ok(!/Facebook/i.test(enBlocked), 'the site_blocked sentence does not name Facebook: ' + JSON.stringify(enBlocked));
  assert.match(enBlocked, /blocked the free server/i, 'and still says the site blocked it: ' + JSON.stringify(enBlocked));
  assert.match(enBlocked, /another site/i, 'and still says to try another site: ' + JSON.stringify(enBlocked));
  for (const code of Object.keys(KEEP)) {
    const got = await say(code);
    assert.match(got, KEEP[code], 'the ' + code + ' sentence is unchanged: ' + JSON.stringify(got));
  }

  await setLang('hi');
  const hiAbout = await about();
  assert.ok(!/Facebook/i.test(hiAbout), 'the Hindi About line does not name Facebook: ' + JSON.stringify(hiAbout));
  assert.match(hiAbout, /Vimeo/, 'and still names the site that blocks: ' + JSON.stringify(hiAbout));
  const hiBlocked = await say('site_blocked');
  assert.ok(!/Facebook/i.test(hiBlocked), 'the Hindi site_blocked sentence does not name Facebook: ' + JSON.stringify(hiBlocked));
  assert.match(hiBlocked, /[\u0900-\u097F]/, 'and is still Hindi: ' + JSON.stringify(hiBlocked));

  await setLang('gu');
  const guAbout = await about();
  assert.ok(!/Facebook/i.test(guAbout), 'the Gujarati About line does not name Facebook: ' + JSON.stringify(guAbout));
  assert.match(guAbout, /Vimeo/, 'and still names the site that blocks: ' + JSON.stringify(guAbout));
  const guBlocked = await say('site_blocked');
  assert.ok(!/Facebook/i.test(guBlocked), 'the Gujarati site_blocked sentence does not name Facebook: ' + JSON.stringify(guBlocked));
  assert.match(guBlocked, /[\u0A80-\u0AFF]/, 'and is still Gujarati: ' + JSON.stringify(guBlocked));

  assert.deepEqual(errors, [], 'no page errors');
  console.log('PASS neither the About line nor the site_blocked sentence names a site the free server serves, in English, Hindi and Gujarati, and the other codes are unchanged');
});

