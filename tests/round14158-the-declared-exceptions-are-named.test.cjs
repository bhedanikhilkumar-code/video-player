#!/usr/bin/env node
// GUARD-BUDGET: 40
// Round 14158 (w22): a round that merged without a version can be declared, and a declared round is named rather than hidden.
//
// The tag cannot be cut after the fact: GitHub would publish it as the latest release, so a download would get a build older
// than the ones above it. rounds/release-trail-exceptions.txt is the record instead, and this drives the check that reads it -
// a declared round passes and is named, an undeclared one is still red, a line naming the wrong merge is red, and a line whose
// round has since been tagged is red because the list is no longer true.
const test = require('node:test');
const assert = require('node:assert');
const { execFileSync, spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const ROOT = path.resolve(process.argv[2] || path.join(__dirname, '..'));
const CHECK = path.join(ROOT, 'scripts', 'check-release-trail.py');

function fixture(opts = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'trail-exc-'));
  const git = (...a) => execFileSync('git', a, { cwd: dir, encoding: 'utf8' });
  git('init', '-q');
  git('config', 'user.email', 'guard@example.invalid');
  git('config', 'user.name', 'guard');
  fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({ name: '@scope/x', version: '1.0.0' }, null, 2) + '\n');
  fs.writeFileSync(path.join(dir, 'index.html'), '<!doctype html>\n');
  fs.mkdirSync(path.join(dir, 'rounds'));
  fs.writeFileSync(path.join(dir, 'rounds', 'NUMBERS.md'),
    ['# Rounds', '', '| round | lane | date | title |', '| --- | --- | --- | --- |',
     '| 100 | w1 | 2026-12-25 | untagged app round |', '| 101 | w1 | 2026-12-25 | tagged app round |'].join('\n') + '\n');
  git('add', '-A');
  git('commit', '-qm', 'base');
  fs.writeFileSync(path.join(dir, 'index.html'), '<!doctype html>\n<!-- 100 -->\n');
  fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({ name: '@scope/x', version: '1.0.1' }, null, 2) + String.fromCharCode(10));
  git('add', '-A');
  git('commit', '-qm', 'Round 100: the one that merged without a version');
  const untagged = git('rev-parse', 'HEAD').trim();
  if (opts.tagUntagged) git('tag', 'v80.5');
  fs.writeFileSync(path.join(dir, 'index.html'), '<!doctype html>\n<!-- 101 -->\n');
  fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({ name: '@scope/x', version: '1.0.2' }, null, 2) + String.fromCharCode(10));
  git('add', '-A');
  git('commit', '-qm', 'Round 101: the one that was released');
  const tagged = git('rev-parse', 'HEAD').trim();
  git('tag', 'v80.6');
  if (opts.exceptions !== null) {
    const line = opts.exceptions === undefined
      ? `100 ${untagged} - merged without a version; named, not backfilled`
      : opts.exceptions.replace('SHA', untagged).replace('SHA101', tagged);
    fs.writeFileSync(path.join(dir, 'rounds', 'release-trail-exceptions.txt'),
      '# declared\n' + line + '\n');
  }
  return { dir, untagged, tagged };
}

function run(opts) {
  const f = fixture(opts);
  const rel = path.join(f.dir, 'releases.json');
  const reg = path.join(f.dir, 'registry.json');
  fs.writeFileSync(rel, JSON.stringify([{ tag_name: 'v80.6' }]));
  fs.writeFileSync(reg, JSON.stringify({ 'v80.6': true, 'v80.5': true }));
  const out = spawnSync('python3', [CHECK, '--count', '5', '--repo', f.dir,
    '--releases-json', rel, '--registry-json', reg], { encoding: 'utf8' });
  fs.rmSync(f.dir, { recursive: true, force: true });
  return { code: out.status, out: (out.stdout || '') + (out.stderr || ''), sha: f.untagged };
}

test('a round with no tag and no exception is a hole', () => {
  const r = run({ exceptions: null });
  assert.equal(r.code, 1, 'an untagged app round was not a hole:\n' + r.out);
  assert.match(r.out, /round 100 landed as \w+ and has no version tag/, 'the round is not named:\n' + r.out);
});

test('a declared round passes and is named in the output', () => {
  const r = run({});
  assert.equal(r.code, 0, 'a declared exception did not pass:\n' + r.out);
  assert.match(r.out, /declared/, 'the round is not marked declared:\n' + r.out);
  assert.match(r.out, /1 declared exception\(s\): round 100 - merged without a version; named, not backfilled/,
    'the declared exception is not named with its reason:\n' + r.out);
});

test('a line naming a merge the round did not land as is a hole', () => {
  const r = run({ exceptions: '100 ' + 'a'.repeat(40) + ' - wrong merge' });
  assert.equal(r.code, 1, 'a mismatched exception line passed:\n' + r.out);
  assert.match(r.out, /EXCEPTION MISMATCH|names the wrong merge/, 'the mismatch is not named:\n' + r.out);
});

test('a round listed as an exception that has since been tagged is reported', () => {
  const r = run({ tagUntagged: true, exceptions: '100 SHA - listed, but it got a tag after all' });
  assert.equal(r.code, 1, 'a stale exception line passed:\n' + r.out);
  assert.match(r.out, /listed in rounds\/release-trail-exceptions\.txt as an exception, but it is tagged v80\.5/,
    'the stale line is not named:\n' + r.out);
});
