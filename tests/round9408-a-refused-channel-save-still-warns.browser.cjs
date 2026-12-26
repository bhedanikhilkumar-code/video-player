// Round 9408: round272 pins that vpChansSave warns when the device refuses the write - it is the guard that stops a star
// claiming a channel the disk never took. Round 9405 made that function longer (it keeps the bytes of a damaged store
// first), and round272 read only the function's first line, so it went red while the app still warned. This is the
// behavioural half: the write really is refused here, and the person really is told.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-chans.v1', JSON.stringify([{ n: 'First Channel', u: '' }, { n: 'Second Channel', u: '' }]));
  });
  await p.reload(); await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 }); await p.waitForTimeout(900);
  const errors = []; p.on('pageerror', (e) => errors.push(String(e.message).slice(0, 90)));
  await p.evaluate(() => {
    window.__notes9408 = [];
    window.__rec9408 = setInterval(() => {
      const el = document.getElementById('vpToast');
      const t = el ? (el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 160) : '';
      if (t && window.__notes9408[window.__notes9408.length - 1] !== t) window.__notes9408.push(t);
    }, 100);
    window.__set9408 = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) {
      if (k === 'vp-chans.v1') throw new DOMException('QuotaExceededError');
      return window.__set9408.call(this, k, v);
    };
  });
  const clicked = await p.evaluate(() => { const x = document.querySelector('.chan-chip-x'); if (!x) return 'no-chip'; x.click(); return 'clicked'; });
  assert.equal(clicked, 'clicked', 'a saved channel is there to remove');
  await p.waitForFunction(() => (window.__notes9408 || []).some(t => /Could not save/.test(t)), null, { timeout: 12000 }).catch((e) => { throw new Error('round9408-a-refused-channel-save-still-warns: no "Could not save" note ever appeared within its timeout - the state this guard reads below is that note, so a timeout here is the finding, not a slow box: ' + e.message); });
  const notes = await p.evaluate(() => { clearInterval(window.__rec9408); return window.__notes9408; });
  const warned = notes.filter(t => /Could not save/.test(t));
  assert.equal(warned.length >= 1, true, 'a refused channel save still warns the person (' + JSON.stringify(notes) + ')');
  const still = await p.evaluate(() => { try { return JSON.parse(localStorage.getItem('vp-chans.v1') || '[]').length; } catch (e) { return 'ERR'; } });
  assert.equal(still, 2, 'and the store still holds both channels (' + still + ')');
  assert.deepEqual(errors, [], 'nothing threw (' + errors.join(' | ') + ')');
  console.log('PASS a refused channel save still says so, and the list is not claimed as changed');
}).catch(e => { console.error(e); process.exitCode = 1; });
