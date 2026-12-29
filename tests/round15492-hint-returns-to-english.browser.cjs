// GUARD-BUDGET: 120 s
// Round 15492: switching the app back to English left the lyrics hint in Hindi. The
// 15309 repair paints the Hindi sentence over the English one and then drops the
// element's data-base, so the English words are gone from the page: a later switch to
// English has nothing to paint back, and the hint stays Hindi in an English UI.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.route('**youtube-nocookie.com/embed/**', (r) => r.fulfill({
    status: 200,
    contentType: 'text/html',
    body: `<script>var T=3,D=100;function post(e,i){parent.postMessage(JSON.stringify({event:e,info:i||{}}),'*');}var n=0,iv=setInterval(function(){post('onReady');post('infoDelivery',{currentTime:T,duration:D,playerState:1});if(++n>=200)clearInterval(iv);},300);</script>`,
  }));
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'hi', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
  });
  await boot();
  await p.waitForTimeout(1400);

  const hint = () => p.evaluate(() => (((document.getElementById('lyricsHint') || {}).textContent) || '').replace(/\s+/g, ' ').trim());
  const lang = () => p.evaluate(() => document.documentElement.getAttribute('lang') || 'en');
  const waitFor = async (fn, what) => {
    for (let i = 0; i < 40; i++) { if (await fn()) return; await p.waitForTimeout(250); }
    assert.fail('the hint never ' + what + ' | lang=' + await lang() + ' | hint=' + JSON.stringify((await hint()).slice(0, 90)));
  };
  const switchTo = async (want) => {
    await p.evaluate((w) => {
      try {
        const prefs = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}');
        prefs.lang = w;
        localStorage.setItem('vp-prefs.v1', JSON.stringify(prefs));
      } catch (e) {}
      try { document.documentElement.setAttribute('lang', w); } catch (e) {}
      (window.__relang || []).forEach((f) => { try { f(); } catch (e) {} });
    }, want);
  };

  // 1. The Hindi pick is real: the repair paints the Hindi sentence.
  await waitFor(async () => (await hint()).startsWith('गाने के बोल एक बार पेस्ट करें'), 'came out in Hindi for the Hindi pick');
  assert.equal(await lang(), 'hi');

  // 2. Switching back to English brings the English words back (red before this round:
  //    the Hindi sentence stayed, because data-base had been dropped).
  await switchTo('en');
  await waitFor(async () => (await lang()) === 'en', 'became an English page');
  await waitFor(async () => (await hint()).startsWith("Paste a song's words once"), 'returned to English words on the English pick');

  // 3. And the round trip holds: back to Hindi repaints Hindi again.
  await switchTo('hi');
  await waitFor(async () => (await lang()) === 'hi', 'became a Hindi page again');
  await waitFor(async () => (await hint()).startsWith('गाने के बोल एक बार पेस्ट करें'), 'came back out in Hindi after the round trip');

  assert.deepEqual(errors, []);
  console.log('PASS: the lyrics hint follows the language both ways, in Hindi and back in English');
}).catch((e) => { console.error('FAIL: ' + String((e && e.message) || e)); process.exitCode = 1; });
