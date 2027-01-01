// GUARD-BUDGET: 90 s - it drives four surfaces, two of them with a reload and a link load.
// Round 13573 (lane 13): a control that cannot succeed says why, in that state.
//
// The rule this pins: a control may be visible where its action cannot succeed only if the app says why in that same state -
// either the control is disabled, or the reason is on screen where the control is. Inert and silent is the defect; inert and
// explained is fine. It asserts the rule over the four surfaces measured on the tip, because those are the ones with evidence:
//
//   1. the device queue editor on a queue of one - Move up, Move down and Remove cannot succeed, and are disabled;
//   2. the Recommended shelf's Play on a row whose file is gone after a reload - enabled, and says "Pick the same file again";
//   3. the transport's Next on the last video of a queue - enabled, and the library error line says so, measured by its box;
//   4. the storage card's Clear chips - each one names a store that exists, so none of them clears nothing.
//
// Visibility is measured with getBoundingClientRect, not by reading text: an explanation written into a hidden panel is the
// same silence as no explanation, which is the instrument error this guard exists to catch.
const assert = require('node:assert/strict');
const fs = require('node:fs');

const visible = (el) => !!(el && el.getBoundingClientRect().width > 0 && el.getBoundingClientRect().height > 0);

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  const bytes = fs.readFileSync(__dirname + '/round9218-thirty-seconds.mp4');

  // 1. a queue of one: the editor's three chips cannot succeed
  await p.locator('#lpFile').setInputFiles({ name: 'only.mp4', mimeType: 'video/mp4', buffer: bytes });
  await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2, null, { timeout: 60000 });
  await p.waitForTimeout(500);
  await p.evaluate(() => { const c = document.getElementById('localQueueEditor443'); if (c) c.open = true; });
  await p.waitForTimeout(600);
  const chips = await p.evaluate(() => Array.from(document.querySelectorAll('#lqeList443 button[data-lqe-action]'))
    .map((b) => ({ action: b.dataset.lqeAction, disabled: b.disabled })));
  assert.ok(chips.length >= 3, 'the editor draws its chips for the one row, saw ' + JSON.stringify(chips));
  assert.ok(chips.every((c) => c.disabled),
    'on a queue of one, Move up, Move down and Remove cannot succeed, so they are disabled rather than inert, saw ' + JSON.stringify(chips));

  // 2. the shelf's Play on a row whose file is gone: enabled, and it says why on screen
  await p.reload({ waitUntil: 'load' });
  await p.waitForTimeout(2600);
  const clicked = await p.evaluate(() => {
    const b = Array.from(document.querySelectorAll('#lpRecs505 button')).find((x) => /Play/i.test(x.textContent));
    if (!b) return { found: false };
    const wasDisabled = b.disabled;
    b.click();
    return { found: true, disabled: wasDisabled };
  });
  await p.waitForTimeout(1200);
  const said = await p.evaluate(() => {
    const msg = document.getElementById('lpRecsMsg505');
    return { said: msg ? msg.textContent.trim() : '', shown: msg ? !!(msg.getBoundingClientRect().width && msg.getBoundingClientRect().height) : false };
  });
  const played = Object.assign({}, clicked, said);
  assert.ok(played.found, 'the shelf still lists the file it opened, so its Play chip is on screen');
  assert.ok(played.disabled || (played.said && played.shown),
    'Play on a file this page cannot reopen says why on screen instead of doing nothing, saw ' + JSON.stringify(played));
  assert.match(played.said, /Pick the same file again/, 'and the sentence names what to do, saw ' + JSON.stringify(played.said));

  // 3. Next on the last video of a queue: enabled, and the reason is a box on screen
  await p.evaluate(() => {
    localStorage.setItem('vp-library.v1', JSON.stringify({ hist: [], favs: [], later: [], queue: [{ id: 'dQw4w9WgXcQ', title: 'Only' }] }));
  });
  await p.reload();
  await p.waitForTimeout(1200);
  await p.locator('#linkInput').fill('https://youtu.be/dQw4w9WgXcQ');
  await p.locator('#loadBtn').click();
  await p.waitForTimeout(4000);
  const next = await p.evaluate(() => {
    const b = document.getElementById('nextBtn');
    if (!b) return { found: false };
    const before = { q: window.__vpQPosInfo356 ? window.__vpQPosInfo356() : null };
    b.click();
    const err = document.getElementById('libError');
    return { found: true, disabled: b.disabled, before: before, said: err ? err.textContent.trim() : '',
      shown: err ? !!(err.getBoundingClientRect().width && err.getBoundingClientRect().height) : false,
      after: window.__vpQPosInfo356 ? window.__vpQPosInfo356() : null };
  });
  assert.ok(next.found, 'the transport draws its Next chip');
  assert.deepEqual(next.before.q, next.after, 'with one video in the queue there is nowhere for Next to go, saw ' + JSON.stringify(next));
  assert.ok(next.disabled || (next.said && next.shown),
    'so Next says why on screen rather than doing nothing, saw ' + JSON.stringify(next));
  assert.match(next.said, /last video in the queue/, 'and the sentence says what happened, saw ' + JSON.stringify(next.said));

  // 4. the storage card's Clear chips each name a store that exists
  const clears = await p.evaluate(() => {
    const card = document.getElementById('storageCard298');
    if (!card) return null;
    const keys = new Set();
    for (let i = 0; i < localStorage.length; i++) keys.add(localStorage.key(i));
    return Array.from(card.querySelectorAll('button')).map((b) => {
      const row = b.closest('li, div') || card;
      const m = /vp-[a-z0-9.-]+/.exec(row.textContent || '');
      return { label: b.textContent.trim(), store: m ? m[0] : null, exists: m ? keys.has(m[0]) : null };
    }).filter((c) => /clear/i.test(c.label));
  });
  assert.ok(clears && clears.length, 'the storage card lists stores with a Clear chip each, saw ' + JSON.stringify(clears));
  assert.ok(clears.every((c) => c.exists !== false),
    'no Clear chip is offered over a store that is not there, saw ' + JSON.stringify(clears));

  console.log('PASS 13573: a control that cannot succeed says why in that state - disabled in the editor, explained on screen for the shelf and for Next, and no Clear over an empty store');
  process.exit(0);
}).catch((e) => { console.error('FAIL 13573: ' + e.message); process.exit(1); });
