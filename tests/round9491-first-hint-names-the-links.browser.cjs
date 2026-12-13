// Round 9491 (w2): the hint under the link box named the link types in jargon, and in Hindi it opened in English.
//
// Walking the app in Hindi as a first-time user, the first line under the box a person has to use read
// "Watch, share, Shorts और live लिंक सब चलते हैं." - three English words ahead of the Hindi, and "Watch" and
// "share" are YouTube's internal names for two kinds of link, not words a person uses. Someone holding a link
// cannot tell from that line whether their link is one of the supported ones.
//
// The line now says what it means, in all three languages: any YouTube link works, and it lists what a person
// actually has in hand - a video, a Shorts clip, a live stream, or a link copied with Share.
const assert = require('node:assert/strict');

const DEV = /[\u0900-\u097F]/;
const GUJ = /[\u0A80-\u0AFF]/;
// Words that are product names or buttons in the app, so they may stay in Latin letters on a translated page.
const KEEP = /Shorts|live|YouTube|Share/g;

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  for (const lang of ['en', 'hi', 'gu']) {
    await p.evaluate((l) => { const s = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}'); s.lang = l; s.langPick360 = true; localStorage.setItem('vp-prefs.v1', JSON.stringify(s)); }, lang);
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
    await p.waitForTimeout(400);
    const said = (await p.evaluate(() => { const e = document.getElementById('linkHint'); return e ? e.textContent.replace(/\s+/g, ' ').trim() : ''; })) || '';
    assert.ok(said, lang + ': the link box has a hint under it');
    // The jargon word first: this is the disagreement the round is about.
    assert.ok(!/Watch/.test(said), lang + ': the hint does not call a link a "Watch" link (' + said + ')');
    assert.ok(!/\bshare,/.test(said), lang + ': the hint does not list "share" as a kind of link (' + said + ')');
    // And it still says what does work, in words a person has in hand.
    assert.ok(/Shorts/.test(said), lang + ': the hint still names Shorts (' + said + ')');
    assert.ok(/live/.test(said), lang + ': the hint still names a live stream (' + said + ')');
    assert.ok(/Share/.test(said), lang + ': the hint names the Share button (' + said + ')');
    if (lang === 'en') {
      assert.ok(/Any YouTube link works/.test(said), 'en: the hint leads with the answer (' + said + ')');
    } else {
      assert.ok((lang === 'hi' ? DEV : GUJ).test(said), lang + ': the hint is in this language (' + said + ')');
      const left = said.replace(KEEP, '').match(/[A-Za-z]{3,}/g) || [];
      assert.deepEqual(left, [], lang + ': no other English word is left in the hint (' + said + ')');
    }
  }
  assert.deepEqual(errors, []);
  console.log('PASS the first hint under the link box names the links in words a person has, in all three languages');
}).catch((e) => { console.error(e); process.exitCode = 1; });
