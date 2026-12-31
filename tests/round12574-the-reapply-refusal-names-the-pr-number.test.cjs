// Round 12574 (worker 4), from main and w14's two lost calls: a conflicted pull request was closed with a sentence that said
// "re-apply onto the new base" and nothing a lane could act on - no PR number to resume with, no branch, no round.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const probe = `
import importlib.util, json, sys
sys.argv = ['land.py']
spec = importlib.util.spec_from_file_location('land', ${JSON.stringify(path.join(root, 'scripts', 'land.py'))})
m = importlib.util.module_from_spec(spec); m.__name__ = 'land'; spec.loader.exec_module(m)
pull = {'title': 'Round 12555 (w14): the ledger row says its round', 'head': {'ref': 'w14/12555-ledger'}}
print(json.dumps({'s': m.reapply_stop_sentence(12555, pull, ['rounds/NUMBERS.md', 'scripts/land.py'])}))
`;
const out = execFileSync('python3', ['-c', probe], { encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'] });
const { s } = JSON.parse(out.trim().split('\n').pop());

assert.match(s, /PR #12555/, 'the pull request number is in it: ' + s);
assert.match(s, /w14\/12555-ledger/, 'the branch is in it: ' + s);
assert.match(s, /round 12555/, 'the round is in it: ' + s);
assert.match(s, /--resume 12555/, 'and the exact resume command: ' + s);
assert.match(s, /rounds\/NUMBERS\.md is written again/, 'and why a re-apply loses no ledger row: ' + s);
assert.match(s, /rounds\/NUMBERS\.md, scripts\/land\.py/, 'and the files the pull request carried: ' + s);
console.log('PASS the re-apply refusal names the PR number, the branch, the round and the ledger');
