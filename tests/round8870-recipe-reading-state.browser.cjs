// Hold the second file's read open to check the real review and its controls
// before the browser can paint a completed import.
const assert = require('node:assert/strict');
require('./round445-harness.cjs')(async ({ p, pick, files }) => {
  await pick([files[0]]);
  const box = p.locator('#localExchange276');
  await box.locator('summary').click();
  const status = box.locator('#recipeStatus276');
  const restore = box.locator('#recipeApply276');
  const locate = box.locator('#recipeLocate276');
  const review = box.locator('#recipeReview276 li');
  const makeRecipe = item => ({ name: 'recipe.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({
    format: 'vp-local-playlist', version: 1, files: [{ name: item.name, size: item.buffer.length }], index: 0, position: 0
  })) });
  async function load(item) { await box.locator('#recipeJSON276').setInputFiles(makeRecipe(item)); }
  await load(files[0]);
  await p.waitForFunction(() => !document.getElementById('recipeLocate276').disabled);
  await box.locator('#recipeMedia276').setInputFiles([files[0]]);
  assert.deepEqual(await review.allTextContents(), ['Matched: Opening.mp4']);
  assert.equal(await restore.isEnabled(), true);
  await p.evaluate(() => {
    const read = Blob.prototype.text;
    Blob.prototype.text = function () {
      if (!(this instanceof File) || this.name !== 'recipe.json') return read.call(this);
      return new Promise(resolve => { window.releaseRecipe8870 = () => resolve(read.call(this)); });
    };
  });
  await load(files[1]);
  await p.waitForFunction(() => !!window.releaseRecipe8870);
  assert.equal(await restore.isVisible(), true);
  assert.equal(await locate.isVisible(), true);
  assert.equal(await restore.isDisabled(), true, 'Restore is visibly disabled while the new recipe reads');
  assert.equal(await locate.isDisabled(), true);
  assert.equal(await status.textContent(), 'Reading playlist recipe.');
  assert.equal(await review.count(), 0, 'the previous review is no longer on screen');
  await p.evaluate(() => window.releaseRecipe8870());
  await p.waitForFunction(() => !document.getElementById('recipeLocate276').disabled);
  assert.equal(await status.textContent(), 'Recipe ready. Locate the media files.');
  assert.equal(await restore.isDisabled(), true, 'the new recipe needs its own media match');
  await box.locator('#recipeMedia276').setInputFiles([files[1]]);
  assert.deepEqual(await review.allTextContents(), ['Matched: Middle.mp4']);
  assert.equal(await restore.isEnabled(), true);
  console.log('PASS the old review clears during a recipe read and only new matches enable Restore');
}).catch(error => { console.error(error); process.exitCode = 1; });
