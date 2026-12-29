// Round 8488 (worker 4), tooling: land.py closes the pull request it leaves behind, with the reason in its body.
//
// A landing that goes dirty leaves a verified commit on an open pull request. Nothing merged, but a reader arriving
// later sees an open PR with a verified commit and reads it as a round that landed, or as one that landed twice -
// which is what worker 6 found on #3428 and closed by hand. The close is now the script's own job, and when the close
// itself is refused it prints the exact command a lane can paste instead of describing it.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const call = (expr) => JSON.parse(execFileSync('python3', ['-c',
  'import sys, json; sys.path.insert(0, "scripts"); import land; print(json.dumps(' + expr + '))'],
  { cwd: root, encoding: 'utf8' }));

// Each abandoned pull request says, in its own body, that nothing in it landed. That sentence is the whole point: the
// commit stays verified and reachable, so the body is the only place the truth about it survives.
for (const kind of ['superseded', 'unmovable']) {
  const reason = call('land.close_reason(' + JSON.stringify(kind) + ')');
  assert.match(reason, /Closed by scripts\/land\.py/, kind + ' names who closed it: ' + reason);
  assert.match(reason, /not in main/, kind + ' says the commit is not in main: ' + reason);
  assert.match(reason, /landed/, kind + ' says nothing landed: ' + reason);
}
const refused = call('land.close_reason("refused", 405)');
assert.match(refused, /405/, 'a refused merge names the http status it was refused with: ' + refused);
assert.match(refused, /not in main/, 'and it says the commit is not in main: ' + refused);
assert.throws(() => call('land.close_reason("something-else")'), /unknown close reason/,
  'a kind nobody defined is an error rather than a silent empty body');

// The command printed when the close is refused has to be runnable as it stands: the right pull request, the state
// it sets, and no token written into it.
const cmd = call('land.close_command(3428)');
assert.match(cmd, /\/repos\/bhedanikhilkumar-code\/video-player\/pulls\/3428\b/, 'the close names the pull request: ' + cmd);
assert.match(cmd, /-X PATCH/, 'the close is a PATCH: ' + cmd);
assert.match(cmd, /"state": "closed"/, 'and it sets the state to closed: ' + cmd);
assert.match(cmd, /\$GITHUB_TOKEN/, 'the token is a shell variable, never a value in the file: ' + cmd);
assert.ok(!/[A-Za-z0-9_]{40,}/.test(cmd), 'no token-shaped literal is printed: ' + cmd);

// Only a pull request that cannot merge is closed. A merge refused on a clean state is a head that moved a moment
// earlier and still merges, so closing it would throw away a verified commit for a reason that resolves in seconds.
assert.equal(call('land.closes_a_pull_request({"mergeable": False, "mergeable_state": "dirty"})'), true,
  'a conflicted pull request is closed');
assert.equal(call('land.closes_a_pull_request({"mergeable": False, "mergeable_state": "unknown"})'), true,
  'mergeable false is enough on its own');
assert.equal(call('land.closes_a_pull_request({"mergeable": True, "mergeable_state": "clean"})'), false,
  'a clean pull request whose merge was refused once is left open to finish with --resume');
assert.equal(call('land.closes_a_pull_request({"mergeable": True, "mergeable_state": "blocked"})'), false,
  'and so is one held by a check or a rule, which is not ours to throw away');
assert.equal(call('land.closes_a_pull_request({})'), false, 'an empty state closes nothing');

// And the wiring: a landing that gives up closes, and a landing that is only waiting does not - a PR held by a running
// check is still mergeable and closing it would throw away a good round.
const source = fs.readFileSync(path.join(root, 'scripts', 'land.py'), 'utf8');
// A closed pull request with nothing merged says so in one line: worker 17 came back to a closed PR and a deleted branch
// with main still at its base, and nothing it saw said the round had not landed.
// Round 8539: the line reads merged_at now (round 8515), so an abandoned pull request says 'merged_at null ... main does
// not contain this round', and a merged one says the opposite. The old wording is gone because it could not tell the two
// apart, which is the reason 8515 changed it.
assert.match(source, /NOTHING LANDED - PR #%s is closed with merged_at null/, 'the close says plainly that nothing landed');
assert.match(source, /LANDED - PR #%s is closed AND merged at %s/, 'and a merged pull request says so, which is what merged_at buys');
assert.match(source, /if closes_a_pull_request\(state\):\s*\n\s*close_pull\(pr\['number'\], close_reason\('superseded'\)/,
  'the conflict-with-no-prep path closes its pull request, and only when it cannot merge');
assert.match(source, /close_pull\(pr\['number'\], close_reason\('refused', e2\.code\)/,
  'the re-applied-and-refused path closes its pull request');
assert.match(source, /close_pull\(pr_number, close_reason\('unmovable'\)/,
  'a resume on a branch that cannot be committed to any more closes it');
const waitBlock = (source.split("if verdict == 'wait':")[1] || '').split("elif verdict != 'retry':")[0];
assert.ok(waitBlock.length > 100, 'the waiting branch was found to check: ' + waitBlock.length);
assert.ok(!/close_pull/.test(waitBlock),
  'a merge that is only waiting on a check is never closed');
console.log('round8488: an abandoned pull request is closed with the reason in its body, and a waiting one is not');
