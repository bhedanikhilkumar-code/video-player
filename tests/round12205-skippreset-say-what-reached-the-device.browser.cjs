// Round 12205 (w17): the skip-part and EQ-preset sentences say what reached the device.
//
// Two sentences, both about a write the card already knew had failed:
//
//   "Skip part removed"  the skip list's Remove chip called save(next) - the card's own helper, which called vmemRec()
//                        and dropped the answer vmemSave() already produces - and toasted the removal regardless
//   "Preset removed."    the EQ card's preset delete called save(a), which swallowed the failure into storageWarn(), and
//                        then toasted the removal over the warning
//
// Both helpers answer now and both call sites read them. The refusal is forced the way a full device forces it: setItem
// throws for the key named and nothing else changes.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, c, boot }) => {
  await c.addInitScript(() => {
    try {
      if (!localStorage.getItem('vp-library.v1')) {
        localStorage.setItem('vp-library.v1', JSON.stringify({
          hist: [], favs: [], queue: [{ id: 'aaaaaaaaaaa', title: 'Skip row' }], later: []
        }));
      }
      // The skip parts live in the per-video memory, keyed by video id: two parts so one can go healthy and one refused.
      if (!localStorage.getItem('vp-vmem.v1')) {
        localStorage.setItem('vp-vmem.v1', JSON.stringify({ aaaaaaaaaaa: { skips: [[10, 20], [30, 40]], ts: 1 } }));
      }
      if (!localStorage.getItem('vp-eqcust.v1')) {
        localStorage.setItem('vp-eqcust.v1', JSON.stringify([
          { name: 'Mine', b: 2, m: 0, t: -1 },
          { name: 'Other', b: 1, m: 1, t: 1 }
        ]));
      }
    } catch (e) {}
  });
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
  const text = (sel) => p.evaluate((s) => {
    const el = document.querySelector(s);
    return el ? el.textContent.replace(/\s+/g, ' ').trim() : '';
  }, sel);

  const lies = [];
  const check = (label, fn) => { try { fn(); } catch (e) { lies.push(label + ': ' + (e.message || e)); } };

  // The skip list is about the video curId names, so the row is opened through the app's own list.
  await p.locator('#queueList button.lib-open').first().click();
  await p.locator('#skipPartsCard summary').click();
  await p.waitForTimeout(400);

  const removeChips = p.locator('#spList button', { hasText: 'Remove' });
  const nRows = await removeChips.count();
  assert.ok(nRows >= 2, 'the skip list paints a row per saved part, so there are two to remove; it painted ' + nRows);

  await clearToast();
  await removeChips.first().click();
  await p.waitForTimeout(400);
  const skipHealthy = await toastText();
  assert.match(skipHealthy, /Skip part removed/, 'with storage healthy the Remove chip says the part is gone; the toast held ' + JSON.stringify(skipHealthy));

  await refuse(['vp-vmem.v1']);
  await clearToast();
  await p.evaluate(() => { const m = document.getElementById('spMsg'); if (m) m.textContent = ''; });
  await p.locator('#spList button', { hasText: 'Remove' }).first().click();
  await p.waitForTimeout(500);
  const skipRefused = await toastText();
  const skipLine = await text('#spMsg');
  check('the skip Remove chip', () => {
    assert.doesNotMatch(skipRefused, /Skip part removed/, 'a refused removal is reported as removed; the toast held ' + JSON.stringify(skipRefused));
    // The card owns a status line, so the refusal belongs there rather than in a toast (check-card-toasts).
    assert.match(skipLine, /Could not save/, 'and the card does not say the write was refused in its own line; the line held ' + JSON.stringify(skipLine));
  });
  await heal();

  // The EQ presets row. Its card is a closed <details>, so it is opened as a person opens one - the open flag is
  // presentation, not app state - and the delete hangs off contextmenu on the preset chip.
  await p.evaluate(() => {
    const row = document.getElementById('lpEqCustRow303');
    const d = row && row.closest('details');
    if (d) d.open = true;
    window.vpConfirm = async () => true;
  });
  await p.waitForTimeout(300);
  const presetChips = p.locator('#lpEqCustRow303 button[data-eq303]');
  const nPresets = await presetChips.count();
  assert.ok(nPresets >= 2, 'the EQ row paints a chip per saved preset; it painted ' + nPresets);

  // A storage warning raised by the refused skip write arrives a moment later; let it land and go, then clear.
  await p.waitForTimeout(1200);
  await clearToast();
  await presetChips.first().dispatchEvent('contextmenu');
  await p.waitForTimeout(500);
  const eqHealthy = await toastText();
  assert.match(eqHealthy, /Preset removed/, 'with storage healthy the delete says the preset is gone; the toast held ' + JSON.stringify(eqHealthy));

  await refuse(['vp-eqcust.v1']);
  await clearToast();
  await p.locator('#lpEqCustRow303 button[data-eq303]').first().dispatchEvent('contextmenu');
  await p.waitForTimeout(500);
  const eqRefused = await toastText();
  check('the EQ preset delete', () => {
    assert.doesNotMatch(eqRefused, /Preset removed/, 'a refused delete is reported as removed; the toast held ' + JSON.stringify(eqRefused));
    assert.match(eqRefused, /Could not save/, 'and it does not say the write was refused; the toast held ' + JSON.stringify(eqRefused));
  });
  await heal();

  // The store really did refuse: one skip part and one preset are on the device, the ones the healthy halves removed.
  const stored = await p.evaluate(() => {
    const vm = JSON.parse(localStorage.getItem('vp-vmem.v1') || '{}');
    const eq = JSON.parse(localStorage.getItem('vp-eqcust.v1') || '[]');
    return { skips: (vm.aaaaaaaaaaa && vm.aaaaaaaaaaa.skips || []).length, presets: eq.length };
  });
  assert.deepEqual(stored, { skips: 1, presets: 1 }, 'the device kept one of each, so both refusals were real; it held ' + JSON.stringify(stored));

  assert.deepEqual(lies, [], lies.length + ' sentence(s) claim a write the device refused:\n  ' + lies.join('\n  '));
  console.log('PASS the skip-part and EQ-preset sentences say what reached the device: healthy controls claim the write, refused ones say it failed');
}).catch((e) => { console.error(e.message || e); process.exitCode = 1; });
