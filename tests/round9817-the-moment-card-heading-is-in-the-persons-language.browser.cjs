// Round 9817: the moment card's heading is in the person's language, like every other word on the card.
//
// The moment card draws its heading as the literal "SAVED MOMENT" while the video card next to it draws
// T("NOW PLAYING"). Measured in Hindi with both cards drawn on one page: the video card said "अभी चल रहा है" and the
// moment card said "SAVED MOMENT", with the title, the moment name and the scan line around it all in Hindi. These are
// the most public sentences in the app - they go into someone else's chat as a picture - so one card in English in a
// Hindi app is a hole a person cannot fix by switching language.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, c, boot, errors }) => {
  await c.route('**youtube-nocookie.com/embed/**', route => route.fulfill({
    status: 200, contentType: 'text/html',
    body: '<script>var n=0,t=setInterval(function(){'
      + 'parent.postMessage(JSON.stringify({event:"onReady"}),"*");'
      + 'parent.postMessage(JSON.stringify({event:"infoDelivery",info:{currentTime:10,duration:100}}),"*");'
      + 'if(++n>=6)clearInterval(t);},300);</script>'
  }));
  const drawIn = async (lang) => {
    await p.evaluate((l) => {
      localStorage.clear();
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: l, langPick360: true, lowFxHinted: true }));
      localStorage.setItem('vp-marks.v1', JSON.stringify({ dQw4w9WgXcQ: [{ t: 12, name: 'a moment' }] }));
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [{ id: 'dQw4w9WgXcQ', title: 'a title', t: 0, dur: 100, ts: Date.now() }] }));
    }, lang);
    await boot();
    await p.fill('#linkInput', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ');
    await p.click('#loadBtn');
    await p.waitForFunction(() => { const b = document.getElementById('markClearBtn'); return b && !b.disabled; }, null, { timeout: 20000 });
    await p.waitForTimeout(1200);
    await p.evaluate(() => {
      window.__drawn9817 = [];
      const proto = CanvasRenderingContext2D.prototype;
      if (!proto.__origFillText9817) proto.__origFillText9817 = proto.fillText;
      proto.fillText = function (t) { try { window.__drawn9817.push(String(t)); } catch (e) {} return proto.__origFillText9817.apply(this, arguments); };
    });
    await p.evaluate(() => {
      const rows = Array.from(document.querySelectorAll('#markList button'));
      const b = rows.filter(x => (x.textContent || '').indexOf('\uD83D\uDDBC') >= 0)[0];
      if (b) b.click();
    });
    await p.waitForTimeout(2200);
    return p.evaluate(() => ({ drawn: (window.__drawn9817 || []).slice(), heading: (typeof T === 'function') ? T('SAVED MOMENT') : '(no T)' }));
  };

  const en = await drawIn('en');
  assert.ok(en.drawn.indexOf('SAVED MOMENT') >= 0, 'the English card still says SAVED MOMENT: ' + JSON.stringify(en.drawn));

  for (const lang of ['hi', 'gu']) {
    const card = await drawIn(lang);
    assert.ok(card.drawn.indexOf('SAVED MOMENT') < 0, 'the ' + lang + ' card does not say SAVED MOMENT: ' + JSON.stringify(card.drawn));
    assert.notEqual(card.heading, 'SAVED MOMENT', 'and the app has words of its own for that heading in ' + lang + ': ' + card.heading);
    assert.ok(card.drawn.indexOf(card.heading) >= 0, 'the card draws the app\'s own words for it (' + card.heading + '): ' + JSON.stringify(card.drawn));
  }

  assert.deepEqual(errors, []);
  console.log('PASS the moment card heading follows the language, like every other word on the card');
}).catch(e => { console.error(e); process.exitCode = 1; });
