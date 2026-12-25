// Round 8980: a landing written against a base that is already behind origin/main is refused before the lock.
//
// Round 8978 landed two commits behind because its prep ran from a stale fetch: the tree was clean, HEAD equalled the
// base, the gate passed, and the merge went in on a tree the rest of the repo had moved past. Nothing in the output said
// so. This is the check that says so.
//
// Three attempts at building that state in a real repository each measured something other than what they meant to - a
// clone whose origin was the worktree, a ref pointed at an object the clone did not have, and a reset that did not take
// - so the check was made a function with an injectable `git` and this guard calls it. A fixture can only prove a
// refusal if the state it builds is printed and checked before the assertion runs; calling the function needs no
// fixture at all.
const assert = require('assert');
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const LAND = process.env.VP_LAND_PY || path.join(ROOT, 'scripts', 'land.py');

// The state is stated in the test: a fake git that answers rev-parse and rev-list, so the case under test is the case
// printed in the assertion rather than whatever a repository happened to be in.
const call = (base, upstream, behind) => {
  const code = [
    'import importlib.util, json',
    'spec = importlib.util.spec_from_file_location("land", ' + JSON.stringify(LAND) + ')',
    'm = importlib.util.module_from_spec(spec)',
    'spec.loader.exec_module(m)',
    'class R:',
    '    def __init__(self, out): self.stdout = out',
    'def git(*a):',
    "    if a[0] == 'rev-parse': return R(" + JSON.stringify(upstream) + ")",
    "    if a[0] == 'rev-list': return R(" + JSON.stringify(behind) + ")",
    '    return R("")',
    'out = {"stale": m.stale_base(".", ' + JSON.stringify(base) + ', git=git)}',
    'out["sentence"] = m.stale_base_sentence(' + JSON.stringify(base) + ', ' + JSON.stringify(upstream) + ', ' + JSON.stringify(behind) + ')',
    'print(json.dumps(out))',
  ].join('\n');
  return JSON.parse(execFileSync('python3', ['-c', code], {
    cwd: ROOT, encoding: 'utf8', env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1' },
  }).trim());
};

const BASE = 'a'.repeat(40);
const AHEAD = 'b'.repeat(40);

// 1. origin/main ahead of the base: reported, with the count and the instruction
const stale = call(BASE, AHEAD, '2');
assert.deepStrictEqual(stale.stale, [AHEAD, '2'], 'a base two commits behind origin/main should be reported');
assert.ok(/origin\/main is at bbbbbbbb/.test(stale.sentence), 'the sentence should name where origin/main is');
assert.ok(/2 commit\(s\) further on/.test(stale.sentence), 'the sentence should say how far ahead');
assert.ok(/re-apply/.test(stale.sentence), 'the sentence should say to re-apply on a fresh fetch');
assert.ok(/Nothing was committed/.test(stale.sentence), 'the sentence should say nothing was committed');

// 2. the base at origin/main: no refusal - the case a lane lands in every time
assert.strictEqual(call(BASE, BASE, '0').stale, null, 'a base at origin/main must not be refused for being stale');

// 3. a fetch that could not read origin/main: no refusal invented, because the gate and the lock still decide
assert.strictEqual(call(BASE, '', '').stale, null, 'an unreadable origin/main must not be reported as stale');

// 4. and the landing calls it, so the function is wired in rather than merely defined
const source = fs.readFileSync(LAND, 'utf8');
assert.ok(/stale = stale_base\(root, args\.base\)/.test(source), 'the landing should call stale_base');
assert.ok(/if stale:\s*\n\s*stop\(2, stale_base_sentence/.test(source), 'the landing should refuse with its sentence');

console.log('round 8980: a base behind origin/main is refused with both shas and the count, a base at it is not, '
  + 'and an unreadable origin/main is not invented into a refusal');
