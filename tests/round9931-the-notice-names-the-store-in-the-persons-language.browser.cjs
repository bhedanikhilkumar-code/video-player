// Round 9931: the corrupt-store notice names the store in the person's language.
//
// The notice fills its label from the storage key, so in Hindi and Gujarati it read "आपका सहेजा marks पढ़ा नहीं जा सका।"
// and "તમારું સાચવેલું marks વાંચી શકાયું નહીં." - an English word sitting inside a translated sentence, which reads to a
// person exactly like an unfinished translation. Measured on the base, on the moments store in Hindi and the library
// store in Gujarati. The words used are the app's own: T("Moments") is पल / ક્ષણો, T("Continue watching") and
// T("Channels") already exist, and the library word (लाइब्रेरी / લાઇબ્રેરી) is the one the app already prints inside its
// own sentences. A store with no word of its own keeps the key name - inventing vocabulary in a notice is worse than a
// key name.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, c, boot, errors }) => {
  await c.route('**youtube-nocookie.com/embed/**', route => route.fulfill({
    status: 200, contentType: 'text/html',
    body: '<script>var n=0,t=setInterval(function(){'
      + 'parent.postMessage(JSON.stringify({event:"onReady"}),"*");'
      + 'parent.postMessage(JSON.stringify({event:"infoDelivery",info:{currentTime:10,duration:100}}),"*");'
      + 'if(++n>=6)clearInterval(t);},300);</script>'
  }));
  // Damage a store and read the sentence the app says about it, in the language asked for.
  const noticeFor = async (lang, key, broken) => {
    await p.evaluate(({ l, k, b }) => {
      localStorage.clear();
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: l, langPick360: true, lowFxHinted: true }));
      localStorage.setItem(k, b);
    }, { l: lang, k: key, b: broken });
    await boot();
    await p.waitForTimeout(2500);
    return p.evaluate(() => ((document.getElementById('vpToast') || {}).textContent || '').replace(/\s+/g, ' ').trim());
  };

  const hiMarks = await noticeFor('hi', 'vp-marks.v1', '{"dQw4w9WgXcQ":[{"t":12,"name":"first mo');
  assert.match(hiMarks, /पढ़ा नहीं जा सका/, 'the Hindi notice is said: ' + JSON.stringify(hiMarks));
  assert.doesNotMatch(hiMarks, /marks/, 'and it does not carry the English store name: ' + JSON.stringify(hiMarks));
  assert.match(hiMarks, /पल/, 'it names the store in the app\'s own Hindi word for it: ' + JSON.stringify(hiMarks));

  const guLib = await noticeFor('gu', 'vp-library.v1', '{"queue":[{"id":"x"');
  assert.match(guLib, /વાંચી શકાયું નહીં/, 'the Gujarati notice is said: ' + JSON.stringify(guLib));
  assert.doesNotMatch(guLib, /library/i, 'and it does not carry the English store name: ' + JSON.stringify(guLib));
  assert.match(guLib, /લાઇબ્રેરી/, 'it names the store in the app\'s own Gujarati word for it: ' + JSON.stringify(guLib));

  // A store with no word of its own keeps its key name rather than gaining an invented one.
  const hiVmem = await noticeFor('hi', 'vp-vmem', '{"x":');
  assert.match(hiVmem, /vmem/, 'a store with no word of its own is named by its key: ' + JSON.stringify(hiVmem));

  assert.deepEqual(errors, []);
  console.log('PASS the notice names the store in the person\'s language, and leaves the key name where there is no word');
}).catch(e => { console.error(e); process.exitCode = 1; });
