// Round 9819: "Note copied" is said only when something was copied.
//
// The Note card's Copy button falls back to document.execCommand("copy") when the clipboard API is unavailable or
// refuses, and calls its success handler whatever that returns - and says nothing at all if the fallback throws. Round
// 9230 settled this shape for another copy button ("a copy says copied only when something was copied - read back, not
// assumed"); the moment card's link copy already reads the result (momentLinkCopy checks `done`). Measured on the base:
// with the clipboard API refusing and execCommand returning false, the card says "Note copied" over an empty clipboard.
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
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-notes.v1', JSON.stringify({ dQw4w9WgXcQ: 'a note to copy' }));
  });
  await boot();
  await p.fill('#linkInput', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ');
  await p.click('#loadBtn');
  await p.waitForFunction(() => { const b = document.getElementById('noteBox'); return b && !b.disabled; }, null, { timeout: 20000 });
  await p.waitForTimeout(1200);

  // Record every sentence the toast carries: a failure sentence can replace a false one within the same click.
  const record = () => p.evaluate(() => {
    window.__said9819 = [];
    const t = document.getElementById('vpToast');
    const push = () => { const s = (t.textContent || '').replace(/\s+/g, ' ').trim(); if (s && window.__said9819[window.__said9819.length - 1] !== s) window.__said9819.push(s); };
    new MutationObserver(push).observe(t, { childList: true, subtree: true, characterData: true });
    push();
  });
  const said = () => p.evaluate(() => (window.__said9819 || []).slice());

  // The clipboard API refuses and the fallback copy reports failure.
  await p.evaluate(() => {
    try { Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: function () { return Promise.reject(new Error('denied')); } } }); } catch (e) {}
    document.execCommand = function () { return false; };
  });
  await record();
  await p.click('#noteCopyBtn');
  await p.waitForTimeout(1200);
  const refused = await said();
  assert.ok(!refused.some(x => /Note copied/.test(x)), 'a copy that failed is not called copied: ' + JSON.stringify(refused));
  assert.ok(refused.some(x => /Could not copy/.test(x)), 'and the failure is named: ' + JSON.stringify(refused));

  // A copy that works still says so.
  await p.evaluate(() => { document.execCommand = function () { return true; }; });
  await p.evaluate(() => { const t = document.getElementById('vpToast'); if (t) t.classList.remove('show'); });
  await record();
  await p.click('#noteCopyBtn');
  await p.waitForTimeout(900);
  const done = await said();
  assert.ok(done.some(x => /Note copied/.test(x)), 'a copy that landed is announced: ' + JSON.stringify(done));

  assert.deepEqual(errors, []);
  console.log('PASS the Note card says copied only when the copy returned true');
}).catch(e => { console.error(e); process.exitCode = 1; });
