// GUARD-NEEDS-LANDING: it needs a landing that actually commits through the API
// Round 13068 (w4), from main: the version the tool claims is in the commit.
//
// 13057 claimed v36.8 and committed package.json at 36.6.0. land.py asked the lane to bump the file at claim time, the prep's
// reset inside the lock took the bump with it, and nothing put it back. 13065 repaired that one round by carrying package.json
// in its patch module as a whole-file pair - the lane doing the landing's job, because w6 knew to. The version is the
// landing's to write and to declare, the way the ledger row is.
//
// This guard drives three whole landings through the fixture repo (12818) with the network stubbed, and asserts the bytes on
// the wire - the package.json addition in the commit the stub recorded - not the sentence the tool printed:
//
//   1. the 13057 shape: the lane bumps, the prep's reset takes the bump away, and the commit must carry the claimed version
//      (RED before this round: the commit carries no package.json at all);
//   2. a round that already carries the claimed version keeps its own bytes, and the module keeps one declaration;
//   3. 13065's shape: a round that set a version of its own is not overwritten.
//
// The version is staged the way the allocator stages it - a refs/versions ref whose commit message names the round it was
// claimed with - so the landing reads it back from a ref in the ordinary way, with no --number and nothing remembered.
// GUARD-BUDGET: 150 s - three whole landings, each a fixture repo, a prep, a gate, a commit and a merge.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { fixtureRepo } = require('./fixture-repo.cjs');

const NUMBER = '99107';
const CLAIMED = 'v37.0';
const CLAIMED_FILE = '37.0.0';
const OWN = '36.1.0';
const ID = { GIT_AUTHOR_NAME: 'guard', GIT_AUTHOR_EMAIL: 'guard@example.invalid',
             GIT_COMMITTER_NAME: 'guard', GIT_COMMITTER_EMAIL: 'guard@example.invalid' };

function versionOf(text) {
  const m = /"version"\s*:\s*"([^"]*)"/.exec(text || '');
  return m ? m[1] : null;
}

function commitFiles(fx) {
  const calls = fx.calls().filter((c) => String(c.path).endsWith('/graphql'));
  assert.ok(calls.length, 'the landing committed through graphql: ' + JSON.stringify(fx.calls().map((c) => c.path).slice(-4)));
  const sent = calls[calls.length - 1].body || {};
  const input = ((sent.variables || {}).input) || {};
  const changes = input.fileChanges || {};
  const out = {};
  for (const a of changes.additions || []) out[a.path] = Buffer.from(a.contents, 'base64').toString('utf8');
  return out;
}

