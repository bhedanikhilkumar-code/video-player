// Round 12304 (w17): the six per-video-memory sentences say what reached the device.
//
// Five cards share one shape: a chip that toggles "remember this for this video" off, deletes the entry from memory,
// calls persist() - which answers true or false - and then toasts that the memory is removed. The set path beside each
// one already reads persist()'s answer. The sixth is app-3's local-file loop card, which has the same shape around
// lpLoopSave7547().
//
//   "Loop memory removed for this video."         app-1 A-B card, vp-abmem.v1, chip #abMemBtn278
//   "Speed memory removed for this video."        vp-speedmem.v1, #speedMemBtn278
//   "Rotation memory removed for this video."     vp-rotmem.v1, #rotMemBtn279
//   "Picture look memory removed for this video." vp-picmem.v1, #picMemBtn279
//   "Zoom memory removed for this video."         vp-zoommem.v1, #zoomMemBtn357
//   "Loop memory removed for this video."         app-3 local-file loop card
//
// A removal deletes the entry from memory as well as the store, so each card can only be exercised once per page load:
// the healthy pass runs first, then the five stores are seeded again and the page reloaded for the refused pass.
const assert = require('node:assert/strict');

const KEYS = ['vp-abmem.v1', 'vp-speedmem.v1', 'vp-rotmem.v1', 'vp-picmem.v1', 'vp-zoommem.v1'];
const CARDS = [
  { chip: '#abMemBtn278', key: 'vp-abmem.v1', says: /Loop memory removed for this video\./ },
  { chip: '#speedMemBtn278', key: 'vp-speedmem.v1', says: /Speed memory removed for this video\./ },
  { chip: '#rotMemBtn279', key: 'vp-rotmem.v1', says: /Rotation memory removed for this video\./ },
  { chip: '#picMemBtn279', key: 'vp-picmem.v1', says: /Picture look memory removed for this video\./ },
  { chip: '#zoomMemBtn357', key: 'vp-zoommem.v1', says: /Zoom memory removed for this video\./ }
];

