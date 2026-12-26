// Save picked to Watch later had no Undo, while its sibling Favourite picked has one - a mis-tap pushed every picked
// queue row into Watch later with no way back short of removing each row by hand.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.setItem('vp-library.v1', JSON.stringify({
      qcur: null, hist: [], favs: [], later: [],
      queue: [{ id: 'pku00000001', title: 'One' }, { id: 'pku00000002', title: 'Two' }]
    }));
  });
  await boot();
  const out = await p.evaluate(async () => {
    const all = document.getElementById('qPickAllBtn');
    const park = document.getElementById('qPickLaterBtn');
    if (!all || !park) return { why: 'no Pick all or Save picked chip' };
    all.click();
    await new Promise(r => setTimeout(r, 200));
    park.click();
    await new Promise(r => setTimeout(r, 400));
    const afterSave = (JSON.parse(localStorage.getItem('vp-library.v1') || '{}').later || []).length;
    const undo = document.querySelector('#vpToast .vp-undo');
    if (!undo) return { why: 'no Undo in the toast after saving', afterSave };
    undo.click();
    await new Promise(r => setTimeout(r, 400));
    return { afterSave, afterUndo: (JSON.parse(localStorage.getItem('vp-library.v1') || '{}').later || []).length };
  });
  assert.ok(!out.why, out.why + ' ' + JSON.stringify(out));
  assert.equal(out.afterSave, 2, 'both picked rows were saved: ' + out.afterSave);
  assert.equal(out.afterUndo, 0, 'Undo takes them back out: ' + out.afterUndo);
  assert.deepEqual(errors, []);
  console.log('PASS Save picked to Watch later can be undone');
}).catch(e => { console.error(e); process.exitCode = 1; });
