// GUARD-BUDGET: 30 s
// Round 153xx (w13), from main and w25's measurement: the claim cache fetches only the refs whose messages are missing.
//
// fill_claim_messages_over_git fetched every claim ref to read the messages of the two or three shas the cache did not have - 200+
// refs, 45 s and more, inside the claim's wall. `git ls-remote` names the refs to ask for in one round trip and no objects.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const src = fs.readFileSync(path.join(root, 'scripts', 'land.py'), 'utf8');
const at = src.indexOf('def claim_git_fill');
assert.ok(at > 0, 'the claim cache filler claim_git_fill must exist in scripts/land.py');
const body = src.slice(at, at + 6000);
assert.match(body, /git', 'ls-remote', 'origin'/,
  'the filler must name the refs it needs with ls-remote instead of fetching the wildcard');
assert.match(body, /if _sha\.strip\(\) in missing and _name\.strip\(\)/,
  'and only the refs whose sha the cache is missing');
assert.doesNotMatch(body, /'\+refs\/' \+ CLAIM_PREFIX \+ '\*:'/,
  'the wildcard fetch of every claim ref is what costs 45 s inside the claim wall');

console.log('ok - the claim cache fetches only the refs whose messages are missing');
