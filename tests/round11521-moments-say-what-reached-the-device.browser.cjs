// Round 11521 (w17): the moments handler says what reached the device.
//
// All four call a writer that answers true or false and then say the write happened; on a refusal the change stays in
// memory and the device keeps what it held, so each sentence is a claim about a store that did not move.
//
//   "Moment removed"                    the moment row's delete (marksSave)
//   "Moments added from the note: {n}"  the note chip's times-to-moments (marksSave)
//   "1 new moment added."               the video passport's moment line (marksSave)
//   "Note added."                       the video passport's note line (notesSave), six lines below the moment line
//
// The first two are about the video curId names, so they are reached the way a person reaches them: a queue row is opened
// by clicking it, which is the app's own open path and the only thing that sets curId. Nothing here sets curId directly.
// The refusal is forced the way a full device forces it: setItem throws for the moments key and nothing else changes.
//
// The three sentences are checked independently and reported together, so one run against the unfixed tree shows all three
// lying rather than the first one hiding the other two.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, c, boot }) => {
  // The queue is seeded in the store the app reads at boot, so there is a row to click. The row is opened through the app.
  await c.addInitScript(() => {
    try {
      if (!localStorage.getItem('vp-library.v1')) {
        localStorage.setItem('vp-library.v1', JSON.stringify({
          hist: [], favs: [], queue: [{ id: 'aaaaaaaaaaa', title: 'Seeded row' }], later: []
        }));
      }
    } catch (e) {}
  });
  await boot();
  await p.waitForFunction(() => document.getElementById('vpToast') !== null, null, { timeout: 60000 });

  const toastText = () => p.evaluate(() => {
    const t = document.getElementById('vpToast');
    return t ? t.textContent.replace(/\s+/g, ' ').trim() : '';
  });
  const clearToast = () => p.evaluate(() => {
    const t = document.getElementById('vpToast');
    if (t) { t.classList.remove('show'); t.textContent = ''; }
  });
  const refuse = (keys) => p.evaluate((ks) => {
    if (!window.__realSetItem) window.__realSetItem = Storage.prototype.setItem;
    Storage.prototype.setItem = function (kk, v) {
      if (window.__refuseKeys && window.__refuseKeys.indexOf(String(kk)) >= 0) throw new Error('QuotaExceededError');
      return window.__realSetItem.call(this, kk, v);
    };
    window.__refuseKeys = ks;
  }, keys);
  const heal = () => p.evaluate(() => { window.__refuseKeys = null; });

  // Every sentence is checked on its own so one run shows all of them.
  const lies = [];
  const check = (label, fn) => { try { fn(); } catch (e) { lies.push(label + ': ' + (e.message || e)); } };

  // 1. Open the queued row the way a person does. The chip is disabled until curId is set and the note has text, so an
  // enabled chip is the proof that this route reached the sentence at all.
  await p.locator('#queueList button.lib-open').first().click();
  await p.locator('#noteBox').fill('1:23 first moment');
  await p.waitForFunction(() => {
    const b = document.getElementById('noteToMarksBtn');
    return b && !b.disabled;
  }, null, { timeout: 20000 });

  // 2. Healthy controls, so a broken path cannot read as the fix working.
  await clearToast();
  await p.locator('#noteToMarksBtn').click();
  await p.waitForTimeout(400);
  const healthyChip = await toastText();
  assert.match(healthyChip, /Moments added from the note: 1/, 'with storage healthy the note chip counts the moment it saved; it said ' + JSON.stringify(healthyChip));

  await clearToast();
  await p.locator('button[aria-label^="Delete moment"]').first().click();
  await p.waitForTimeout(400);
  const healthyDel = await toastText();
  assert.match(healthyDel, /Moment removed/, 'with storage healthy the delete says the moment is gone; it said ' + JSON.stringify(healthyDel));

  // A second moment, saved while the device is healthy, so the refused delete below has something real to act on.
  await p.locator('#noteBox').fill('2:34 second moment');
  await clearToast();
  await p.locator('#noteToMarksBtn').click();
  await p.waitForTimeout(400);

  // 3. Now the device refuses the moments write. No sentence may claim the change happened.
  await refuse(['vp-marks.v1']);

  await clearToast();
  await p.locator('button[aria-label^="Delete moment"]').first().click();
  await p.waitForTimeout(400);
  const refusedDel = await toastText();
  check('the moment row delete', () => {
    assert.doesNotMatch(refusedDel, /Moment removed/, 'a refused delete is reported as a removal; it said ' + JSON.stringify(refusedDel));
    assert.match(refusedDel, /Could not save/, 'and it does not say the write was refused; it said ' + JSON.stringify(refusedDel));
  });

  await p.locator('#noteBox').fill('3:45 third moment');
  await clearToast();
  await p.locator('#noteToMarksBtn').click();
  await p.waitForTimeout(400);
  const refusedChip = await toastText();
  check('the note chip', () => {
    assert.doesNotMatch(refusedChip, /Moments added from the note/, 'a refused write is counted as moments added; it said ' + JSON.stringify(refusedChip));
    assert.match(refusedChip, /Could not save/, 'and it does not say the write was refused; it said ' + JSON.stringify(refusedChip));
  });

  // 4. The store really did refuse: the device holds the moment the healthy chip saved and neither the refused delete
  // nor the refused addition moved it.
  const stored = await p.evaluate(() => {
    const raw = localStorage.getItem('vp-marks.v1') || '{}';
    const all = JSON.parse(raw) || {};
    return (all['aaaaaaaaaaa'] || []).map((m) => m.t);
  });
  assert.deepEqual(stored, [154], 'the device still holds the moment the healthy chip saved (2:34), so the refused delete and the refused addition never reached it');

  // 5. The passport receipt line, reached through the app's own import control.
  await heal();
  const passport = async (id, t, note) => p.evaluate(async ({ id, t, note }) => {
    const inp = document.getElementById('passImpFile449');
    if (!inp) return 'no passport input';
    const body = JSON.stringify({ kind: 'vp-video-passport', v: 1, id, title: 'Seeded ' + id, marks: [{ t, name: 'p' + t }], note });
    const dt = new DataTransfer();
    dt.items.add(new File([body], 'passport.json', { type: 'application/json' }));
    inp.files = dt.files;
    inp.dispatchEvent(new Event('change', { bubbles: true }));
    return 'sent';
  }, { id, t, note });
  const applyPassport = async () => {
    await p.waitForSelector('#passportReview453', { timeout: 15000 });
    const btn = p.locator('#passportReview453 button', { hasText: 'Import selected items' }).first();
    await btn.click();
    await p.waitForTimeout(800);
  };
  const receipt = () => p.evaluate(() => {
    const m = document.getElementById('passMsg449');
    return m ? m.textContent.replace(/\s+/g, ' ').trim() : '';
  });

  await passport('bbbbbbbbbbb', 7, 'healthy note');
  await applyPassport();
  const healthyReceipt = await receipt();
  assert.match(healthyReceipt, /1 new moment added\./, 'with storage healthy the passport receipt counts the moment it saved; it said ' + JSON.stringify(healthyReceipt));
  assert.match(healthyReceipt, /Note added\./, 'and it says the note it saved was added; it said ' + JSON.stringify(healthyReceipt));

  // Both stores refuse here, because the same import writes a moment and a note and each sentence must answer for itself.
  await refuse(['vp-marks.v1', 'vp-notes.v1']);
  await passport('ccccccccccc', 9, 'refused note');
  await applyPassport();
  const refusedReceipt = await receipt();
  check('the passport moment receipt', () => {
    assert.doesNotMatch(refusedReceipt, /new moment added/, 'a refused passport import counts moments it did not save; it said ' + JSON.stringify(refusedReceipt));
    assert.match(refusedReceipt, /moments could not be saved/i, 'and the receipt does not say the moment write was refused; it said ' + JSON.stringify(refusedReceipt));
  });
  check('the passport note receipt', () => {
    assert.doesNotMatch(refusedReceipt, /Note added\./, 'a refused passport import says the note was added; it said ' + JSON.stringify(refusedReceipt));
    assert.match(refusedReceipt, /note could not be saved/i, 'and the receipt does not say the note write was refused; it said ' + JSON.stringify(refusedReceipt));
  });

  assert.deepEqual(lies, [], lies.length + ' sentence(s) in the moments handler claim a write the device refused:\n  ' + lies.join('\n  '));
  console.log('PASS the moments handler says what reached the device: healthy controls claim the write, refused ones say it failed');
}).catch((e) => { console.error(e.message || e); process.exitCode = 1; });
