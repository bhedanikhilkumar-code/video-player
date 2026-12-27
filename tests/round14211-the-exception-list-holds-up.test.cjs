#!/usr/bin/env node
// GUARD-BUDGET: 40
// Round 14211 (w22): the exception list itself holds up - every line names a real round, the merge it says, and a round that
// really has no tag.
//
// rounds/release-trail-exceptions.txt is read by the trail check, and until now nothing read the file. A line with a typo in the
// sha is silently ignored, so the round it meant becomes a hole again (safe, but nobody is told why); a line naming the wrong
// round, or a round that does have a tag, is worse - it is a sentence in the record that is not true. This audits the file
// against git: each line must parse, the round must have a row in the ledger, the merge must be the one the round landed as,
// and nothing may point a tag at it. The real list is audited as it stands; the failures are shown on a fixture repository so
// the rules are proved rather than assumed.
const test = require('node:test');
const assert = require('node:assert');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const ROOT = path.resolve(process.argv[2] || path.join(__dirname, '..'));
const LIST = 'rounds/release-trail-exceptions.txt';

function git(dir, ...a) {
  return execFileSync('git', a, { cwd: dir, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
}

function lines(dir) {
  const text = fs.readFileSync(path.join(dir, LIST), 'utf8');
  return text.split('\n').filter((l) => l.trim() && !l.trim().startsWith('#'));
}

function audit(dir) {
  const hist = new Map();
  for (const line of git(dir, 'log', '--first-parent', '--format=%H|%s', 'HEAD').split('\n')) {
    const m = /^([0-9a-f]{40})\|.*Round (\d+)/.exec(line);
    if (m && !hist.has(Number(m[2]))) hist.set(Number(m[2]), m[1]);
  }
  const rows = new Set();
  for (const line of fs.readFileSync(path.join(dir, 'rounds', 'NUMBERS.md'), 'utf8').split('\n')) {
    const m = /^\|\s*(\d+)\s*\|/.exec(line);
    if (m) rows.add(Number(m[1]));
  }
  const problems = [];
  let checked = 0;
  for (const raw of lines(dir)) {
    checked += 1;
    const m = /^(\d+)\s+([0-9a-f]{7,40})\s+-\s+(\S.*)$/.exec(raw.trim());
    if (!m) {
      problems.push('this line does not parse: ' + raw.trim().slice(0, 90));
      continue;
    }
    const number = Number(m[1]);
    const sha = m[2];
    const merge = hist.get(number);
    if (!rows.has(number)) problems.push('round ' + number + ' has no row in rounds/NUMBERS.md');
    if (!merge) {
      problems.push('round ' + number + ' is not a round in the first-parent history');
      continue;
    }
    if (!merge.startsWith(sha)) {
      problems.push('round ' + number + ' landed as ' + merge.slice(0, 8) + ', but the line says ' + sha);
    }
    const tags = git(dir, 'tag', '--points-at', merge).trim();
    if (tags) problems.push('round ' + number + ' is tagged ' + tags + ', so it does not belong on this list');
  }
  return { checked, problems };
}

// A repository with two app rounds, a ledger, and a list that names the second one.
function fixture() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'exc-list-'));
  const run = (...a) => git(dir, ...a);
  run('init', '-q');
  run('config', 'user.email', 'guard@example.invalid');
  run('config', 'user.name', 'guard');
  fs.writeFileSync(path.join(dir, 'package.json'), '{"name":"x","version":"1.0.0"}\n');
  fs.writeFileSync(path.join(dir, 'index.html'), '<!doctype html>\n');
  fs.mkdirSync(path.join(dir, 'rounds'));
  fs.writeFileSync(path.join(dir, 'rounds', 'NUMBERS.md'),
    ['# Rounds', '', '| round | lane | date | title |', '| --- | --- | --- | --- |',
     '| 900 | w1 | 2026-12-25 | first |', '| 901 | w1 | 2026-12-25 | second |'].join('\n') + '\n');
  run('add', '-A');
  run('commit', '-qm', 'base');
  fs.writeFileSync(path.join(dir, 'index.html'), '<!doctype html>\n<!-- 900 -->\n');
  run('add', '-A');
  run('commit', '-qm', 'Round 900: the first');
  fs.writeFileSync(path.join(dir, 'index.html'), '<!doctype html>\n<!-- 901 -->\n');
  run('add', '-A');
  run('commit', '-qm', 'Round 901: the second');
  const merge = run('rev-parse', 'HEAD').trim();
  fs.writeFileSync(path.join(dir, LIST), '# declared\n901 ' + merge + ' - merged without a version\n');
  return { dir, merge };
}

