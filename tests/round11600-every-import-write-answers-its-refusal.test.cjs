// Round 11600: rounds 11283, 11290, 11296, 11301 and 11321 were all the same defect in the same place - an import write
// whose answer nobody read, so a refused write was counted nowhere and the line read the file as a match. Each was fixed
// one call at a time. This guard pins the rule for the whole function instead: every impSet3314 call in the app uses its
// answer, either negated (a refusal is handled) or as a condition (the count follows the write).
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const pageSource = require('./page-source.cjs');

const source = process.argv[2]
  ? fs.readFileSync(path.resolve(process.argv[2]), 'utf8')
  : pageSource();

// A refused write has to reach a named outcome, not merely a zeroed count: the settings line (prefOk7426) or one of the
// ledger counters the result line reads. Round 11301 exists because `if (rtn && !impSet3314(...)) rtn = 0;` negated the
// answer, zeroed the count and told nobody - so "negated" is not the rule.
const NAMED = ['prefOk7426', 'rawRefused11288', 'qmRefused11296', 'impSilent11301'];
// Round 17585 (w17): round 17390's ratings site counts its refusal with this one, on the line after its call.
NAMED.push('impStoreRefused14028');
const CALL = /impSet3314\(/g;
function scan(text) {
  const lines = text.split('\n');
  const unguarded = [];
  let calls = 0;
  lines.forEach((line, i) => {
    if (!line.includes('impSet3314(')) return;
    if (line.includes('function impSet3314(')) return;
    calls += (line.match(CALL) || []).length;
    // Round 17585 (w17): a refusal can be counted a few lines down - round 17390's ratings site sets its counter
    // inside the block the call opens, under a comment. The block ends at the next import write, not at a line count.
    let end = i + 1;
    while (end < lines.length && !lines[end].includes('impSet3314(')) end++;
    const near = lines.slice(i, end).join('\n');
    if (!NAMED.some((t) => near.includes(t))) unguarded.push('line ' + (i + 1) + ': ' + line.trim().slice(0, 220));
  });
  return { calls, unguarded };
}

const { calls, unguarded } = scan(source);
assert.ok(calls >= 8, 'the scan found the import writes at all: ' + calls);
assert.deepEqual(unguarded, [],
  'every impSet3314 call sends a refusal to a named outcome (the settings line or a ledger counter); these do not:\n' + unguarded.join('\n'));

// Round 17585 (w17): the block ends at the next import write, so a write that answers nothing stays flagged even when
// another site's counter sits a few lines below it. A fixed twelve-line window called that one answered.
const shadowed = [
  'if (impSet3314("vp-shadow-a.v1", a)) aOk = 1;',
  'if (impSet3314("vp-shadow-b.v1", b)) {',
  '  rtn = 0;',
  '  impSilent11301 = true;',
  '  impStoreRefused14028++;',
  '}',
].join('\n');
const probe = scan(shadowed);
assert.equal(probe.calls, 2, 'the self-check sees both writes: ' + probe.calls);
assert.equal(probe.unguarded.length, 1,
  "the write that answers nothing is flagged even with another site's counter six lines down: " + probe.unguarded.join(' | '));
assert.ok(probe.unguarded[0].startsWith('line 1:'),
  'the flagged one is the bare write, not the answered one: ' + probe.unguarded[0]);
console.log('PASS all ' + calls + ' import writes answer their refusal, and a bare write is not answered by the next site');
