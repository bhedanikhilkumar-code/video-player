// Round 9335: a channel quality the device refused is not announced.
//
// The same shape as round 9334's speed chip: the quality chip hangs off the round-467 merge helper, which returns the
// value the store holds instead of the merged one it failed to write, so a refused write puts the chip back to what the
// device has - but the sentence still said "Quality ... remembered for X." over a write that never landed. It asks the
// store now, in both directions.
//
// The channel name comes from the info panel's channel link, which the embed stub cannot supply, so the test sets that
// link's text, the same thing a real page fills in.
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
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, quality: 'hd1080' }));
  });
  await boot();
  await p.fill('#linkInput', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ');
  await p.click('#loadBtn');
  /* Stale setup order (downloader): this guard filled the channel name AFTER waiting for the chip's title, and the chip's
     title IS the channel name (app-1: chQualBtn.title = n ? n : ""), so the wait could never finish: measured on the tip
     at 2026-01-01 02:33 IST, EXIT 1, "the quality chip never got a title within its timeout". The name is filled first now;
     every assertion after it is untouched. */
  await p.evaluate(() => { document.getElementById('infoChannel').textContent = 'Test Channel'; });
  await p.waitForFunction(() => { const b = document.getElementById('chQualBtn'); return b && b.title !== ''; }, null, { timeout: 20000 }).catch((e) => { throw new Error('round9335-a-channel-quality-the-device-refused-is-not-announced: the quality chip never got a title within its timeout - the refusal this guard reads is that title, so a timeout here is the finding, not a slow box: ' + e.message); });
  // The app's storage warning holds the toast line for six seconds and a normal note does not replace it, so reading
  // the toast a second after a tap can show the warning instead of the sentence this test is about. Every toast text
  // is recorded instead, and the assertions ask the record.
  await p.evaluate(() => {
    window.__toasts9335 = [];
    (function poll() {
      const t = document.getElementById('vpToast');
      const s = t && (t.querySelector('.vp-toast-text3391') || t);
      const x = s ? s.textContent : '';
      if (x && window.__toasts9335[window.__toasts9335.length - 1] !== x) window.__toasts9335.push(x);
      setTimeout(poll, 100);
    })();
  });

  const denyKey = (key) => p.evaluate((k) => {
    if (!window.__origSet9335) window.__origSet9335 = Storage.prototype.setItem;
    window.__denyKey9335 = k;
    Storage.prototype.setItem = function (kk, vv) {
      if (window.__denyKey9335 && kk === window.__denyKey9335) throw new DOMException('quota', 'QuotaExceededError');
      return window.__origSet9335.call(this, kk, vv);
    };
  }, key);
  const tapChip = () => p.evaluate(async () => {
    document.getElementById('chQualBtn').click();
    await new Promise(r => setTimeout(r, 1600));
    return {
      toast: (document.getElementById('vpToast') || {}).textContent || '',
      chip: (document.getElementById('chQualBtn') || {}).textContent || '',
      stored: localStorage.getItem('vp-chanqual.v1') || ''
    };
  });

  await denyKey('vp-chanqual.v1');
  const refused = await tapChip();
  const refusedSaid = await p.evaluate(() => window.__toasts9335.filter(t => /remembered for/.test(t)));
  assert.equal(refusedSaid.length, 0, 'a quality the device refused is never called remembered: ' + JSON.stringify(refusedSaid));
  assert.ok(!/Test Channel/.test(refused.stored), 'and the device store has no such channel: ' + JSON.stringify(refused.stored));
  assert.match(refused.chip, /off/, 'and the chip says it is off: ' + JSON.stringify(refused.chip));

  // Room again: the same tap remembers it and says so. The app's storage warning holds the toast line for six
  // seconds, and a normal note does not replace it while it is up - so this waits it out rather than reading a
  // success that the warning is still covering.
  await denyKey(null);
  await p.waitForTimeout(7000);
  await p.evaluate(() => { window.__toasts9335.length = 0; });
  const done = await tapChip();
  const doneSaid = await p.evaluate(() => window.__toasts9335.filter(t => /remembered for Test Channel/.test(t)));
  assert.equal(doneSaid.length, 1, 'a quality that landed is announced once: ' + JSON.stringify(doneSaid));
  assert.match(done.stored, /Test Channel/, 'and the device store has it: ' + JSON.stringify(done.stored));
  assert.ok(!/off/.test(done.chip), 'and the chip shows a quality: ' + JSON.stringify(done.chip));

  assert.deepEqual(errors, []);
  console.log('PASS a channel quality the device refused is not announced');
}).catch(e => { console.error(e); process.exitCode = 1; });
