// Round 8903 (w6): importing a file that is not a restore point said "This file is not a restore point." and stopped there,
// which tells a person what is wrong but not what to do. Driven on main: a junk file and a JSON with the wrong shape both
// give that sentence. It now names the two controls in this card that produce a file the import accepts.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, openSource }) => {
  await openSource();
  const run = async (name, text) => {
    await p.locator('#rpImportFile483').setInputFiles({ name, mimeType: 'application/json', buffer: Buffer.from(text) });
    await p.waitForTimeout(500);
    return p.evaluate(() => document.getElementById('rpMsg').textContent);
  };
  await p.evaluate(() => { localStorage.removeItem('vp-restorepoints.v1'); });

  const junk = await run('junk.json', 'not json at all');
  assert.equal(junk, 'This file is not a restore point. Choose a file this app saved with Save all points as file, or Save point as file.', 'a junk file names what to pick instead: ' + junk);

  const wrong = await run('other.json', JSON.stringify({ something: [1, 2, 3] }));
  assert.equal(wrong, junk, 'a file of the wrong shape gets the same sentence: ' + wrong);

  // the two controls the sentence names are in this card
  const controls = await p.evaluate(() => ({
    all: (document.getElementById('rpExportAll484') || {}).textContent || '',
    save: (document.getElementById('rpSave') || {}).textContent || '',
  }));
  assert.match(controls.all, /Save all points as file/, 'the export chip is named as the sentence says: ' + controls.all);
  assert.match(controls.save, /Save a restore point now/, 'and the save chip is there beside it: ' + controls.save);
  console.log('Round 8903: a refused import names the two controls that make a file it will take');
});
