// Round 12405: an app lock the browser would not save says where to make room for it.
//
// Setting or removing the PIN writes one key. When the write is refused - storage blocked for the page, or full - the app
// said "Could not update app lock. Device storage is unavailable." and stopped. True, and a dead end: the panel closes
// nothing, the lock is unchanged, and nothing says the two things that would let it through.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  });
  await boot();
  await p.waitForTimeout(1500);
  const armed = await p.evaluate(() => {
    window.__seen = [];
    const t = document.getElementById('vpToast');
    if (t) new MutationObserver(() => { const s = t.textContent.trim(); if (s) window.__seen.push(s.slice(0, 180)); }).observe(t, { childList: true, subtree: true, characterData: true });
    const set = document.getElementById('lockSetBtn288');
    if (!set) return 'no set button';
    set.click();
    const i1 = document.getElementById('lockIn1'), i2 = document.getElementById('lockIn2'), ok = document.getElementById('lockOkBtn288');
    if (!i1 || !i2 || !ok) return 'no pin inputs';
    i1.value = '1234'; i2.value = '1234';
    // The browser refusing the write: the state this message exists for.
    window.__realSet = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) { if (String(k).indexOf('lock') >= 0) { const e = new Error('QuotaExceededError'); e.name = 'QuotaExceededError'; throw e; } return window.__realSet.call(this, k, v); };
    ok.click();
    return 'clicked';
  });
  assert.equal(armed, 'clicked', 'the app lock panel is on the page and takes a PIN: ' + String(armed));
  await p.waitForTimeout(1200);
  const seen = await p.evaluate(() => window.__seen.slice(-4));
  const said = seen.join(' | ');
  assert.ok(seen.some((s) => s.indexOf('Could not update app lock') >= 0), 'the refusal is said at all: ' + JSON.stringify(seen));
  assert.ok(said.indexOf('then try again') >= 0, 'the refusal says what to do before trying again: ' + JSON.stringify(seen));
  assert.deepEqual(errors, []);
  console.log('Round 12405: an app lock that cannot be saved says what to do before trying again');
}).catch(e => { console.error(e); process.exitCode = 1; });
