// Round 12424 (w17): class B - the claim contradicted by the writer's own warning.
//
// savePrefs() on a refusal restores prefs from the stored copy, calls storageWarn() and returns false. storageWarn()
// toasts the app's own "Could not save: browser storage is full or blocked..." after 900 ms. The handler under test then
// claimed the write anyway.
//
// Covered here by driving:
//   "Picture preset removed."  the picture-preset Remove button, in a card that owns a status line (picPresetMsg266), so
//                              the refusal belongs in that line and the Undo is not offered - savePrefs() has already
//                              put the preset back, so there is nothing to undo.
//
// Guarded in the same round and NOT covered here, each with its reason in the lane note: "Key removed.", "Look removed:
// {name}", "Custom name removed." and the two speed-cap branches. For the speed cap the reason is measured rather than
// assumed: on the unpatched tree a press with the store refusing shows no "Speed ceiling removed." at all, because the
// toast layer drops a plain toast while storageWarn's failure is pending - the fix stops the claim being queued, but the
// screen never showed the difference, so a test cannot prove it.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, c, boot }) => {
  await c.addInitScript(() => {
    try {
      // Seeded on every navigation, so each reload starts from the same list and the same preset.
      localStorage.setItem('vp-library.v1', JSON.stringify({ hist: [], favs: [], queue: [{ id: 'aaaaaaaaaaa', title: 'Row' }], later: [] }));
      localStorage.setItem('vp-prefs.v1', JSON.stringify({
        lang: 'en',
        speedCap294: 2,
        picturePresets: [{ name: 'Probe preset', picBright: 50, picContrast: 50, picSat: 50 }]
      }));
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

  // The picture-preset card paints once a video is open, so the row is opened the app's own way first.
  const openRow = async () => {
    await p.locator('#queueList button.lib-open').first().click();
    await p.waitForTimeout(1200);
  };
  const removeBtn = () => p.locator('#picPresetList266 button', { hasText: 'Remove' }).first();
  // The card sits in a collapsed panel; opening it is presentation, not app state, and the button is only clickable once
  // it is open.
  const revealCard = () => p.evaluate(() => {
    const sec = document.getElementById('picPresets266');
    const d = sec && sec.closest('details');
    if (d) d.open = true;
    return !!sec;
  });

  const lies = [];
  const check = (label, fn) => { try { fn(); } catch (e) { lies.push(label + ': ' + (e.message || e)); } };

  await openRow();
  await revealCard();
  const nButtons = await p.locator('#picPresetList266 button').count();
  assert.ok(nButtons > 0, 'the seeded preset painted a row with its buttons; the list held ' + nButtons);

  // ---- healthy control: the sentence still appears when the device took the write
  await clearToast();
  await removeBtn().click();
  await p.waitForTimeout(400);
  const healthy = await toastText();
  assert.match(healthy, /Picture preset removed\./, 'with storage healthy the Remove button says the preset is gone; the toast held ' + JSON.stringify(healthy));

  // ---- refused: the card's own line carries the failure and nothing claims the removal
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => document.getElementById('vpToast') !== null, null, { timeout: 60000 });
  await p.waitForTimeout(800);
  await openRow();
  await revealCard();
  await refuse(['vp-prefs.v1']);
  await clearToast();
  await removeBtn().click();
  await p.waitForTimeout(1400);
  const refusedToast = await toastText();
  const refusedLine = await text('#picPresetMsg266');
  check('the picture preset', () => {
    assert.doesNotMatch(refusedToast, /Picture preset removed\./, 'a refused removal is reported as removed; the toast held ' + JSON.stringify(refusedToast));
    // This card owns a status line, so this is where the person is looking.
    assert.match(refusedLine, /Could not save/, 'and the card does not say the write was refused in its own line; the line held ' + JSON.stringify(refusedLine));
  });
  await heal();

  // The rollback really happened: the preset is still what the device holds, which is why no Undo is offered.
  const kept = await p.evaluate(() => {
    try { return (JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}').picturePresets || []).length; } catch (e) { return null; }
  });
  assert.equal(kept, 1, 'the device still holds the preset, so the refusal was real and the rollback is what the fix assumes; it held ' + JSON.stringify(kept));

  assert.deepEqual(lies, [], lies.length + ' class B sentence(s) claim a write the device refused:\n  ' + lies.join('\n  '));
  console.log('PASS the picture-preset sentence says what reached the device: the healthy control claims the write, the refused one says it failed in the card\'s own line');
}).catch((e) => { console.error(e.message || e); process.exitCode = 1; });
