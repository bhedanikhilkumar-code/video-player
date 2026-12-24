// Round 13221 (w4), from 13155's abort and main. A re-apply that does not move the tree is not a re-apply.
//
// 13155's finish found main had moved, said "the round is re-applied inside the lock", re-ran the prep - on the tree as it
// stood, which is the tree on the base the landing STARTED from - and then gated that tree. The prep declared the old base
// (correctly: it describes the tree it was handed), land.py adopted that base, the gate was asked about a tree on the base
// the landing had already moved off, and prepush-check refused because live main was newer. The refusal sentence then told
// the lane to regenerate its patch module, which was the one file already right. A window, and an hour of reading.
//
// Two cases, both driving the real entry path: land.py runs a whole landing against a fixture repo whose stub reports a main
// that is ahead of the tree, exactly as main does under a lane that waited.
//   1. the re-apply puts the tree on the tip before the prep runs, and the gate is asked about that base - the landing gets
//      past it instead of refusing itself;
//   2. when the gate does refuse for base drift, the sentence says base drift and keeps both shas, instead of pointing at
//      the module.
// GUARD-BUDGET: 150 s - two whole landings in fixture repos, each with a prep, a lock, a gate and a commit.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { fixtureRepo } = require('./fixture-repo.cjs');

const NUMBER = '99122';
const RUN = ['--branch', 'w4/' + NUMBER + '-reapply-move', '--lane', 'w4',
  '--files', 'docs/probe-move.md', 'rounds/NUMBERS.md'];

// A fixture whose tree sits on the base the landing names, while the stub reports a main one commit ahead of it: the shape
// of a lane that prepped, waited for the lock, and had another lane land in a file this round also touches.
function staged() {
  const fx = fixtureRepo();
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'reapply-move-'));
  const git = (...a) => execFileSync('git', a, { cwd: fx.dir, encoding: 'utf8' }).trim();
  const gateLog = path.join(dir, 'gate.log');
  const msg = path.join(dir, 'm.txt');
  const title = path.join(dir, 't.txt');
  const body = path.join(dir, 'b.txt');
  fs.writeFileSync(msg, 'Round ' + NUMBER + ' (w4): the re-apply moves the tree\n');
  fs.writeFileSync(title, 'Round ' + NUMBER + ' (w4): the re-apply moves the tree\n');
  fs.writeFileSync(body, 'probe\n');
  git('config', 'user.email', 'guard@example.invalid');
  git('config', 'user.name', 'guard');
  // the round's own file, written before the base commit
  fs.writeFileSync(path.join(fx.dir, 'docs', 'probe-move.md'), 'the round writes here\n');
  // a prep that applies its edit, regenerates its module and prints the plan the way every prep in this repo does
  fs.writeFileSync(path.join(fx.dir, 'prep.sh'),
    '#!/bin/sh\nset -e\n'
    + 'printf "the round re-applied onto %s\\n" "$(git rev-parse --short HEAD)" >> docs/probe-move.md\n'
    + 'python3 scripts/mkpatch.py scripts/patch-probe.py "$(git rev-parse HEAD)" docs/probe-move.md rounds/NUMBERS.md\n'
    + 'printf "base %s\\n" "$(git rev-parse HEAD)"\n'
    + 'printf "files docs/probe-move.md rounds/NUMBERS.md\\n"\n'
    + 'printf "patch scripts/patch-probe.py\\n"\n');
  // a gate that records the base it was asked to gate, and can refuse the way prepush-check does on base drift
  fs.writeFileSync(path.join(fx.dir, 'scripts', 'prepush-check.sh'),
    '#!/bin/sh\n'
    + 'printf "%s\\n" "$*" >> "$GATE_LOG"\n'
    + 'n=$(wc -l < "$GATE_LOG")\n'
    + 'if [ -n "$GATE_DRIFT" ] && [ "$n" = "$GATE_DRIFT_AT" ]; then\n'
    + '  base=""; prev=""\n'
    + '  for a in "$@"; do [ "$prev" = "--base" ] && base="$a"; prev="$a"; done\n'
    + '  printf "prepush-check: main moved since the patch was applied: patched on %s, origin/main is %s - reset and re-apply\\n" "$base" "$GATE_MAIN"\n'
    + '  exit 1\n'
    + 'fi\n'
    + 'printf "prepush-check: OK stub gate\\n"\n');
  git('add', '-A');
  git('commit', '-qm', 'the round base');
  const base = git('rev-parse', 'HEAD');
  // another lane lands in the file this round also touches, and the local origin/main stays where the lane left it
  fs.writeFileSync(path.join(fx.dir, 'docs', 'probe-move.md'), 'the round writes here\nanother lane moved this line\n');
  git('add', '-A');
  git('commit', '-qm', 'another lane');
  const tip = git('rev-parse', 'HEAD');
  git('reset', '-q', '--hard', base);
  // the lane's own copy of origin/main is where it prepped, so the move is known only to the server
  git('update-ref', 'refs/remotes/origin/main', base);
  return { fx, dir, gateLog, msg, title, body, base, tip };
}