function landing(name, opts) {
  const fx = fixtureRepo();
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'v68-'));
  const git = (...a) => execFileSync('git', a, { cwd: fx.dir, encoding: 'utf8', env: { ...process.env, ...ID } }).trim();

  // the claim the allocator leaves: a commit whose message names the round it was claimed with
  const tree = git('rev-parse', fx.head + '^{tree}');
  const sha = git('commit-tree', tree, '-m', 'version ' + CLAIMED + ' claimed 2026-12-21T00:00:00Z by w4 with round ' + NUMBER + ' - staged by the guard');
  git('update-ref', 'refs/versions/' + CLAIMED, sha);

  // the round's own file, and the lane's bump where the case has one
  fs.mkdirSync(path.join(fx.dir, 'docs'), { recursive: true });
  fs.writeFileSync(path.join(fx.dir, 'docs', 'probe-version.md'), 'a line\n');
  if (opts.bump) {
    const pkg = path.join(fx.dir, 'package.json');
    fs.writeFileSync(pkg, fs.readFileSync(pkg, 'utf8').replace(/("version"\s*:\s*")[^"]*(")/, '$1' + opts.bump + '$2'));
  }

  const declared = ['docs/probe-version.md'].concat(opts.reset ? [] : ['package.json']);
  const mod = path.join(work, 'mod.py');
  const mkpatch = 'python3 scripts/mkpatch.py ' + mod + ' ' + fx.head + ' ' + declared.join(' ') + ' rounds/NUMBERS.md';
  const prep = path.join(work, 'prep.sh');
  fs.writeFileSync(prep, ['#!/bin/sh', 'set -e']
    .concat(opts.reset ? ['git checkout -- package.json'] : [])
    .concat([mkpatch, 'echo base ' + fx.head, 'echo files ' + declared.join(' '), 'echo delete', 'echo patch ' + mod, ''])
    .join('\n'), { mode: 0o755 });
  execFileSync('sh', ['-c', mkpatch], { cwd: fx.dir, encoding: 'utf8' });

  const msg = path.join(work, 'm.txt');
  const title = path.join(work, 't.txt');
  const body = path.join(work, 'b.txt');
  fs.writeFileSync(msg, 'Round ' + NUMBER + ' (w4): ' + name + '\n');
  fs.writeFileSync(title, 'Round ' + NUMBER + ' (w4): ' + name + '\n');
  fs.writeFileSync(body, 'a guard landing, no user-facing change\n');
  const args = ['--branch', 'w4/' + NUMBER + '-' + name, '--base', fx.head, '--lane', 'w4', '--message-file', msg,
    '--title-file', title, '--body-file', body, '--files'].concat(declared).concat(['--patch', mod, '--prep', 'sh ' + prep]);
  const result = fx.run(args);
  const out = (result.stdout || '') + (result.stderr || '');
  let module = '';
  try { module = fs.readFileSync(mod, 'utf8'); } catch (e) { /* the landing may have replaced it */ }
  const commit = commitFiles(fx);
  try { fx.cleanup(); } catch (e) { /* already gone */ }
  try { fs.rmSync(work, { recursive: true, force: true }); } catch (e) { /* already gone */ }
  return { out, commit, module, tail: out.slice(-900) };
}

// 1. the 13057 shape: the lane bumps, the prep's reset takes the bump away, and the landing must put the version back
{
  const r = landing('a-prep-reset', { bump: CLAIMED_FILE, reset: true });
  assert.match(r.out, /LANDED commit=/, 'the landing reached its finish line: ' + r.tail);
  assert.ok(r.commit['package.json'], 'the commit carries package.json, because the version this round was given is the landing\'s to write: ' + r.tail);
  assert.equal(versionOf(r.commit['package.json']), CLAIMED_FILE, 'and it carries the claimed version: ' + r.tail);
  assert.match(r.out, /put 37\.0\.0 into package\.json after the prep/, 'and the tool says it wrote it: ' + r.tail);
  assert.match(r.module, /^(?:BASEFILE|WHOLEFILE)_\d+ = "package\.json /m, 'and the module declares it, so the gate authorises the bytes the tool wrote: ' + r.tail);
  console.log('PASS a prep that resets the tree does not take the version with it: the commit carries ' + CLAIMED_FILE);
}

// 2. a round that already carries the claimed version keeps its own bytes, and is not declared twice
{
  const r = landing('b-already-carries', { bump: CLAIMED_FILE });
  assert.match(r.out, /LANDED commit=/, 'the landing reached its finish line: ' + r.tail);
  assert.equal(versionOf(r.commit['package.json']), CLAIMED_FILE, 'the commit carries the round\'s own bump: ' + r.tail);
  assert.match(r.out, /already carries 37\.0\.0/, 'and the tool says the round kept its own bytes: ' + r.tail);
  const decls = (r.module.match(/^(?:BASEFILE|WHOLEFILE)_\d+ = "package\.json /gm) || []).length;
  assert.equal(decls, 1, 'the module declares package.json exactly once - the landing did not declare it again over the round\'s own: ' + r.tail);
  console.log('PASS a round that carries the claimed version keeps its own bytes, declared once');
}

// 3. 13065's shape: the round set a version of its own, and the landing leaves it alone
{
  const r = landing('c-round-set-its-own', { bump: OWN });
  assert.match(r.out, /LANDED commit=/, 'the landing reached its finish line: ' + r.tail);
  assert.equal(versionOf(r.commit['package.json']), OWN, 'the round\'s own version is not overwritten: ' + r.tail);
  assert.doesNotMatch(r.out, /put 37\.0\.0 into package\.json/, 'the landing did not write its claimed version over the round\'s: ' + r.tail);
  assert.match(r.out, /set for itself/, 'and it says it left the round\'s version alone: ' + r.tail);
  console.log('PASS a round that set its own version keeps it, and the landing says so');
}
