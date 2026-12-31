// GUARD-BUDGET: 30 s
// Round 16844 (w4): a round JSON's list field is one entry when it is one string, never its characters.
//
// Five attempts at a two-round stack, each one wall further in: the help says a round names "files", "patch", "delete" and
// "test", and a lane that writes "test": "tests/probe.test.cjs" instead of a one-item list got it iterated character by
// character - the landing said "the test t, e, s, t, s, /, r, o, u, n, d, ..." and then refused for a --patch value starting
// with "-", because a string patch went through list() and became its own characters. A lane cannot be expected to know which of
// the four is a list and which is a string; the landing accepts both, and that is what this pins.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const ROOT = path.resolve(__dirname, '..');
const driver = `
import importlib.util, json, sys
sys.path.insert(0, ${JSON.stringify(path.join(ROOT, 'scripts'))})
import land
out = {
  'string_is_one': land.round_list('tests/probe.test.cjs'),
  'list_stays': land.round_list(['a.py', 'b.py']),
  'none_is_empty': land.round_list(None),
  'empty_string': land.round_list(''),
}
print('RESULT ' + json.dumps(out))
`;
const out = execFileSync('python3', ['-c', driver], { encoding: 'utf8' });
const m = out.match(/RESULT (\{.*\})/);
assert.ok(m, 'the probe should report what a round field becomes: ' + out.slice(-400));
const v = JSON.parse(m[1]);
assert.deepEqual(v.string_is_one, ['tests/probe.test.cjs'],
  'one string must be one entry - it is what the stack path then hands to --test and --patch: ' + JSON.stringify(v.string_is_one));
assert.deepEqual(v.list_stays, ['a.py', 'b.py'], 'a list stays the list it is: ' + JSON.stringify(v.list_stays));
assert.deepEqual(v.none_is_empty, [], 'a field that is absent is an empty list, not an error: ' + JSON.stringify(v.none_is_empty));
assert.deepEqual(v.empty_string, [], 'and an empty string names nothing: ' + JSON.stringify(v.empty_string));

// And the round's lists are read through it, or the rule above pins a helper nobody calls.
const src = fs.readFileSync(path.join(ROOT, 'scripts', 'land.py'), 'utf8');
const callSites = (src.match(/for p in round_list\(/g) || []).length + (src.match(/= round_list\(/g) || []).length;
assert.ok(callSites >= 5,
  'every place a round names files, patch, delete or test must read them through it - found ' + callSites + ' of 5');
console.log('ok - a round JSON\'s list field is one entry when it is one string');
