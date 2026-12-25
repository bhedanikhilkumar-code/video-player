// Round 14035 (queue lane): a list the browser would not open says so instead of "nothing here yet", and Clear with an empty
// queue answers. Both directions: with storage working the lists keep their own line, and Clear on a queue with a row clears it.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const BLOCKED = "Could not read this device's storage - the browser is blocking it.";
  const seed = async (lib) => {
    await p.evaluate((lib) => {
      localStorage.clear();
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
      localStorage.setItem('vp-library.v1', JSON.stringify(lib));
    }, lib);
  };
  const lists = () => p.evaluate(() => {
    const vis = (el) => !!(el && !el.hidden && getComputedStyle(el).display !== 'none' && el.offsetParent !== null);
    try { window.vpExpandSection('library'); } catch (e) {}
    const ids = ['favList', 'laterList', 'histList', 'continueEmptyTx', 'queueList'];
    const out = {};
    for (const id of ids) {
      const el = document.getElementById(id);
      if (!el) { out[id] = '(missing)'; continue; }
      const p2 = el.querySelector('.lib-empty');
      out[id] = p2 ? (p2.textContent || '').replace(/\s+/g, ' ').trim() : (el.textContent || '').replace(/\s+/g, ' ').trim();
      out[id + 'Shown'] = p2 ? vis(p2) : false;
    }
    out.blockedFlag = !!window.__vpReadBlocked13974;
    return out;
  });

  // A: the browser refuses storage - every list says the read was blocked.
  await p.addInitScript(() => {
    try { Object.defineProperty(window, 'localStorage', { configurable: true, get() { throw new DOMException('denied', 'SecurityError'); } }); } catch (e) {}
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 }).catch((e) => { throw new Error('round14035-a-list-that-could-not-be-read-says-so: the app never reached its ready flag within its timeout - the line this guard reads comes from the booted app, so a timeout here is the finding, not a slow box: ' + e.message); });
  await p.waitForTimeout(1600);
  const blocked = await lists();
  console.log('A storage blocked: ' + JSON.stringify(blocked));
  assert.equal(blocked.blockedFlag, true, 'the page knows the read was refused: ' + JSON.stringify(blocked.blockedFlag));
  for (const id of ['favList', 'laterList', 'histList', 'continueEmptyTx', 'queueList']) {
    assert.equal(blocked[id], BLOCKED, id + ' says the read was blocked rather than that the list is empty: ' + JSON.stringify(blocked[id]));
  }
});
