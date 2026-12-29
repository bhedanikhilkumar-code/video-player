// Round 14035 (queue lane), the other direction: with storage working every list keeps its own line, Clear answers on an empty
// queue, and Clear on a queue with a row clears it instead of claiming it was empty.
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
    await boot();
    await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
    await p.waitForTimeout(1400);
    await p.evaluate(() => { try { window.vpExpandSection('library'); } catch (e) {} });
    await p.waitForTimeout(300);
  };
  const listText = (id) => p.evaluate((id) => {
    const el = document.getElementById(id);
    if (!el) return '(missing)';
    const e2 = el.querySelector('.lib-empty');
    return e2 ? (e2.textContent || '').replace(/\s+/g, ' ').trim() : (el.textContent || '').replace(/\s+/g, ' ').trim();
  }, id);
  const clickClear = () => p.evaluate(async () => {
    const b = document.getElementById('clearQueueBtn');
    if (!b) return { missing: true };
    b.click();
    await new Promise((r) => setTimeout(r, 500));
    const dlg = document.querySelectorAll('#vpAskBg .vp-ask-row button');
    if (dlg.length > 1) { dlg[1].click(); }
    await new Promise((r) => setTimeout(r, 700));
    const t = document.getElementById('vpToast');
    const lib = JSON.parse(localStorage.getItem('vp-library.v1') || '{}');
    return { toast: t ? (t.innerText || '').replace(/\s+/g, ' ').trim().slice(0, 120) : '', queue: (lib.queue || []).length };
  });

  // B: storage works - the lists keep their own lines, and none of them claims the read was blocked.
  await seed({ queue: [], favs: [], later: [], hist: [], pls: [] });
  const lines = {};
  for (const id of ['favList', 'laterList', 'histList', 'continueEmptyTx', 'queueList']) lines[id] = await listText(id);
  console.log('B storage works: ' + JSON.stringify(lines));
  for (const [id, text] of Object.entries(lines)) {
    assert.notEqual(text, BLOCKED, id + ' does not claim the read was blocked when it was not: ' + JSON.stringify(text));
    assert.ok(text && text.length > 8, id + ' still says something of its own when the list is empty: ' + JSON.stringify(text));
  }

  // C: Clear on an empty queue says why.
  const empty = await clickClear();
  console.log('C clear on empty: ' + JSON.stringify(empty));
  assert.match(empty.toast, /The queue is already empty\./, 'Clear says the queue is already empty: ' + JSON.stringify(empty.toast));

  // D: Clear on a queue with a row clears it, and does not claim it was empty.
  await seed({ queue: [{ id: 'AAAAAAAAAAA', title: 'Half one' }], favs: [], later: [], hist: [], pls: [] });
  const cleared = await clickClear();
  console.log('D clear on one row: ' + JSON.stringify(cleared));
  assert.equal(cleared.queue, 0, 'the row is gone: ' + JSON.stringify(cleared.queue));
  assert.ok(!/already empty/.test(cleared.toast), 'and it does not claim the queue was already empty: ' + JSON.stringify(cleared.toast));
});
