// GUARD-BUDGET: 30 s
//
// Round NUMBER (w21), tooling: a stack numbers each round by that round's own title.
//
// The per-round number check inside the lock loops over every round's message file but passed ONE title for all of them -
// args.title_file, which the --round handling sets to the first round's title. So round A was compared against its own
// title and passed, and round B was compared against round A's title and was refused: "the title says round X and the
// message file opens with round Y". A stack whose rounds carry different numbers is every stack, so the feature had never
// landed one; the first two-round stack that did (rounds 12607/12608) got past this only because the tooling copy was
// patched by hand at the time.
//
// This holds the pairing itself still - each round's message file is paired with that round's title file, a single round
// falls back to the landing's own files - and it also asserts the check that refused the stack is the one that calls it,
// so the helper cannot be left in the file unused. Red before: land.py has no round_title_pairs.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const PY = `
import importlib.util, json
spec = importlib.util.spec_from_file_location('land', 'scripts/land.py')
m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
rounds = [{'message_file': 'm-a.txt', 'title_file': 't-a.txt'},
          {'message_file': 'm-b.txt', 'title_file': 't-b.txt'}]
one = [{'message_file': 'm-a.txt', 'title_file': 't-a.txt'}]
no_title = [{'message_file': 'm-a.txt'}, {'message_file': 'm-b.txt'}]
print(json.dumps({
  'stack': m.round_title_pairs(rounds, 'top-m.txt', 'top-t.txt'),
  'single': m.round_title_pairs([], 'top-m.txt', 'top-t.txt'),
  'one': m.round_title_pairs(one, 'top-m.txt', 'top-t.txt'),
  'fallback': m.round_title_pairs(no_title, 'top-m.txt', 'top-t.txt'),
}))
`;
const out = execFileSync('python3', ['-B', '-c', PY], { cwd: root, encoding: 'utf8' }).trim().split('\n').pop();
const r = JSON.parse(out);
const src = fs.readFileSync(path.join(root, 'scripts', 'land.py'), 'utf8');

let bad = 0;
const check = (name, fn) => { try { fn(); console.log('PASS ' + name); } catch (e) { bad++; console.log('FAIL ' + name + ' :: ' + e.message); } };

check('each round of a stack is paired with its own title file', () => {
  assert.deepEqual(r.stack, [['m-a.txt', 't-a.txt'], ['m-b.txt', 't-b.txt']],
    'round B was paired with round A\'s title, which is the refusal this round fixes: ' + JSON.stringify(r.stack));
});

check('a landing with no rounds is paired with its own files', () => {
  assert.deepEqual(r.single, [['top-m.txt', 'top-t.txt']], JSON.stringify(r.single));
});

check('a one-round stack is paired with that round\'s title', () => {
  assert.deepEqual(r.one, [['m-a.txt', 't-a.txt']], JSON.stringify(r.one));
});

check('a round that names no title file falls back to the landing\'s', () => {
  assert.deepEqual(r.fallback, [['m-a.txt', 'top-t.txt'], ['m-b.txt', 'top-t.txt']], JSON.stringify(r.fallback));
});

check('the number check is the code that calls the pairing, so it cannot be left unused', () => {
  assert.match(src, /for _msg_file, _title_file in round_title_pairs\(args\.rounds, args\.message_file, args\.title_file\):/,
    'the per-round number check does not read each round\'s own title');
});

if (bad) { console.log(bad + ' check(s) failed'); process.exit(1); }
console.log('all checks passed');
