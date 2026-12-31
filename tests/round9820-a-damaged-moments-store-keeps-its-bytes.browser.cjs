// Round 9820: a moments store another tab left damaged keeps its bytes, and the next moment still saves.
//
// Round 9402 changed marksSave() so a store that does not read as a moments map is copied to vp-corrupt-vp-marks.v1
// before the save carries on from an empty map, and the person is told the true reason instead of "browser storage is
// full or blocked". The lane note cited tests/round9402-a-damaged-moments-store-keeps-its-bytes.browser.cjs for it and
// no such file is in the tree - a grep for the store it names finds only round9428, which is the load-time count, not
// this path. So the promise was pinned by nothing; this is that guard, written against the promise the comment makes.
//
// The damage is done mid-session, the way another tab does it: the store is written as a truncated string that still
// holds a real moment, and then a moment is added through the app's own chip.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, c, boot, errors }) => {
  await c.route('**youtube-nocookie.com/embed/**', route => route.fulfill({
    status: 200, contentType: 'text/html',
    body: '<script>var n=0,t=setInterval(function(){'
      + 'parent.postMessage(JSON.stringify({event:"onReady"}),"*");'
      + 'parent.postMessage(JSON.stringify({event:"infoDelivery",info:{currentTime:10,duration:100}}),"*");'
      + 'if(++n>=6)clearInterval(t);},300);</script>'
  }));
  const DAMAGED = '{"dQw4w9WgXcQ":[{"t":12,"name":"first mo';
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-marks.v1', JSON.stringify({ dQw4w9WgXcQ: [{ t: 12, name: 'first moment' }] }));
  });
  await boot();
  await p.fill('#linkInput', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ');
  await p.click('#loadBtn');
  await p.waitForFunction(() => { const b = document.getElementById('markAddBtn'); return b && !b.disabled; }, null, { timeout: 20000 });
  await p.waitForTimeout(1200);

  // Another tab leaves the store truncated between two of this tab's saves.
  await p.evaluate((d) => localStorage.setItem('vp-marks.v1', d), DAMAGED);
  // Record every sentence the toast carries: the notice and the save's own sentence can both be raised.
  await p.evaluate(() => {
    window.__said9820 = [];
    const t = document.getElementById('vpToast');
    const push = () => { const s = (t.textContent || '').replace(/\s+/g, ' ').trim(); if (s && window.__said9820[window.__said9820.length - 1] !== s) window.__said9820.push(s); };
    new MutationObserver(push).observe(t, { childList: true, subtree: true, characterData: true });
    push();
  });
  // The chip asks for a name first: fill it and accept.
  await p.click('#markAddBtn');
  await p.waitForSelector('#vpAskBg', { state: 'visible', timeout: 10000 });
  await p.fill('#vpAskBg input.vp-ask-in', 'a moment added after the damage');
  await p.keyboard.press('Enter');
  await p.waitForTimeout(1500);

  const after = await p.evaluate(() => ({
    store: localStorage.getItem('vp-marks.v1') || '',
    copy: localStorage.getItem('vp-corrupt-vp-marks.v1'),
    said: (window.__said9820 || []).slice(),
  }));
  // The store reads as a moments map again and holds the moment this save added.
  let parsed = null;
  assert.doesNotThrow(() => { parsed = JSON.parse(after.store); }, 'the store is readable again: ' + after.store);
  assert.ok(parsed && Array.isArray(parsed.dQw4w9WgXcQ) && parsed.dQw4w9WgXcQ.length === 1,
    'and it holds the moment this save added, from a map that had to start again: ' + after.store);
  // The damaged bytes were kept, exactly.
  assert.equal(after.copy, DAMAGED, 'the damaged bytes are kept byte for byte: ' + JSON.stringify(after.copy));
  // And the person is told the true reason, not that storage is full.
  assert.ok(!after.said.some(x => /storage is full or blocked/.test(x)), 'the wrong reason is not given: ' + JSON.stringify(after.said));
  assert.ok(after.said.some(x => /Could not read your saved .* Starting fresh/.test(x)), 'the true reason is said: ' + JSON.stringify(after.said));

  assert.deepEqual(errors, []);
  console.log('PASS a damaged moments store keeps its bytes and the next moment still saves');
}).catch(e => { console.error(e); process.exitCode = 1; });
