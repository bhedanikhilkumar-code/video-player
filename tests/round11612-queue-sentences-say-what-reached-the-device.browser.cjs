// Round 11612 (w17): the three queue sentences say what reached the device.
//
// All three call saveLib() and then say the queue grew. saveLib() reads saveLibInner(), rolls every list back to what the
// store holds on a refusal and says one sentence for it (rounds 8773 and 8851) - so on a refusal the queue holds what it
// held and the count is a claim about a store that did not move.
//
//   "Mix added to the queue: {n}"             the mix builder's Add to queue chip
//   "Tag added to the queue: {n}"             the tag card's Add to queue chip
//   "Woven playlists added to the queue: {n}" the weave card, which painted the count before the guard on the same line
//
// Each panel is reached through its own card and its own controls, with lists seeded in the stores the app reads at boot.
// Nothing here sets app state the app never sets. The refusal is forced the way a full device forces it: setItem throws
// for the library key and nothing else changes.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, c, boot }) => {
  await c.addInitScript(() => {
    try {
      if (!localStorage.getItem('vp-library.v1')) {
        localStorage.setItem('vp-library.v1', JSON.stringify({
          hist: [
            { id: 'bbbbbbbbbbb', title: 'Fav row', dur: 600, done: true },
            { id: 'ccccccccccc', title: 'Later row', dur: 600, done: true }
          ],
          favs: [{ id: 'bbbbbbbbbbb', title: 'Fav row' }],
          queue: [], later: [{ id: 'ccccccccccc', title: 'Later row' }]
        }));
      }
      if (!localStorage.getItem('vp-playlists.v1')) {
        localStorage.setItem('vp-playlists.v1', JSON.stringify([
          { name: 'P1', items: [{ id: 'hhhhhhhhhhh', title: 'H' }] },
          { name: 'P2', items: [{ id: 'iiiiiiiiiii', title: 'I' }] },
          { name: 'P3', items: [{ id: 'jjjjjjjjjjj', title: 'J' }] },
          { name: 'P4', items: [{ id: 'kkkkkkkkkkk', title: 'K' }] }
        ]));
      }
      if (!localStorage.getItem('vp-tags.v1')) {
        localStorage.setItem('vp-tags.v1', JSON.stringify({ ddddddddddd: ['work'], eeeeeeeeeee: ['home'] }));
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
  const text = (sel) => p.evaluate((s) => {
    const el = document.querySelector(s);
    return el ? el.textContent.replace(/\s+/g, ' ').trim() : '';
  }, sel);

  const lies = [];
  const check = (label, fn) => { try { fn(); } catch (e) { lies.push(label + ': ' + (e.message || e)); } };

  // ---- the tag card: the chip says its count through say(), which writes #tgMsg
  await p.locator('#tagsCard summary').click();
  const tagChip = (name) => p.locator('#tgChips button', { hasText: name }).first();
  await tagChip('work').click();
  await p.locator('#tgAct button', { hasText: 'Add to queue' }).first().click();
  await p.waitForTimeout(400);
  const tagHealthy = await text('#tgMsg');
  assert.match(tagHealthy, /Tag added to the queue: 1/, 'with storage healthy the tag chip counts the row it queued; it said ' + JSON.stringify(tagHealthy));

  await tagChip('home').click();
  await refuse(['vp-library.v1']);
  await p.locator('#tgAct button', { hasText: 'Add to queue' }).first().click();
  await p.waitForTimeout(400);
  const tagRefused = await text('#tgMsg');
  check('the tag chip', () => {
    assert.doesNotMatch(tagRefused, /Tag added to the queue/, 'a refused tag add is reported as queued; it said ' + JSON.stringify(tagRefused));
    assert.match(tagRefused, /Could not save/, 'and it does not say the write was refused; it said ' + JSON.stringify(tagRefused));
  });
  await heal();

  // ---- the mix builder: select one source at a time so each half has a row the queue does not already hold
  await p.locator('#mixCard summary').click();
  const src = (label) => p.locator('#mxSrc label', { hasText: label }).locator('input');
  const mixAdd = () => p.locator('#mxAct button', { hasText: 'Add to queue' }).first().click();
  await p.locator('#mxSkip').uncheck();
  await src('Watch later').uncheck();
  await p.waitForTimeout(300);
  await mixAdd();
  await p.waitForTimeout(400);
  const mixHealthy = await text('#mxMsg');
  assert.match(mixHealthy, /Mix added to the queue: 1/, 'with storage healthy the mix chip counts the row it queued; it said ' + JSON.stringify(mixHealthy));

  await src('Favourites').uncheck();
  await src('Watch later').check();
  await p.waitForTimeout(300);
  await refuse(['vp-library.v1']);
  await mixAdd();
  await p.waitForTimeout(400);
  const mixRefused = await text('#mxMsg');
  check('the mix chip', () => {
    assert.doesNotMatch(mixRefused, /Mix added to the queue/, 'a refused mix add is reported as queued; it said ' + JSON.stringify(mixRefused));
    assert.match(mixRefused, /Could not save/, 'and it does not say the write was refused; it said ' + JSON.stringify(mixRefused));
  });
  await heal();

  // ---- the weave card: two playlists in, then the chip
  await p.locator('#weaveCard summary').click();
  const pick = async (i, name) => { await p.selectOption('#wvSel' + i, name); await p.waitForTimeout(300); };
  const weaveAdd = () => p.locator('#wvAct button', { hasText: 'Add to queue' }).first().click();
  await pick(0, 'P1');
  await pick(1, 'P2');
  await weaveAdd();
  await p.waitForTimeout(400);
  const wvHealthy = await text('#wvMsg');
  assert.match(wvHealthy, /Woven playlists added to the queue: 2/, 'with storage healthy the weave chip counts the rows it queued; it said ' + JSON.stringify(wvHealthy));

  await pick(0, 'P3');
  await pick(1, 'P4');
  await refuse(['vp-library.v1']);
  await weaveAdd();
  await p.waitForTimeout(400);
  const wvRefused = await text('#wvMsg');
  check('the weave chip', () => {
    assert.doesNotMatch(wvRefused, /Woven playlists added to the queue/, 'a refused weave add is reported as queued; it said ' + JSON.stringify(wvRefused));
    assert.match(wvRefused, /Could not save/, 'and it does not say the write was refused; it said ' + JSON.stringify(wvRefused));
  });
  await heal();

  // The store really did refuse: the queue holds the two rows the healthy halves queued, and nothing from the refusals.
  const queued = await p.evaluate(() => {
    try { return (JSON.parse(localStorage.getItem('vp-library.v1')).queue || []).map((x) => x.id); } catch (e) { return null; }
  });
  assert.deepEqual(queued, ['ddddddddddd', 'bbbbbbbbbbb', 'hhhhhhhhhhh', 'iiiiiiiiiii'],
    'the device queue holds exactly what the healthy halves saved, so all three refusals were real; it held ' + JSON.stringify(queued));

  assert.deepEqual(lies, [], lies.length + ' queue sentence(s) claim a write the device refused:\n  ' + lies.join('\n  '));
  console.log('PASS the three queue sentences say what reached the device: healthy controls claim the write, refused ones say it failed');
}).catch((e) => { console.error(e.message || e); process.exitCode = 1; });
