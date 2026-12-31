// Round 12715 (w4): the prep gets the number from the landing that runs it, and a prep that refuses for its own reason still
// refuses.
//
// w15 lost a gate to this tonight: a prep that needs the number was being told it on the command line, land.py runs the prep
// itself from an environment it builds, and the number was not in it. So the prep refused inside a landing that already held
// the lock. The fix belongs in land.py rather than in each prep, because the thing that runs the prep is the thing that knows
// the number.
//
// Two cases, and the second matters as much as the first: a prep that reads only the environment is handed the number with
// nothing passed to it, and a prep that refuses for a real reason still stops the landing rather than letting it land with an
// empty number.
const assert = require('node:assert/strict');
const { execFileSync, spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const LAND = process.env.VP_LAND_PY || path.join(ROOT, 'scripts', 'land.py');
const STUB = path.join(ROOT, 'tests', 'fixtures', 'land-api-stub.py');
const git = (cwd, ...a) => execFileSync('git', a, { cwd, encoding: 'utf8' }).trim();

// One scratch repo per case: a page the prep edits, the repo's own mkpatch, a stub gate, and a ledger the landing writes into.
function scratch(name) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'prep-env-' + name + '-'));
  const work = path.join(tmp, 'work');
  const bare = path.join(tmp, 'origin.git');
  fs.mkdirSync(path.join(work, 'scripts'), { recursive: true });
  fs.mkdirSync(path.join(work, 'tests'), { recursive: true });
  fs.mkdirSync(path.join(work, 'rounds'), { recursive: true });
  fs.writeFileSync(path.join(work, 'index.html'), '<!doctype html>\n<html><body>\n<p>base</p>\n</body></html>\n');
  // Round 16919 (w4): the manifest the real tree has. This round carries index.html, which is app code, so the landing
  // allocates a version and writes it here - without the file it stops with "the tree this commit would be built from
  // carries no version at all", which is a fixture that stopped matching the tree it stands in for, not a defect.
  fs.writeFileSync(path.join(work, 'package.json'), JSON.stringify({ name: 'video-player', version: '36.2.0' }, null, 2) + '\n');
  fs.writeFileSync(path.join(work, 'rounds', 'NUMBERS.md'),
    '# Round numbers\n\nOne line per number, added by the landing that took it.\n\n| number | lane | date | round |\n'
    + '| --- | --- | --- | --- |\n');
  fs.writeFileSync(path.join(work, 'scripts', 'mkpatch.py'), fs.readFileSync(path.join(ROOT, 'scripts', 'mkpatch.py')));
  // the smoke load needs a browser, and this guard is not about the page booting
  fs.writeFileSync(path.join(work, 'scripts', 'smoke-load.cjs'), "console.log('SMOKE-OK stub load');\n");
  fs.writeFileSync(path.join(work, 'scripts', 'prepush-check.sh'),
    '#!/bin/sh\nprintf "prep-env guard: OK stub gate\\n"\nexit 0\n');

  // The prep reads ONLY the environment: nothing is passed to it, so the number can only come from the landing.
  fs.writeFileSync(path.join(work, 'scripts', 'prep-env.sh'), [
    '#!/bin/sh',
    'set -e',
    'n=${VP_ROUND_NUMBER:-}',
    'if [ -z "$n" ]; then echo "prep: no number in the environment" >&2; exit 3; fi',
    'printf "%s" "$n" > "$PREP_SEEN_FILE"',
    'printf "<!-- round %s -->\\n" "$n" >> index.html',
    'base=$(git rev-parse HEAD)',
    'python3 scripts/mkpatch.py scripts/patch-$n.py "$base" index.html rounds/NUMBERS.md > /dev/null',
    'echo "base $base"',
    'echo "files index.html rounds/NUMBERS.md"',
    'echo "patch scripts/patch-$n.py"',
    'echo "PREP_PATCH scripts/patch-$n.py"',
    '',
  ].join('\n'));

  // A prep that refuses for its own reason, after showing it did get the number.
  fs.writeFileSync(path.join(work, 'scripts', 'prep-refuse.sh'), [
    '#!/bin/sh',
    'printf "%s" "${VP_ROUND_NUMBER:-none}" > "$PREP_SEEN_FILE"',
    'echo "prep: this round is not ready, so it does not re-apply" >&2',
    'exit 3',
    '',
  ].join('\n'));

  fs.writeFileSync(path.join(work, 'tests', 'round1000.cjs'),
    "const fs = require('fs');\n"
    + "const page = fs.readFileSync(require('path').join(__dirname, '..', 'index.html'), 'utf8');\n"
    + "if (!page.includes('<!-- round 1000 -->')) { console.error('the page does not carry the round marker'); process.exit(1); }\n"
    + "console.log('round 1000: the page carries the round marker');\n");

  git(work, 'init', '-q', '-b', 'main');
  git(work, 'config', 'user.email', 'guard@example.invalid');
  git(work, 'config', 'user.name', 'guard');
  git(work, 'add', '-A');
  git(work, 'commit', '-qm', 'base');
  const base = git(work, 'rev-parse', 'HEAD');
  git(tmp, 'init', '-q', '--bare', bare);
  git(work, 'remote', 'add', 'origin', bare);
  git(work, 'push', '-q', 'origin', 'main');
  git(work, 'fetch', '-q', 'origin');

  const msg = path.join(tmp, 'message.txt');
  const ttl = path.join(tmp, 'title.txt');
  const body = path.join(tmp, 'body.txt');
  fs.writeFileSync(msg, 'Round 1000: the prep gets the number from the landing that runs it\n\nThe number is exported into the prep.\n');
  fs.writeFileSync(ttl, 'Round 1000: the prep gets the number from the landing that runs it\n');
  fs.writeFileSync(body, 'The number is exported into the prep.\n');
  return { tmp, work, base, msg, ttl, body, log: path.join(tmp, 'calls.json'),
    seen: path.join(tmp, 'seen.txt') };
}

