// Removing every row from a collection draft and pressing Save answered "Fix invalid or duplicate links
// before saving." - there were no invalid links and no duplicates; the draft was simply empty. The wrong
// reason sends the person hunting through links that are fine. An empty draft now says it is empty and
// names both ways out: add a link, or discard the draft to keep the saved collection. Round 8423.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors }) => {
  await p.evaluate(() => {
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' }));
    localStorage.setItem('vp-media-shelf346.v1', JSON.stringify([
      { name: 'First link', url: 'https://example.com/a.mp4' },
      { name: 'Second link', url: 'https://example.com/b.mp3' }
    ]));
  });
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325);
  await p.waitForTimeout(700);

  const msg = () => p.evaluate(() => (document.getElementById('mediaEditorMsg349') || {}).textContent || '');
  const stored = () => p.evaluate(() => localStorage.getItem('vp-media-collections349.v1'));

  await p.evaluate(() => {
    document.getElementById('mediaCollections349').open = true;
    document.getElementById('mediaCollectionName349').value = 'Trip';
    const sel = document.getElementById('mediaCollectionSource349');
    sel.value = 'saved'; sel.dispatchEvent(new Event('change', { bubbles: true }));
    document.getElementById('mediaCollectionSave349').click();
  });
  await p.waitForTimeout(300);
  assert.match(await p.evaluate(() => (document.getElementById('mediaCollectionMsg349') || {}).textContent || ''), /Collection saved/, 'the collection was saved to edit');
  const before = await stored();

  await p.evaluate(() => {
    const edit = [...document.querySelectorAll('#mediaCollectionRows349 button')].find((b) => /Edit collection/i.test(b.textContent || ''));
    edit.click();
  });
  await p.waitForTimeout(300);
  assert.equal(await p.evaluate(() => document.querySelectorAll('#mediaEditorRows349 li').length), 2, 'the draft holds both links');

  // Empty the draft and save.
  await p.evaluate(() => {
    for (let k = 0; k < 2; k++) {
      const row = document.querySelector('#mediaEditorRows349 li');
      const rm = row && [...row.querySelectorAll('button')].find((b) => /Remove/i.test(b.textContent || ''));
      if (rm) rm.click();
    }
    document.getElementById('mediaEditorSave349').click();
  });
  await p.waitForTimeout(300);
  const said = await msg();
  assert.doesNotMatch(said, /Fix invalid or duplicate links/, 'an empty draft does not blame the links: ' + JSON.stringify(said));
  assert.match(said, /needs at least one link/, 'it says the draft has no links: ' + JSON.stringify(said));
  assert.match(said, /discard the draft/, 'and names the way back to the saved collection: ' + JSON.stringify(said));
  assert.equal(await stored(), before, 'and the saved collection is untouched: ' + JSON.stringify(await stored()));

  // A link added back saves normally, so the empty case is not a blanket refusal.
  await p.evaluate(() => { document.getElementById('mediaEditorAdd349').click(); });
  await p.waitForTimeout(200);
  await p.evaluate(() => {
    const inputs = [...document.querySelectorAll('#mediaEditorRows349 li input')];
    inputs[0].value = 'Back again';
    inputs[0].dispatchEvent(new Event('input', { bubbles: true }));
    inputs[1].value = 'https://example.com/c.mp4';
    inputs[1].dispatchEvent(new Event('input', { bubbles: true }));
    document.getElementById('mediaEditorSave349').click();
  });
  await p.waitForTimeout(300);
  assert.match(await msg(), /Collection changes saved/, 'a draft with a valid link still saves (' + await msg() + ')');
  assert.match(await stored(), /c\.mp4/, 'and the link is in the saved collection');

  assert.deepEqual(errors, []);
  console.log('PASS an empty collection draft says it is empty, keeps the saved collection, and saves again once a link is back');
}).catch((e) => { console.error(e); process.exitCode = 1; });