require('./round538-harness.cjs')(async ({ p, c, boot }) => {
  const seed = () => {
    try {
      if (!localStorage.getItem('vp-library.v1')) {
        localStorage.setItem('vp-library.v1', JSON.stringify({
          hist: [], favs: [], queue: [{ id: 'aaaaaaaaaaa', title: 'Memory row' }], later: []
        }));
      }
      ['vp-abmem.v1', 'vp-speedmem.v1', 'vp-rotmem.v1', 'vp-picmem.v1', 'vp-zoommem.v1'].forEach((k) => {
        if (!localStorage.getItem(k)) localStorage.setItem(k, JSON.stringify({ aaaaaaaaaaa: { v: 1 } }));
      });
    } catch (e) {}
  };
  await c.addInitScript(seed);
  await boot();
  await p.waitForFunction(() => document.getElementById('vpToast') !== null, null, { timeout: 60000 });

  const refuse = (keys) => p.evaluate((ks) => {
    if (!window.__realSetItem) window.__realSetItem = Storage.prototype.setItem;
    Storage.prototype.setItem = function (kk, v) {
      if (window.__refuseKeys && window.__refuseKeys.indexOf(String(kk)) >= 0) throw new Error('QuotaExceededError');
      return window.__realSetItem.call(this, kk, v);
    };
    window.__refuseKeys = ks;
  }, keys);
  const heal = () => p.evaluate(() => { window.__refuseKeys = null; });
  const toastText = () => p.evaluate(() => {
    const t = document.getElementById('vpToast');
    return t ? t.textContent.replace(/\s+/g, ' ').trim() : '';
  });
  const clearToast = () => p.evaluate(() => {
    const t = document.getElementById('vpToast');
    if (t) { t.classList.remove('show'); t.textContent = ''; }
  });
  // Each chip lives in a closed card; opening the card is presentation, not app state, so the chip can be pressed.
  const reveal = (sel) => p.evaluate((s) => {
    const el = document.querySelector(s);
    const d = el && el.closest('details');
    if (d) d.open = true;
    return !!el;
  }, sel);
  // app-3's local-file loop card keys its memory on the picked file's name, size and modified time, so the file is
  // picked through the app's own control and the entry is written under the key the app just built.
  const pickLocal = async () => {
    await p.evaluate(() => {
      const inp = document.getElementById('lpFile');
      if (!inp) return;
      const dt = new DataTransfer();
      dt.items.add(new File([new Uint8Array(2048)], 'probe.mp4', { type: 'video/mp4', lastModified: 1700000000000 }));
      inp.files = dt.files;
      inp.dispatchEvent(new Event('change', { bubbles: true }));
    });
    await p.waitForTimeout(900);
  };
  const seedLocalLoop = () => p.evaluate(() => {
    const d = (document.getElementById('lpVideo') || {}).dataset || {};
    if (!d.fileName276) return '';
    const k = d.fileName276 + '|' + (d.fileSize5575 || '') + '|' + (d.fileModified7544 || '');
    localStorage.setItem('vp-lploops.v1', JSON.stringify({ [k]: { a: 1, b: 2 } }));
    return k;
  });
  const openRow = async () => {
    await p.locator('#queueList button.lib-open').first().click();
    await p.waitForTimeout(400);
  };

  const lies = [];
  const check = (label, fn) => { try { fn(); } catch (e) { lies.push(label + ': ' + (e.message || e)); } };

  // ---- healthy pass: every card still says the memory is gone when the device took the write
  await openRow();
  for (const card of CARDS) {
    assert.ok(await reveal(card.chip), 'the card holding ' + card.chip + ' exists');
    await clearToast();
    await p.locator(card.chip).click();
    await p.waitForTimeout(350);
    const said = await toastText();
    assert.match(said, card.says, 'with storage healthy ' + card.chip + ' says the memory is removed; the toast held ' + JSON.stringify(said));
  }

  // ---- app-3's local-file loop card, healthy half
  await pickLocal();
  const localKey = await seedLocalLoop();
  assert.ok(localKey, 'picking a local file names the loop memory key; the page did not set one');
  await clearToast();
  await p.locator('#lpLoopMem7547').click();
  await p.waitForTimeout(400);
  const localHealthy = await toastText();
  assert.match(localHealthy, /Loop memory removed for this video\./, 'with storage healthy the local loop chip says the memory is removed; the toast held ' + JSON.stringify(localHealthy));

  // ---- refused pass: the five stores are seeded again, the page reloaded, and each card pressed with the store refusing
  await p.evaluate((ks) => {
    ks.forEach((k) => localStorage.setItem(k, JSON.stringify({ aaaaaaaaaaa: { v: 1 } })));
  }, KEYS);
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => document.getElementById('vpToast') !== null, null, { timeout: 60000 });
  await p.waitForTimeout(800);
  await openRow();
  await refuse(KEYS);
  for (const card of CARDS) {
    await reveal(card.chip);
    await clearToast();
    await p.locator(card.chip).click();
    await p.waitForTimeout(350);
    const said = await toastText();
    check(card.chip, () => {
      assert.doesNotMatch(said, card.says, 'a refused removal is reported as removed; the toast held ' + JSON.stringify(said));
      assert.match(said, /Could not save/, 'and it does not say the write was refused; the toast held ' + JSON.stringify(said));
    });
  }
  // ---- app-3's local-file loop card, refused half: the file is picked again after the reload, and its key rebuilt
  await heal();
  await pickLocal();
  const localKey2 = await seedLocalLoop();
  assert.ok(localKey2, 'picking the file again names the loop memory key');
  await refuse(['vp-lploops.v1']);
  await clearToast();
  await p.locator('#lpLoopMem7547').click();
  await p.waitForTimeout(400);
  const localRefused = await toastText();
  check('#lpLoopMem7547', () => {
    assert.doesNotMatch(localRefused, /Loop memory removed for this video\./, 'a refused removal is reported as removed; the toast held ' + JSON.stringify(localRefused));
    assert.match(localRefused, /Could not save/, 'and it does not say the write was refused; the toast held ' + JSON.stringify(localRefused));
  });
  await heal();

  // The store really did refuse: nothing was written for this video in the refused pass.
  const kept = await p.evaluate((ks) => ks.map((k) => {
    try { return Object.prototype.hasOwnProperty.call(JSON.parse(localStorage.getItem(k) || '{}'), 'aaaaaaaaaaa'); } catch (e) { return null; }
  }), KEYS);
  assert.deepEqual(kept, [true, true, true, true, true], 'the device still holds every memory, so the refusals were real; it held ' + JSON.stringify(kept));

  assert.deepEqual(lies, [], lies.length + ' per-video-memory sentence(s) claim a write the device refused:\n  ' + lies.join('\n  '));
  console.log('PASS the per-video-memory sentences say what reached the device: healthy cards claim the write, refused ones say it failed');
}).catch((e) => { console.error(e.message || e); process.exitCode = 1; });