function runLanding(s, prep) {
  const args = [LAND, '--repo-dir', s.work, '--branch', 'lane4/prep-env', '--base', s.base, '--lane', 'w4',
    '--message-file', s.msg, '--title-file', s.ttl, '--body-file', s.body,
    '--files', 'index.html', 'rounds/NUMBERS.md', '--prep', prep, '--test', 'tests/round1000.cjs'];
  return spawnSync('python3', args, {
    cwd: s.work, encoding: 'utf8', timeout: 100000,
    env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1', VP_CALL_BUDGET: '900', VP_LAND_REEXEC: '1',
      VP_LAND_API_STUB: STUB, VP_LAND_API_STUB_MAIN: s.base, VP_LAND_API_STUB_LOG: s.log,
      VP_LAND_API_STUB_BASE_VERSION: '36.2.0',
      PREP_SEEN_FILE: s.seen },
  });
}

const graphql = (logPath) => (fs.existsSync(logPath) ? JSON.parse(fs.readFileSync(logPath, 'utf8')) : [])
  .filter((c) => c.path === '/graphql');

// 1. the case that must work: the prep is passed nothing and still knows the number, and the landing lands
const ok = scratch('ok');
const okRun = runLanding(ok, 'sh scripts/prep-env.sh');
const okOut = String(okRun.stdout || '') + String(okRun.stderr || '');
assert.equal(okRun.status, 0, 'a landing whose prep reads the number from the environment should land: ' + okOut.slice(-900));
// the number the prep actually received, written by the prep itself - not a sentence in the landing's output
const okSeen = fs.existsSync(ok.seen) ? fs.readFileSync(ok.seen, 'utf8').trim() : '<the prep never wrote it>';
assert.equal(okSeen, '1000',
  'the prep should have been handed the number the landing took, without being passed anything: ' + okOut.slice(-600));
const okCommits = graphql(ok.log);
assert.ok(okCommits.length >= 1, 'the landing should have made a commit through the stub');
const okAdditions = okCommits[0].body.variables.input.fileChanges.additions;
const page = (okAdditions.find((a) => a.path === 'index.html') || {}).contents || '';
const decoded = Buffer.from(String(page), 'base64').toString('utf8');
assert.ok(decoded.includes('<!-- round 1000 -->'),
  'the committed page should carry the marker the prep wrote with that number');

// 2. the case that must still refuse: the prep has the number and refuses for its own reason, so nothing lands
const bad = scratch('refuse');
const badRun = runLanding(bad, 'sh scripts/prep-refuse.sh');
const badOut = String(badRun.stdout || '') + String(badRun.stderr || '');
assert.notEqual(badRun.status, 0, 'a prep that refuses should stop the landing: ' + badOut.slice(-600));
const badSeen = fs.existsSync(bad.seen) ? fs.readFileSync(bad.seen, 'utf8').trim() : '<the prep never wrote it>';
assert.equal(badSeen, '1000',
  'the refusing prep should have been given the number too, so the refusal is its own reason: ' + badOut.slice(-600));
assert.ok(/--prep command failed/.test(badOut), 'the landing should say the prep failed: ' + badOut.slice(-600));
assert.equal(graphql(bad.log).length, 0, 'nothing should have been committed when the prep refused');

fs.rmSync(ok.tmp, { recursive: true, force: true });
fs.rmSync(bad.tmp, { recursive: true, force: true });
console.log('round 12715: the prep gets the number from the landing, and a prep that refuses for its own reason still refuses');