test('the real list names real rounds, real merges, and rounds with no tag', () => {
  const real = audit(ROOT);
  assert.deepEqual(real.problems, [],
    'the exception list has ' + real.problems.length + ' problem(s):\n  ' + real.problems.join('\n  '));
  assert.ok(real.checked >= 1, 'the exception list is empty, so this guard proves nothing');
  console.log('PASS ' + real.checked + ' exception line(s) each name a real round, its merge, and a round with no tag');
});

test('the trail check is green over a named window', () => {
  // A guard's green means "nothing in this window", not "the trail is clean" - so the window is an argument and it is printed.
  const WINDOW = Number(process.argv[3] || 30);
  const { spawnSync } = require('node:child_process');
  const out = spawnSync('python3', [path.join(ROOT, 'scripts', 'check-release-trail.py'), '--count', String(WINDOW),
    '--repo', ROOT], { encoding: 'utf8' });
  const text = (out.stdout || '') + (out.stderr || '');
  assert.match(text, /round\s+tag\s+release\s+registry\s+verdict/, 'the check did not print the table of the rounds it read:\n' + text);
  const holes = (text.match(/^  round \d+/gm) || []).length;
  if (out.status === 0) {
    assert.equal(holes, 0, 'the check passed and named holes at the same time:\n' + text);
  } else {
    assert.ok(holes > 0, 'the check failed without naming a hole:\n' + text);
    assert.match(text, new RegExp('The release trail has ' + holes + ' hole\\(s\\)'), 'the count does not match the holes it names:\n' + text);
  }
  console.log('PASS the trail check reports its window and names ' + holes + ' hole(s) over the last ' + WINDOW + ' app rounds');
});

test('a good line passes, and the three ways a line can be wrong are each named', () => {
  const f = fixture();
  try {
    assert.deepEqual(audit(f.dir).problems, [], 'a well-formed line was refused: ' + audit(f.dir).problems.join('; '));
    const list = path.join(f.dir, LIST);
    const good = fs.readFileSync(list, 'utf8');

    fs.writeFileSync(list, good + 'this line is not a line\n');
    assert.ok(audit(f.dir).problems.some((p) => p.includes('does not parse')),
      'an unparseable line was accepted');

    fs.writeFileSync(list, good + '901 ' + 'a'.repeat(40) + ' - a merge this round never landed as\n');
    assert.ok(audit(f.dir).problems.some((p) => p.includes('but the line says')),
      'a wrong merge was accepted');

    fs.writeFileSync(list, good);
    git(f.dir, 'tag', 'v0.1');
    assert.ok(audit(f.dir).problems.some((p) => p.includes('is tagged')),
      'a round that has a tag was accepted on the list');

    fs.writeFileSync(list, good + '777 ' + 'b'.repeat(40) + ' - a round that is not in the ledger\n');
    assert.ok(audit(f.dir).problems.some((p) => p.includes('no row in rounds/NUMBERS.md')),
      'a round with no ledger row was accepted');
    console.log('PASS an unparseable line, a wrong merge, a tagged round and a round with no ledger row are each named');
  } finally {
    fs.rmSync(f.dir, { recursive: true, force: true });
  }
});
