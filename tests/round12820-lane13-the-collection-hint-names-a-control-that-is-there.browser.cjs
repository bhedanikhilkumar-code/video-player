// Run with: node tests/round12820-lane13-the-collection-hint-names-a-control-that-is-there.test.cjs
//
// Round 12820 (lane 13): the media collection editor's hint said "Choose Edit collection on a saved collection" in a state
// where there is no saved collection - so the control it names does not exist anywhere on the page, and the person reading
// it is told to choose something that is not there. Measured on the tip: with nothing saved, no control called Edit
// collection exists; with one saved, the control appears and the sentence is true.
//
// The hint now names the control only when the control is there, and the empty state says what to do first.
const assert = require('node:assert/strict');
process.chdir(require('node:path').join(__dirname, '..'));

require('./round538-harness.cjs')(async ({ p, boot }) => {
  const thrown = [];
  p.on('pageerror', (e) => thrown.push(String(e.message).split('\n')[0].slice(0, 160)));
  await p.setViewportSize({ width: 1280, height: 900 });
  await boot();
  await p.waitForTimeout(1500);

  const state = () => p.evaluate(() => {
    const vis = (e) => !!(e && !e.hidden && e.getBoundingClientRect().height > 0);
    const label = (e) => (e.textContent || '').replace(/\s+/g, ' ').trim();
    const box = document.getElementById('mediaEditor349');
    if (box) box.open = true;
    const hint = document.getElementById('mediaEditorHint349');
    return {
      hint: hint ? label(hint) : '',
      editControls: [...document.querySelectorAll('button, [role=button]')].filter((e) => vis(e) && /^edit collection$/i.test(label(e))).length,
      saved: Object.keys(localStorage).filter((k) => /media-collections/i.test(k)).length,
    };
  });

  const empty = await state();
  assert.equal(empty.saved, 0, 'premise: nothing is saved yet');
  assert.equal(empty.editControls, 0, 'premise: and there is no Edit collection control on the page');
  // The control may be named after the instruction to save one - "save ... first, then choose Edit collection on it" is
  // honest, because it tells the person how to make the control exist. What it must not do is open with the instruction
  // to choose something that is not there.
  assert.ok(!/^choose edit collection/i.test(empty.hint), 'the hint does not open by telling a person to choose a control that is not there: ' + empty.hint);
  assert.match(empty.hint, /save your media queue as a collection first/i, 'it says what to do first instead: ' + empty.hint);

  // One saved collection: now the control exists, and the hint may name it.
  await p.evaluate(() => localStorage.setItem('vp-media-collections349.v1', JSON.stringify([{ id: 'c1', name: 'Test collection', items: [{ name: 'a', url: 'https://example.com/a.mp4' }] }])));
  await p.reload({ waitUntil: 'load' });
  await p.waitForTimeout(1500);
  const saved = await state();
  assert.equal(saved.editControls, 1, 'premise: with a collection saved the Edit collection control is there');
  assert.match(saved.hint, /choose edit collection/i, 'and the hint names it, which is true now: ' + saved.hint);

  assert.deepEqual(thrown, [], 'the page threw nothing: ' + thrown.join(' | '));
  console.log('PASS the collection hint names Edit collection only when that control exists, and says what to do first when it does not.');
}).catch((e) => { console.error(e); process.exitCode = 1; });
