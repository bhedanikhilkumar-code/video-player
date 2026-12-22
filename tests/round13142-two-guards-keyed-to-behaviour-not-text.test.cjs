// GUARD-BUDGET: 40 s - it runs four node guards against copies of the tree, and the copies are a page, its bundles and
// land.py
// Round 13142 (w16): two guards that were red on main for what they said rather than what they measured.
//
// 10808 said dir="auto" is only for a form field, while its own header says it belongs on a name: two elements that hold a
// name outside a form were red. 8521 grepped acquire_lock for the literal own_corpse(holder, lane), and a later round
// extracted that call into a helper - the behaviour was untouched and the guard went red on the call's text.
//
// This proves both repairs from the outside: each repaired guard passes on the tree as it stands, and each still fails when
// the behaviour it describes is taken away. A guard that passes on everything is worse than a stale one.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const root = path.join(__dirname, '..');
const G10808 = 'round10808-auto-direction-holds-a-name.test.cjs';
const G8521 = 'round8521-a-lane-reclaims-its-own-dead-lock.test.cjs';

function copyTree(mutate) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'r1342-'));
  fs.mkdirSync(path.join(dir, 'tests'), { recursive: true });
  fs.mkdirSync(path.join(dir, 'scripts'), { recursive: true });
  fs.copyFileSync(path.join(root, 'index.html'), path.join(dir, 'index.html'));
  for (const f of fs.readdirSync(root)) {
    if (/^app-\d\.[0-9a-f]+\.js$/.test(f)) fs.copyFileSync(path.join(root, f), path.join(dir, f));
  }
  fs.copyFileSync(path.join(root, 'scripts', 'land.py'), path.join(dir, 'scripts', 'land.py'));
  for (const g of ['page-source.cjs', G10808, G8521]) {
    fs.copyFileSync(path.join(root, 'tests', g), path.join(dir, 'tests', g));
  }
  if (mutate) mutate(dir);
  return dir;
}

const run = (dir, guard) => spawnSync('node', [path.join(dir, 'tests', guard)], { cwd: dir, encoding: 'utf8', timeout: 120000 });
const why = (r) => {
  const all = ((r.stdout || '') + (r.stderr || '')).split('\n').map((l) => l.trim()).filter(Boolean);
  const hit = all.find((l) => /^AssertionError/.test(l)) || all.find((l) => /^(FAIL|not ok)/.test(l));
  return (hit || all.slice(-3).join(' | ')).slice(0, 400);
};

// 1. both guards pass on the tree as it stands
for (const g of [G10808, G8521]) {
  const r = run(root, g);
  assert.equal(r.status, 0, g + ' passes on the tree as it stands: ' + why(r));
}

// 2. the lock guard still fails when the lock path stops asking whether the holder is this lane
const noAsk = copyTree((d) => {
  const p = path.join(d, 'scripts', 'land.py');
  const src = fs.readFileSync(p, 'utf8');
  const before = src;
  const out = src.replace(/if corpse_reclaimable\(holder, lane, age\) and not reclaimed/, 'if False and not reclaimed');
  assert.notEqual(out, before, 'the reclaim call is where this guard expects it, so the mutation applies');
  fs.writeFileSync(p, out);
});
const r1 = run(noAsk, G8521);
assert.notEqual(r1.status, 0, 'the lock guard fails when the lock path stops asking: ' + why(r1));

// 3. and when the question it asks stops being "this is my own dead hold"
const noQuestion = copyTree((d) => {
  const p = path.join(d, 'scripts', 'land.py');
  const src = fs.readFileSync(p, 'utf8');
  const out = src.replace('return own_corpse(holder, lane) and age >= LOCK_DEAD_AFTER', 'return age >= LOCK_DEAD_AFTER');
  assert.notEqual(out, src, 'the helper asks own_corpse where this guard expects it');
  fs.writeFileSync(p, out);
});
const r2 = run(noQuestion, G8521);
assert.notEqual(r2.status, 0, 'the lock guard fails when the helper stops asking own_corpse: ' + why(r2));

// 4. the direction guard still fails on a dir="auto" element nobody has read
const newElement = copyTree((d) => {
  const p = path.join(d, 'index.html');
  const src = fs.readFileSync(p, 'utf8');
  fs.writeFileSync(p, src.replace('</body>', '<span id="unreadName1342" dir="auto"></span>\n</body>'));
});
const r3 = run(newElement, G10808);
assert.notEqual(r3.status, 0, 'the direction guard fails on a dir="auto" element that is not a form field and not read: ' + why(r3));

// 5. and when an element it has listed as a name holder is filled by nothing but a sentence
const bareSentence = copyTree((d) => {
  const bundles = fs.readdirSync(d).filter((f) => /^app-3\.[0-9a-f]+\.js$/.test(f));
  assert.ok(bundles.length === 1, 'the page names one app-3 bundle: ' + bundles.join(' '));
  const p = path.join(d, bundles[0]);
  const src = fs.readFileSync(p, 'utf8');
  // This mutation used to find the paint line by the FIRST occurrence of 'lpPickName.textContent =' and rewrite from
  // there to the next semicolon. That breaks the day anyone writes the same literal earlier in the bundle: the guard
  // rewrites the wrong statement, the direction guard then has nothing wrong to catch, and this guard fails with a
  // message about behaviour in an unrelated round - the worst kind of false red, and exactly what happened to round
  // 13225 at 08:46. So it anchors on the paint statement itself, which also names pickedNow8812, and when that anchor
  // is gone it says which of the two things went wrong instead of blaming the round under it.
  const lines = src.split('\n');
  const assignments = lines.filter((l) => l.indexOf('lpPickName.textContent =') !== -1);
  const anchored = lines.findIndex((l) => l.indexOf('lpPickName.textContent =') !== -1 && l.indexOf('pickedNow8812') !== -1);
  assert.ok(anchored >= 0,
    'the file picker writes its status in the statement that also names pickedNow8812, and this guard rewrites that ' +
    'statement: found ' + assignments.length + ' assignment(s) to lpPickName.textContent' +
    (assignments.length > 1
      ? ', and none of them is the paint line - the literal alone is no longer a stable anchor, so anchor the paint on something it owns rather than on the first occurrence'
      : ', and the paint line has stopped naming pickedNow8812 - move this guard\'s anchor with it'));
  lines[anchored] = lines[anchored].replace(/lpPickName\.textContent = .*;/, 'lpPickName.textContent = T("No file chosen");');
  fs.writeFileSync(p, lines.join('\n'));
});
const r4 = run(bareSentence, G10808);
assert.notEqual(r4.status, 0, 'the direction guard fails when a listed name holder is filled by a bare sentence: ' + why(r4));

console.log('PASS both guards pass on the tree and fail when the behaviour they describe is taken away');
