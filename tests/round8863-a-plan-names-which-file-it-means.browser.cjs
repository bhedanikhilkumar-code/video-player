// Round 8863: a saved local playlist named each file by its name and its byte size, while the app identifies a file by
// its name, its size and when it was last changed. Two files that share a name and a size are two different files - the
// same fact round 7543 fixed for resume positions - so a plan saved for one of them could never be restored: both
// picked files matched, so neither did, and the person was told to locate media they had just picked.
//
// This test picks both copies and loads a plan that names one of them by the whole key. The plan must match exactly one
// file - the copy it was saved for - and applying it must restore that file, which the player records as the file's
// own last-modified time. On the old rule both copies match, so nothing is matched at all and the plan cannot be
// applied.
const assert = require('node:assert/strict'), fs = require('node:fs'), os = require('node:os'), path = require('node:path'), cp = require('node:child_process');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const D = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-8863-'));
  const mk = (dir, name, secs, freq) => { const f = path.join(dir, name); cp.execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-f', 'lavfi', '-i', 'testsrc2=size=160x90:rate=15', '-t', String(secs), '-f', 'lavfi', '-i', 'sine=frequency=' + freq, '-t', String(secs), '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '40', '-c:a', 'aac', '-movflags', '+faststart', '-y', f]); return f; };
  const first = mk(D, 'same.mp4', 6, 440);
  const otherDir = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-8863-b-'));
  const copy = path.join(otherDir, 'same.mp4');
  fs.copyFileSync(first, copy);
  // Same name, same bytes, different file: only the last-modified time tells them apart.
  fs.utimesSync(first, 1600000000, 1600000000);
  fs.utimesSync(copy, 1700000000, 1700000000);
  const size = fs.statSync(copy).size;
  const copyModified = fs.statSync(copy).mtimeMs;
  assert.equal(fs.statSync(first).size, size, 'the two copies really share a name and a size');

  const plan = { format: 'vp-local-playlist', version: 1, files: [{ name: 'same.mp4', size: size, lastModified: copyModified }], index: 0, position: 0 };
  const planPath = path.join(D, 'plan.json');
  fs.writeFileSync(planPath, JSON.stringify(plan));

  await boot();
  // A file is picked first, the way a person reaches this box: the queue panel holds the exchange, so it is on screen
  // only once the queue has something in it. The plan then replaces that list, which is the act under test.
  await p.setInputFiles('#lpFile', [first]);
  await p.waitForTimeout(1200);
  await p.evaluate(() => { const box = document.getElementById('localExchange276'); if (box) box.open = true; });

  await p.setInputFiles('#recipeJSON276', planPath);
  await p.waitForTimeout(600);
  const loaded = await p.evaluate(() => (document.getElementById('recipeStatus276') || {}).textContent || '');
  assert.match(loaded, /Recipe ready/, 'the plan loads (' + loaded + ')');

  await p.setInputFiles('#recipeMedia276', [first, copy]);
  await p.waitForTimeout(800);
  const review = await p.evaluate(() => ({
    list: (document.getElementById('recipeReview276') || {}).textContent || '',
    status: (document.getElementById('recipeStatus276') || {}).textContent || '',
    apply: !!(document.getElementById('recipeApply276') || {}).disabled === false
  }));
  assert.match(review.list, /Matched: same\.mp4/, 'the plan matches the copy it was saved for, not both copies (' + review.list + ')');
  assert.doesNotMatch(review.list, /Missing or ambiguous/, 'and it is not called ambiguous (' + review.list + ')');
  assert.equal(review.apply, true, 'so the plan can be applied (' + review.status + ')');

  await p.click('#recipeApply276');
  await p.waitForTimeout(1800);
  const restored = await p.evaluate(() => {
    const v = document.getElementById('lpVideo');
    return { rows: document.querySelectorAll('#lpQueue li').length, modified: v.dataset.fileModified7544 || '', name: v.dataset.fileName276 || '' };
  });
  assert.equal(restored.rows, 1, 'the plan restores one file (' + restored.rows + ')');
  assert.equal(restored.name, 'same.mp4', 'and it is the named file (' + restored.name + ')');
  assert.equal(restored.modified, String(copyModified), 'the copy the plan was saved for, not the other one (' + restored.modified + ' vs ' + copyModified + ')');

  // A plan saved before this round carries no last-modified, and must still match on the name and the size it recorded.
  const older = { format: 'vp-local-playlist', version: 1, files: [{ name: 'same.mp4', size: size }], index: 0, position: 0 };
  const olderPath = path.join(D, 'older.json');
  fs.writeFileSync(olderPath, JSON.stringify(older));
  await p.setInputFiles('#recipeJSON276', olderPath);
  await p.waitForTimeout(500);
  await p.setInputFiles('#recipeMedia276', [first]);
  await p.waitForTimeout(700);
  const oldReview = await p.evaluate(() => (document.getElementById('recipeReview276') || {}).textContent || '');
  assert.match(oldReview, /Matched: same\.mp4/, 'an older plan still matches on the name and the size it recorded (' + oldReview + ')');

  // The file was copied to another drive since the plan was written: its time changed, its name and its size did not.
  // One file with that name and size still matches, which is what it matched on before this round.
  const moved = { format: 'vp-local-playlist', version: 1, files: [{ name: 'same.mp4', size: size, lastModified: 1650000000000 }], index: 0, position: 0 };
  const movedPath = path.join(D, 'moved.json');
  fs.writeFileSync(movedPath, JSON.stringify(moved));
  await p.setInputFiles('#recipeJSON276', movedPath);
  await p.waitForTimeout(500);
  await p.setInputFiles('#recipeMedia276', [copy]);
  await p.waitForTimeout(700);
  const movedReview = await p.evaluate(() => (document.getElementById('recipeReview276') || {}).textContent || '');
  assert.match(movedReview, /Matched: same\.mp4/, 'a file whose time changed since the plan was saved still matches on its name and its size (' + movedReview + ')');

  // Two files with that name and that size, and a recorded time that matches neither: the plan cannot say which one it
  // means, so it refuses rather than guessing - the same answer it gives today, and the honest one.
  await p.setInputFiles('#recipeJSON276', movedPath);
  await p.waitForTimeout(500);
  await p.setInputFiles('#recipeMedia276', [first, copy]);
  await p.waitForTimeout(700);
  const ambiguous = await p.evaluate(() => (document.getElementById('recipeReview276') || {}).textContent || '');
  assert.match(ambiguous, /Missing or ambiguous/, 'with two candidates and a time that matches neither, the plan refuses (' + ambiguous + ')');

  assert.deepEqual(errors, []);
  console.log('PASS a saved playlist names one of two same-named same-sized files, an older plan still matches, and a moved file is not called missing');
}).catch(e => { console.error(e); process.exitCode = 1; });
