// Round 8495 (worker 4), tooling: a script that fails when a rule removes the focus ring and nothing puts one back.
//
// Round 8303 found a search box whose outline:none was at ID specificity, so the app's ring never showed: the rule was
// present and lost. Round 3572 is the other side, a slider that removes the outline on purpose and draws a two-tone
// box-shadow instead. Neither is a defect; a control that takes the ring away and gives nothing back is. This is a
// script, not a gate step, until it has run a night without a false positive - a guard that cries wolf gets switched
// off, which is worse than no guard.
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const script = path.join(root, 'scripts', 'check-focus-rings.py');
const check = (html) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'round8495-'));
  const file = path.join(dir, 'page.html');
  fs.writeFileSync(file, '<!doctype html><html><head><style>' + html + '</style></head><body></body></html>');
  return spawnSync('python3', [script, file], { encoding: 'utf8' });
};

// It fails on the shape it exists for: a rule that removes the ring and no focus state anywhere for that element.
const bare = check('#solo input{width:100%;outline:none;}');
assert.equal(bare.status, 1, 'an unguarded outline:none exits 1: ' + bare.stdout);
assert.match(bare.stdout, /NO #solo input removes the focus ring/, 'and names the selector: ' + bare.stdout);
assert.match(bare.stdout, /0 of 1|1 checked, 1 without|1 base selector\(s\) checked, 1 without/, 'and counts it: ' + bare.stdout);

// It passes when the element gets a ring back, in any of the three ways this file uses.
for (const [what, css] of [
  ['an outline', '#solo input{outline:none;} #solo input:focus{outline:3px solid teal;}'],
  ['a box-shadow', '#solo input{outline:none;} #solo input:focus-visible{box-shadow:0 0 0 3px teal;}'],
  ['a border colour', '#solo input{outline:none;} #solo input:focus{border-color:teal;}'],
]) {
  const ok = check(css);
  assert.equal(ok.status, 0, what + ' counts as a focus state: ' + ok.stdout);
  assert.match(ok.stdout, /OK #solo input/, what + ' is reported as kept: ' + ok.stdout);
}

// The limit that keeps this out of the gate, asserted rather than described: the same element written two ways is two
// selectors to a text scan. The paste box is "#library .pl-paste .note-box" in one rule and "#plPasteBox" in another,
// and this reports the class form as unguarded even though the element has a ring. That is a false positive waiting to
// happen on the day a lane removes the last class-level focus rule, which is why the script runs by hand for a night.
const twoWays = check('#library .pl-paste .note-box{outline:none;} #plPasteBox:focus{outline:3px solid teal;}');
assert.equal(twoWays.status, 1, 'a class selector guarded only by an ID rule is reported as unguarded: ' + twoWays.stdout);
assert.match(twoWays.stdout, /NO #library \.pl-paste \.note-box/, 'and named: ' + twoWays.stdout);

// And the limit, asserted so nobody reads this as stronger than it is: a focus rule that is present but loses on
// specificity passes here. That failure - 8303's - needs a computed-style probe, not a text scan.
const losing = check('#solo input{outline:3px solid teal;} #solo input:focus{outline:3px solid teal;} #solo input{outline:none;}');
assert.equal(losing.status, 0, 'a rule that is present and loses still passes this guard, by design: ' + losing.stdout);

// On the real page every selector that removes the ring has a focus state, and the script says how many it checked.
// Round 8506: the page is read through tests/page-source.cjs, the way every source reader in this repo must be - the
// assembled page, with the script inlined where the browser loads it. The guard reads the style blocks, so the inlined
// script does not change what it checks; what changes is that this file no longer reads the app page on its own.
const dir2 = fs.mkdtempSync(path.join(os.tmpdir(), 'round8495-page-'));
const assembled = path.join(dir2, 'index.html');
fs.writeFileSync(assembled, require('./page-source.cjs')());
const real = spawnSync('python3', [script, assembled], { encoding: 'utf8' });
assert.equal(real.status, 0, 'the app passes its own guard: ' + real.stdout + real.stderr);
const counted = real.stdout.match(/(\d+) base selector\(s\) checked/);
assert.ok(counted && Number(counted[1]) >= 10, 'and it checked the real page rather than nothing: ' + real.stdout);
console.log('round8495: the focus-ring guard fails on an unguarded outline:none and passes on the app');
