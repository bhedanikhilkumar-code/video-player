// Each saved collection carries an expandable "Preview collection links" that lists every link as
// "name · host", with "Links in collection: {n}" beside it. This drives it: the lines match the saved
// links, the count matches, and after a link is added through Edit collection the preview follows rather
// than showing the collection as it was. Round 8427.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors }) => {
  await p.evaluate(() => {
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' }));
    localStorage.setItem('vp-media-shelf346.v1', JSON.stringify([
      { name: 'A one', url: 'https://example.com/a.mp4' },
      { name: 'B two', url: 'https://cdn.example.org/b.mp3' }
    ]));
  });
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325);
  await p.waitForTimeout(700);

  const preview = () => p.evaluate(() => {
    const row = document.querySelector('#mediaCollectionRows349 li');
    const det = row && row.querySelector('details');
    if (det) det.open = true;
    return {
      summary: det ? det.querySelector('summary').textContent.trim() : null,
      lines: det ? [...det.querySelectorAll('li')].map((l) => l.textContent.trim()) : [],
      count: row ? (row.textContent.match(/Links in collection: \d+/) || [null])[0] : null
    };
  });

  await p.evaluate(() => {
    document.getElementById('mediaCollections349').open = true;
    document.getElementById('mediaCollectionName349').value = 'Trip';
    const sel = document.getElementById('mediaCollectionSource349');
    sel.value = 'saved'; sel.dispatchEvent(new Event('change', { bubbles: true }));
    document.getElementById('mediaCollectionSave349').click();
  });
  await p.waitForTimeout(300);

  const before = await preview();
  assert.equal(before.summary, 'Preview collection links', 'the collection carries a preview (' + JSON.stringify(before) + ')');
  assert.deepEqual(before.lines, ['A one · example.com', 'B two · cdn.example.org'], 'it lists each link with the name it was saved under and where it points: ' + JSON.stringify(before.lines));
  assert.equal(before.count, 'Links in collection: 2', 'and says how many links the collection holds: ' + JSON.stringify(before.count));

  // A link added through Edit collection shows up in the preview, so it is not a copy taken once.
  await p.evaluate(() => {
    const row = document.querySelector('#mediaCollectionRows349 li');
    const edit = [...row.querySelectorAll('button')].find((b) => /Edit collection/i.test(b.textContent || ''));
    edit.click();
  });
  await p.waitForTimeout(250);
  await p.evaluate(() => {
    document.getElementById('mediaEditorAdd349').click();
  });
  await p.waitForTimeout(150);
  await p.evaluate(() => {
    const row = [...document.querySelectorAll('#mediaEditorRows349 li')].pop();
    const inputs = [...row.querySelectorAll('input')];
    inputs[0].value = 'C three'; inputs[0].dispatchEvent(new Event('input', { bubbles: true }));
    inputs[1].value = 'https://third.example.net/c.webm'; inputs[1].dispatchEvent(new Event('input', { bubbles: true }));
    document.getElementById('mediaEditorSave349').click();
  });
  await p.waitForTimeout(300);
  const after = await preview();
  assert.equal(after.lines.length, 3, 'the preview follows an added link (' + JSON.stringify(after.lines) + ')');
  assert.equal(after.lines[2], 'C three · third.example.net', 'and names it the same way (' + JSON.stringify(after.lines[2]) + ')');
  assert.equal(after.count, 'Links in collection: 3', 'the count follows too (' + JSON.stringify(after.count) + ')');

  assert.deepEqual(errors, []);
  console.log('PASS the collection preview lists every link with its name and host, counts them, and follows an edit');
}).catch((e) => { console.error(e); process.exitCode = 1; });
