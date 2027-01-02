// Round 17118 (w2): the up-next countdown chip names the countdown the store holds, not the one it asked for.
//
// Part three of the preference family (player prefs: speed 17071, quality 17075; queue prefs: this). The chip set
// prefs.upnextSecs, saved, repainted from prefs - and then wrote its sentence from the number it had just asked for. On a
// device that refused the write the chip fell back to the stored countdown while the line beside it named the refused one.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, c, boot, errors }) => {
  await c.route('**youtube-nocookie.com/embed/**', route => route.fulfill({
    status: 200, contentType: 'text/html',
    body: '<script>var n=0,t=setInterval(function(){'
      + 'parent.postMessage(JSON.stringify({event:"onReady"}),"*");'
      + 'parent.postMessage(JSON.stringify({event:"infoDelivery",info:{currentTime:10,duration:100}}),"*");'
      + 'if(++n>=6)clearInterval(t);},300);</script>'
  }));
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, upnextSecs: 5 }));
  });
  await boot();
  await p.fill('#linkInput', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ');
  await p.click('#loadBtn');
  await p.waitForFunction(() => {
    const b = document.querySelector('#upnextSecsChips button');
    return b && !b.disabled;
  }, null, { timeout: 20000 });
  await p.waitForTimeout(1000);
  // every sentence the app says, recorded as it passes - the app clears a note's words shortly after showing them
  await p.evaluate(() => {
    window.__notes17118 = [];
    setInterval(() => {
      const m = document.getElementById('queueModeMsg');
      const t = document.getElementById('vpToast');
      [m, t].forEach((el) => {
        const s = el ? (el.textContent || '').replace(/\s+/g, ' ').trim() : '';
        if (s && window.__notes17118.indexOf(s) < 0) window.__notes17118.push(s);
      });
    }, 20);
  });
  const deny = (key) => p.evaluate((k) => {
    if (!window.__origSet17118) window.__origSet17118 = Storage.prototype.setItem;
    window.__denyKey17118 = k;
    Storage.prototype.setItem = function (kk, vv) {
      if (window.__denyKey17118 && kk === window.__denyKey17118) throw new DOMException('quota', 'QuotaExceededError');
      return window.__origSet17118.call(this, kk, vv);
    };
  }, key);
  const read = () => p.evaluate(() => ({
    active: Array.from(document.querySelectorAll('#upnextSecsChips button')).filter((b) => b.classList.contains('active')).map((b) => b.dataset.v),
    stored: JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}').upnextSecs,
    notes: window.__notes17118 || []
  }));
  const tap = (v) => p.evaluate((val) => {
    const b = document.querySelector('#upnextSecsChips button[data-v="' + val + '"]');
    if (b) b.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    return !!b;
  }, v);

  await deny('vp-prefs.v1');
  assert.equal(await tap('10'), true, 'the 10 s chip is on the page');
  await p.waitForTimeout(1200);
  const refused = await read();
  assert.equal(refused.stored, 5, 'the store still holds 5 s: ' + refused.stored);
  assert.deepEqual(refused.active, ['5'], 'and the chip shows the stored countdown: ' + JSON.stringify(refused.active));
  const said = refused.notes.filter((s) => /Up-next countdown/i.test(s));
  assert.ok(said.length, 'the press says what it did: ' + JSON.stringify(refused.notes));
  assert.match(said[said.length - 1], /5s/, 'and it names the countdown the store holds: ' + JSON.stringify(said[said.length - 1]));
  assert.doesNotMatch(said[said.length - 1], /10s/, 'not the one the device refused: ' + JSON.stringify(said[said.length - 1]));

  await deny(null);
  await tap('10');
  await p.waitForTimeout(1200);
  const ok = await read();
  assert.equal(ok.stored, 10, 'a stored countdown is 10 s: ' + ok.stored);
  const okSaid = ok.notes.filter((s) => /Up-next countdown/i.test(s));
  assert.match(okSaid[okSaid.length - 1], /10s/, 'and the sentence follows it: ' + JSON.stringify(okSaid[okSaid.length - 1]));

  assert.deepEqual(errors, []);
  console.log('ok round17125 - the up-next chip names the stored countdown, and a refusal is still said');
}).catch(e => { console.error(e); process.exitCode = 1; });
