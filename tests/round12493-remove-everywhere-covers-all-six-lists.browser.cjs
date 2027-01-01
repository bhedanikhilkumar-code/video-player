// Run with: node tests/round12493-remove-everywhere-covers-all-six-lists.browser.cjs
//
// Round 12493 (lane 11, the "everywhere" controls). The Find dead videos card offers one chip per dead row: "Remove
// everywhere". Its row described the video by three lists - favourites, Watch later and the playlists - and the chip took it
// out of those three, so a dead video in the queue, in recently watched or on the archived shelf was described as being in one
// place when it was in four, and stayed in the rest while the note said "Removed everywhere".
//
// This guard holds both halves: the row names every list the video is in, and the chip takes it out of all of them, with the
// shelf's row going through the archive module's own take/put and coming back with its place on Undo.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors }) => {
  await p.evaluate(() => {
    localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [{ id: 'dead0000001', title: 'Dead One' }],
      favs: [{ id: 'dead0000001', title: 'Dead One' }],
      later: [], hist: [{ id: 'dead0000001', title: 'Dead One' }]
    }));
    localStorage.setItem('vp-archive388.v1', JSON.stringify([{ id: 'keep0000002', title: 'Kept' }, { id: 'dead0000001', title: 'Dead One' }]));
  });
  await p.reload({ waitUntil: 'load' });
  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
  await p.waitForTimeout(900);

  await p.evaluate(() => { window.fetch = async () => ({ ok: false, status: 404, json: async () => ({}) }); });
  await p.click('#deadChkBtn328');
  await p.waitForTimeout(2000);

  const rowText = await p.locator('#deadChkList328 li').first().innerText();
  for (const name of [/Queue|कतार|કતાર/, /Recently watched|हाल में देखे|તાજેતરમાં જોયેલા/, /Archived|संग्रहीत|સંગ્રહિત/, /Favourites/]) {
    assert.ok(name.test(rowText), 'the row names every list the video is in: ' + JSON.stringify(rowText));
  }

  const chip = p.locator('#deadChkList328 .chip, #deadChkList328 button').filter({ hasText: /everywhere|हर जगह|બધ્ધેથી/i }).first();
  assert.ok(await chip.count(), 'the row offers its Remove everywhere chip');
  await chip.click();
  await p.waitForTimeout(1200);

  const read = () => p.evaluate(() => {
    const lib = JSON.parse(localStorage.getItem('vp-library.v1') || '{}');
    const arch = JSON.parse(localStorage.getItem('vp-archive388.v1') || '[]');
    const has = (l) => (l || []).some((x) => x && x.id === 'dead0000001');
    return { favs: has(lib.favs), queue: has(lib.queue), hist: has(lib.hist), arch: has(arch), archOrder: (arch || []).map((r) => r && r.id) };
  });

  const gone = await read();
  assert.equal(gone.favs, false, 'the favourite copy goes: ' + JSON.stringify(gone));
  assert.equal(gone.queue, false, 'the queue copy goes: ' + JSON.stringify(gone));
  assert.equal(gone.hist, false, 'the recently watched copy goes: ' + JSON.stringify(gone));
  assert.equal(gone.arch, false, 'the archived copy goes through the shelf own helper: ' + JSON.stringify(gone));

  const undo = p.locator('#vpToast .vp-undo').first();
  assert.ok(await undo.count(), 'the note carries its Undo');
  await undo.click();
  await p.waitForTimeout(1500);

  const back = await read();
  assert.equal(back.favs, true, 'the Undo puts the favourite back: ' + JSON.stringify(back));
  assert.equal(back.queue, true, 'and the queue row: ' + JSON.stringify(back));
  assert.equal(back.hist, true, 'and the recently watched row: ' + JSON.stringify(back));
  assert.equal(back.arch, true, 'and the shelf row: ' + JSON.stringify(back));
  assert.deepEqual(back.archOrder, ['keep0000002', 'dead0000001'], 'the shelf row comes back in its own place, not on top: ' + JSON.stringify(back.archOrder));

  assert.deepEqual(errors, []);
  console.log('round12493: Remove everywhere covers all six lists and the Undo puts every one of them back');
}).catch((e) => { console.error('FAIL ' + String(e.message || e).split('\n')[0]); process.exit(1); });
