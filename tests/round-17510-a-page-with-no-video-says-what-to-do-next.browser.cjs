/* Round 17510 (downloader): a link that is a page with no video says what to do next, in all three languages.
   Measured 2026-01-01 09:14 IST against the live server: a page with no video answers `unsupported` with "That link
   is a page with no video on it. Open the page it came from and use its download button." The card said "This site or
   link is not supported." - true, but it drops the actionable half and reads as a claim about the site, on a card whose
   own line names SoundCloud and TikTok as sites that work. The other codes keep their own sentences. */
const assert = require('node:assert/strict');
const NEW = 'That link is a page with no video on it. Open the page it came from and use its download button.';
const KEEP = {
  extract_failed: /Could not get a video from this link/i,
  youtube_blocked: /YouTube links can't be downloaded here/i,
  bad_url: /That link cannot be used/i
};
const SERVER = {
  unsupported: { code: 'unsupported', message: 'That link is a page with no video on it. Open the page it came from and use its download button.' },
  extract_failed: { code: 'extract_failed', message: 'The media request failed. Try another supported link.' },
  youtube_blocked: { code: 'youtube_blocked', message: "YouTube links can't be downloaded. Play them in the player." },
  bad_url: { code: 'bad_url', message: 'Only http/https links are supported.' }
};
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  let mode = 'unsupported';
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
  const say = async (code) => {
    mode = code;
    if (await p.locator('#dl').evaluate(el => el.classList.contains('sec-collapsed'))) await p.locator('#dl .sec-toggle').click();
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
  assert.equal(await say('unsupported'), NEW, 'a page with no video says what to do next');
  for (const code of Object.keys(KEEP)) {
    const got = await say(code);
    assert.match(got, KEEP[code], 'the ' + code + ' sentence is unchanged: ' + JSON.stringify(got));
  }

  await setLang('hi');
  const hi = await say('unsupported');
  assert.notEqual(hi, NEW, 'the sentence is translated, not English: ' + JSON.stringify(hi));
  assert.match(hi, /\u0935\u0940\u0921\u093f\u092f\u094b/, 'the Hindi sentence says video: ' + JSON.stringify(hi));
  assert.match(hi, /\u0921\u093e\u0909\u0928\u0932\u094b\u0921/, 'and says download: ' + JSON.stringify(hi));

  await setLang('gu');
  const gu = await say('unsupported');
  assert.notEqual(gu, NEW, 'the sentence is translated, not English: ' + JSON.stringify(gu));
  assert.match(gu, /\u0ab5\u0abf\u0aa1\u0abf\u0aaf\u0acb/, 'the Gujarati sentence says video: ' + JSON.stringify(gu));
  assert.match(gu, /\u0aa1\u0abe\u0a89\u0aa8\u0ab2\u0acb\u0aa1/, 'and says download: ' + JSON.stringify(gu));

  assert.deepEqual(errors, [], 'no page errors');
  console.log('PASS a page with no video says what to do next, in English, Hindi and Gujarati, and the other codes are unchanged');
});