// ---- 1. the re-apply moves the tree, and the gate is asked about the tip ----
{
  const s = staged();
  try {
    const run = s.fx.run(RUN.concat(['--base', s.base, '--message-file', s.msg, '--title-file', s.title,
      '--body-file', s.body, '--prep', 'sh ./prep.sh']),
    { env: { ...s.fx.env, VP_LAND_API_STUB_MAIN: s.tip, GATE_LOG: s.gateLog } });
    const out = (run.stdout || '') + (run.stderr || '');
    assert.match(out, /the base moved while this landing waited/, 'the landing should see the base move: ' + out.slice(-900));
    assert.ok(out.includes('moved the tree to ' + s.tip.slice(0, 8)),
      'the re-apply should put the tree on the tip before the prep runs: ' + out.slice(-900));
    const gates = fs.readFileSync(s.gateLog, 'utf8').trim().split('\n');
    const last = gates[gates.length - 1];
    assert.ok(last.includes(s.tip),
      'the last gate should be asked about the tip the tree now stands on, not the base it left: ' + last);
    assert.doesNotMatch(out, /main moved since the patch was applied/,
      'a tree that really moved cannot be refused for being behind: ' + out.slice(-900));
    assert.match(out, /LANDED commit=/, 'the landing should reach its finish line: ' + out.slice(-900));
    assert.match(out, /PR #1/, 'and a pull request should come back from the stub: ' + out.slice(-500));
    const landed = fs.readFileSync(path.join(s.fx.dir, 'docs', 'probe-move.md'), 'utf8');
    assert.match(landed, /another lane moved this line/,
      'the committed tree carries the lane that moved under it: ' + landed);
    assert.match(landed, /the round re-applied onto/,
      'and the round applied on top of it: ' + landed);
  } finally {
    try { s.fx.cleanup(); } catch (e) { /* already gone */ }
    fs.rmSync(s.dir, { recursive: true, force: true });
  }
}

// ---- 2. a drift refusal says base drift, and does not send the lane to the module ----
{
  const s = staged();
  try {
    const run = s.fx.run(RUN.concat(['--base', s.base, '--message-file', s.msg, '--title-file', s.title,
      '--body-file', s.body, '--prep', 'sh ./prep.sh']),
    { env: { ...s.fx.env, VP_LAND_API_STUB_MAIN: s.tip, GATE_LOG: s.gateLog, GATE_DRIFT: '1', GATE_DRIFT_AT: '2',
      GATE_MAIN: s.tip } });
    const out = (run.stdout || '') + (run.stderr || '');
    assert.notEqual(run.status, 0, 'a gate that refuses must stop the landing: ' + out.slice(-900));
    assert.match(out, /main moved since the patch was applied/,
      'the gate\'s own line should still be printed: ' + out.slice(-900));
    assert.match(out, /because the patch was applied on a base older than origin\/main/,
      'the sentence should name base drift as the reason: ' + out.slice(-900));
    assert.match(out, /Nothing was committed/, 'and say nothing was committed: ' + out.slice(-900));
    assert.match(out, /regenerating the module would not help/,
      'and say why the module is not the fix: ' + out.slice(-900));
    assert.doesNotMatch(out, /must have been regenerated for that base/,
      'it must not send the lane to a module that is describing its tree correctly: ' + out.slice(-900));
    assert.equal(execFileSync('git', ['rev-parse', 'HEAD'], { cwd: s.fx.dir, encoding: 'utf8' }).trim(), s.tip,
      'and the tree stays where the re-apply put it, with nothing committed on top');
  } finally {
    try { s.fx.cleanup(); } catch (e) { /* already gone */ }
    fs.rmSync(s.dir, { recursive: true, force: true });
  }
}

console.log('round 13221: the re-apply puts the tree on the tip before the prep and the gate is asked about that base, '
  + 'and a drift refusal says drift instead of blaming the module');
