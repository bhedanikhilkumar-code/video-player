// GUARD-BUDGET: 150 s
// Round 16062: the lyrics hint is one sentence plus what the sync adds ("the last line is
// timed past the end..."), and the app paints all of it in the picked language. Switching
// the page back to English took only the first sentence with it: the appended sentence
// stayed Hindi, so an English page carried a Hindi line. Measured on the base with a 100 s
// video and lines timed 0 / 30 / 300: the hint read "...follow it exactly. आखिरी लाइन इस
// वीडियो के अंत के बाद के समय पर है..." after the switch to English.
const assert = require('node:assert/strict');
const ID = 'dQw4w9WgXcQ';
const EN_TAIL = 'timed past the end';
const HI_TAIL = 'आखिरी लाइन';
const stub = (dur) => `<script>var T=10,D=${dur};function post(e,i){parent.postMessage(JSON.stringify({event:e,info:i||{}}),'*');}var n=0,iv=setInterval(function(){post('onReady');post('infoDelivery',{currentTime:T,duration:D,playerState:1});if(++n>=200)clearInterval(iv);},300);</script>`;

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.route('**youtube-nocookie.com/embed/**', (r) => r.fulfill({ status: 200, contentType: 'text/html', body: stub(100) }));
  await p.evaluate((id) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'hi', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
    localStorage.setItem('vp-lyr-sync.v1', JSON.stringify({ [id]: [0, 30, 300] }));
  }, ID);
  await boot();
  await p.waitForTimeout(1200);
  await p.fill('#linkInput', 'https://www.youtube.com/watch?v=' + ID);
  await p.click('#loadBtn');
  await p.waitForTimeout(2500);
  await p.fill('#lyricsBox', 'L1\nL2\nL3');
  await p.waitForTimeout(1800);

  const hint = () => p.evaluate(() => ((document.getElementById('lyricsHint') || {}).textContent || '').replace(/\s+/g, ' ').trim());
  const switchTo = async (want) => {
    await p.evaluate((w) => {
      try {
        const prefs = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}');
        prefs.lang = w;
        localStorage.setItem('vp-prefs.v1', JSON.stringify(prefs));
      } catch (e) {}
      document.documentElement.setAttribute('lang', w);
      (window.__relang || []).forEach((f) => { try { f(); } catch (e) {} });
    }, want);
    await p.waitForTimeout(1200);
  };

  const hi = await hint();
  assert.ok(hi.indexOf(HI_TAIL) >= 0, 'the Hindi page names the past-the-end line in Hindi, got: ' + JSON.stringify(hi.slice(-120)));

  await switchTo('en');
  const en = await hint();
  assert.ok(en.indexOf(EN_TAIL) >= 0, 'the English page names the past-the-end line in English, got: ' + JSON.stringify(en.slice(-140)));
  assert.ok(!/[\u0900-\u097F]/.test(en), 'and no Hindi sentence is left on the English page, got: ' + JSON.stringify(en.slice(-140)));

  await switchTo('hi');
  const back = await hint();
  assert.ok(back.indexOf(HI_TAIL) >= 0, 'switching back to Hindi names it in Hindi again, got: ' + JSON.stringify(back.slice(-120)));

  assert.deepEqual(errors, []);
  console.log('PASS round 16062: the hint and the sentence it appends follow the language both ways');
}).catch((e) => { console.error('FAIL: ' + String((e && e.message) || e)); process.exitCode = 1; });
