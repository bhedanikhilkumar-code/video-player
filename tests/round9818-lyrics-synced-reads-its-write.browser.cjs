// Round 9818: "Lyrics synced" is said only when the device took the sync.
//
// The tap-to-sync bar stamps a second per line and, on the last line, writes the times and then says "Lyrics synced -
// lines now follow the song exactly." without reading what the write answered. lyrSyncSave() hands the write to the
// round-467 merge helper, which returns the stored value when the device refused it - so on a refused write the person
// is told the lines follow the song exactly, and the next reload has no sync at all. Same shape as the clears that
// claimed cleared (rounds 9813 and 9816).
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
    localStorage.setItem('vp-lyrics.v1', JSON.stringify({ dQw4w9WgXcQ: 'first line\nsecond line' }));
  });
  await boot();
  await p.fill('#linkInput', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ');
  await p.click('#loadBtn');
  await p.waitForFunction(() => { const b = document.getElementById('lyricsSyncBtn'); return b && !b.disabled; }, null, { timeout: 20000 });
  await p.waitForTimeout(1200);

  const denyKey = (key) => p.evaluate((k) => {
    if (!window.__origSet9818) window.__origSet9818 = Storage.prototype.setItem;
    window.__denyKey9818 = k;
    Storage.prototype.setItem = function (kk, vv) {
      if (window.__denyKey9818 && kk === window.__denyKey9818) throw new DOMException('quota', 'QuotaExceededError');
      return window.__origSet9818.call(this, kk, vv);
    };
  }, key);
  const toast = () => p.evaluate(() => ((document.getElementById('vpToast') || {}).textContent || '')
    .replace(/\s+/g, ' ').replace(/Undo \(Alt\+Z\)$/, '').trim());
  const syncStore = () => p.evaluate(() => localStorage.getItem('vp-lyr-sync.v1') || '');
  // Two lines, so two taps of Next line finish the sync.
  const sync = async () => {
    await p.click('#lyricsSyncBtn');
    await p.waitForSelector('#vpLyrSyncBar', { state: 'attached', timeout: 10000 });
    for (let i = 0; i < 2; i++) {
      await p.evaluate(() => {
        const b = Array.from(document.querySelectorAll('#vpLyrSyncBar button')).filter(x => /Next line/.test(x.textContent))[0];
        if (b) b.click();
      });
      await p.waitForTimeout(250);
    }
    await p.waitForTimeout(1200);
  };

  // Record every sentence the toast carries, because the refusal warning arrives about 900ms after the sync does and
  // would replace a false claim before a single sample could see it.
  const record = () => p.evaluate(() => {
    window.__said9818 = [];
    const t = document.getElementById('vpToast');
    const push = () => { const s = (t.textContent || '').replace(/\s+/g, ' ').replace(/Undo \(Alt\+Z\)$/, '').trim(); if (s && window.__said9818[window.__said9818.length - 1] !== s) window.__said9818.push(s); };
    new MutationObserver(push).observe(t, { childList: true, subtree: true, characterData: true });
    push();
  });
  const said = () => p.evaluate(() => (window.__said9818 || []).slice());

  await denyKey('vp-lyr-sync.v1');
  await record();
  await sync();
  const saidRefused = await said();
  assert.ok(!saidRefused.some(x => /Lyrics synced/.test(x)), 'a refused sync is never called synced: ' + JSON.stringify(saidRefused));
  assert.ok(saidRefused.some(x => /Could not save/.test(x)), 'and the refusal is named: ' + JSON.stringify(saidRefused));
  const refused = await toast();
  assert.equal(await syncStore(), '', 'the device store has no sync: ' + await syncStore());

  await denyKey(null);
  await p.evaluate(() => { const t = document.getElementById('vpToast'); if (t) t.classList.remove('show'); });
  await sync();
  const done = await toast();
  assert.match(done, /Lyrics synced/, 'a sync that landed is announced: ' + JSON.stringify(done));
  assert.match(await syncStore(), /dQw4w9WgXcQ/, 'and the store has it: ' + await syncStore());

  assert.deepEqual(errors, []);
  console.log('PASS the sync bar claims a sync only when the device took it');
}).catch(e => { console.error(e); process.exitCode = 1; });
