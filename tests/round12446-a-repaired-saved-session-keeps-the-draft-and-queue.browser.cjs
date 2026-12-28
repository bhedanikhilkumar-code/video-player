// Round 12446: a repaired saved session keeps the draft and the queue.
//
// The survey in this round's note found 65 state claims, 39 of them after an action, 27 named by a test. One of the
// unproved ones sits on the storage-refusal path: "Saved session repaired. Load its draft when ready. Your current draft
// and playing queue were kept." The repair writes the saved-sessions store; the claim is that it writes nothing else.
// This file drives the repair and holds every other stored key to its exact bytes, so a later change that reaches into
// the draft or the queue while repairing goes red instead of quietly costing someone their work.
const assert = require('node:assert/strict');
const CLIP = Buffer.from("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", 'base64');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  const MISSING = 'gone-copy.mp4';
  const HAVE = 'kept-copy.mp4';
  await p.evaluate((MISSING) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id: 'vid00000001', title: 'kept one' }], favs: [], hist: [], later: [], playlists: [] }));
    localStorage.setItem('vp-media-collections349.v1', JSON.stringify([{ name: 'Kept collection', items: [{ name: 'one', url: 'https://example.org/one.mp4' }] }]));
    localStorage.setItem('vp-offline-sessions435.v1', JSON.stringify([
      { key: 'k1', name: 'Session one', files: [{ id: JSON.stringify([MISSING, 100, 1]), name: MISSING }] }
    ]));
  }, MISSING);
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });

  await p.evaluate(async ({ b64, HAVE }) => {
    const bin = atob(b64); const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const card = document.getElementById('offlineShelf432'); if (card && 'open' in card) card.open = true;
    const inp = document.getElementById('offlineFiles432');
    const dt = new DataTransfer(); dt.items.add(new File([bytes], HAVE, { type: 'video/mp4' }));
    inp.files = dt.files; inp.dispatchEvent(new Event('change', { bubbles: true }));
    await new Promise((r) => setTimeout(r, 1500));
  }, { b64: CLIP.toString('base64'), HAVE });

  const before = await p.evaluate(() => {
    const out = {};
    for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k !== 'vp-offline-sessions435.v1') out[k] = localStorage.getItem(k); }
    return out;
  });

  const repaired = await p.evaluate(async ({ HAVE }) => {
    const card = document.getElementById('offlineSaved435'); if (card && 'open' in card) card.open = true;
    const rows = document.getElementById('offlineSavedRows435');
    const repair = [...rows.querySelectorAll('button')].find((x) => /Repair/i.test(x.textContent));
    if (!repair) return { ok: false, why: 'no repair button' };
    repair.click();
    await new Promise((r) => setTimeout(r, 300));
    const sel = document.getElementById('offlineRepairPick437-0');
    if (!sel) return { ok: false, why: 'no replacement select' };
    const opt = [...sel.options].find((o) => o.textContent.includes(HAVE));
    if (!opt) return { ok: false, why: 'no shelf copy offered' };
    sel.value = opt.value; sel.dispatchEvent(new Event('change', { bubbles: true }));
    await new Promise((r) => setTimeout(r, 200));
    document.getElementById('offlineRepairReview437').click();
    await new Promise((r) => setTimeout(r, 400));
    const go = document.getElementById('offlineRepairSave437');
    if (!go) return { ok: false, why: 'no confirm button' };
    go.click();
    // Round 15530 (w3-storage): the repair's sentence is painted in its own line at the end of the saved-sessions card,
    // and the card's whole text runs past any window taken over it - reading the card and slicing it to 400 characters
    // read the panel's description instead, so the guard asked for a line it could never see and went red on a repair
    // that had said it. The line is waited for where the app paints it, and the fixed 1.2 s wait is gone with it: the
    // write and the repaint are what the line is, not a delay.
    const status = document.getElementById('offlineSavedStatus435');
    if (!status) return { ok: false, why: 'no saved-status line' };
    const t0 = Date.now();
    while (Date.now() - t0 < 8000 && !/Saved session repaired/.test(status.textContent)) await new Promise((r) => setTimeout(r, 150));
    return { ok: true, said: status.textContent.replace(/\s+/g, ' ').trim() };
  }, { HAVE });
  assert.ok(repaired.ok, 'the repair ran: ' + JSON.stringify(repaired.why || ''));
  assert.match(repaired.said, /Saved session repaired/, 'the repair says the session was repaired: ' + JSON.stringify(repaired.said));

  const after = await p.evaluate(() => {
    const out = {};
    for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k !== 'vp-offline-sessions435.v1') out[k] = localStorage.getItem(k); }
    return out;
  });
  for (const k of Object.keys(before)) {
    if (k === 'vp-offline-shelves432.v1' || /offline/.test(k)) continue;
    assert.equal(after[k], before[k], 'the repair left ' + k + ' exactly as it was');
  }
  assert.equal(after['vp-library.v1'], before['vp-library.v1'], 'the playing queue is untouched by the repair');
  assert.equal(after['vp-media-collections349.v1'], before['vp-media-collections349.v1'], 'the collection draft is untouched by the repair');
  console.log('Round 12446: a repaired saved session keeps the draft and the queue');
}).catch(e => { console.error(e); process.exitCode = 1; });
