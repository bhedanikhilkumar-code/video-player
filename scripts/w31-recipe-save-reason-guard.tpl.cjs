/* ROUNDMARK (w31): the save chip names the reasons that can actually stop it.
   The local playlist exchange refuses a save with one sentence naming three rules - at most 500 files, names up to 500
   characters, and the recipe at 1 MB or less. On the save path the third rule cannot be the one that fired: measured at
   390x844 with the largest playlist the app allows (500 files, every name 499 characters, the longest the recipe takes),
   the JSON the chip would write is 292,563 bytes, 756 KB below the 1,048,576-byte check. A person whose 501-file playlist
   is refused is told to keep the file under a limit that was never in question, and may shorten 500 names for nothing.

   Three measurements, in this order, because the premise is the first one:
     1. the largest playlist the app allows saves, and its bytes are under the limit - so the byte clause cannot fire here
     2. a 501-file playlist is refused, and the sentence it is refused with does not promise a byte limit
     3. a file over the limit is still refused by the open path, with the sentence that does name it
   The third is the control: the byte limit belongs where it can fire, and this round must not remove it there. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const LIMIT = 1048576;
const OLD = 'This playlist cannot be saved as a recipe. Use at most 500 files, with names up to 500 characters, and keep the recipe at 1 MB or less.';
const NEW = 'This playlist cannot be saved as a recipe. Use at most 500 files, with names up to 500 characters.';
const OPEN = 'Invalid playlist recipe. Use a recipe saved by this app (maximum 1 MB, 500 files).';

require('./round538-harness.cjs')(async ({ p, errors }) => {
  await p.evaluate(() => { document.querySelectorAll('details').forEach((d) => { d.open = true; }); });
  const status = () => p.evaluate(() => (document.getElementById('recipeStatus276') || {}).textContent || '');
  const pick = async (files) => {
    await p.evaluate(() => { const f = document.getElementById('lpFile'); f.value = ''; });
    await p.setInputFiles('#lpFile', files);
    await p.waitForFunction((n) => (document.getElementById('lpPickName') || {}).textContent === n + ' files chosen', files.length, { timeout: 40000 });
  };

  // 1. the largest playlist the app allows: 500 files, every name 499 characters
  const longName = (i) => 'c' + String(i).padStart(4, '0') + '-' + 'x'.repeat(489) + '.mp4';
  assert.equal(longName(0).length, 499, 'the fixture names are the longest the recipe accepts');
  await pick(Array.from({ length: 500 }, (_, i) => ({ name: longName(i), mimeType: 'video/mp4', buffer: Buffer.alloc(64 + i, 1) })));
  const planBytes = await p.evaluate(() => { const plan = window.vpLocalPlan276(); return JSON.stringify(plan, null, 2).length; });
  assert.ok(planBytes < LIMIT, 'the largest playlist the app allows is ' + planBytes + ' bytes, which is not under the ' + LIMIT + '-byte limit, so the byte clause can fire here after all');
  const dl = p.waitForEvent('download', { timeout: 30000 }).catch(() => null);
  await p.click('#recipeSave276');
  const d = await dl;
  const savedLine = await status();
  assert.ok(d, 'the largest playlist the app allows did not save at all: ' + JSON.stringify(savedLine));
  assert.equal(fs.statSync(await d.path()).size, planBytes, 'the saved recipe is not the size the plan says');
  assert.ok(savedLine.indexOf('Recipe saved') >= 0, 'the save does not say it saved: ' + JSON.stringify(savedLine));

  // 2. 501 files: refused, and the sentence does not promise a byte limit it never checked
  await pick(Array.from({ length: 501 }, (_, i) => ({ name: 'c' + String(i).padStart(4, '0') + '.mp4', mimeType: 'video/mp4', buffer: Buffer.alloc(32 + i, 1) })));
  await p.click('#recipeSave276');
  await p.waitForTimeout(600);
  const refused = await status();
  assert.ok(refused.indexOf(NEW) >= 0, 'a 501-file playlist is not refused with the reason that applies: ' + JSON.stringify(refused));
  assert.ok(refused.indexOf('1 MB') < 0, 'the refusal still names the 1 MB limit, which the save path cannot check: ' + JSON.stringify(refused));
  assert.ok(refused.indexOf(OLD) < 0, 'the old three-rule sentence is still there: ' + JSON.stringify(refused));

  // 3. the control: the open path still refuses a file over the limit, and names it
  await p.locator('#recipeJSON276').setInputFiles({ name: 'too-big.json', mimeType: 'application/json', buffer: Buffer.alloc(LIMIT + 1024, 32) });
  await p.waitForFunction((want) => (document.getElementById('recipeStatus276') || {}).textContent === want, OPEN, { timeout: 20000 });
  assert.equal(await status(), OPEN, 'the open path no longer refuses an oversized file with the sentence that names the limit');
  assert.deepEqual(errors, []);
  console.log('PASS the save chip names the reasons that can fire (' + planBytes + ' bytes at the 500-file maximum), and the open path still names the 1 MB limit');
}).catch((e) => { console.error(e); process.exitCode = 1; });
