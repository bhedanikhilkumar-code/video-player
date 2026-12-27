#!/usr/bin/env node
// GUARD-BUDGET: 40
// Round 14232 (w22): a hole in the trail is named in the release run's own summary, and the run stays red for it.
//
// The release job ran the check, so a hole turned the run red - and that red lived in a log, with the reason two hundred lines up.
// This drives the workflow's own shell block: a failing check must write a section into $GITHUB_STEP_SUMMARY that names the round,
// and must keep the failing exit code. The check itself is replaced by a fixture here, so the guard never asks GitHub anything.
const test = require('node:test');
const assert = require('node:assert');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const ROOT = path.resolve(process.argv[2] || path.join(__dirname, '..'));
const WORKFLOW = path.join(ROOT, '.github', 'workflows', 'package-release.yml');

// The run block of the step that calls the trail check, with the workflow's own expressions made plain.
function stepScript() {
  const yml = fs.readFileSync(WORKFLOW, 'utf8');
  const at = yml.indexOf('check-release-trail.py --count');
  assert.ok(at > 0, 'package-release.yml does not run check-release-trail.py --count');
  const start = yml.lastIndexOf('        run: |', at);
  assert.ok(start > 0, 'the trail step is not a run block, so this guard cannot read it');
  const body = yml.slice(start + '        run: |'.length, at + 4000).split('\n');
  const lines = [];
  for (const line of body) {
    if (line.trim() && !line.startsWith('          ')) break;
    lines.push(line.slice(10));
  }
  return lines.join('\n')
    .replace(/\$\{\{\s*inputs\.tag\s*\}\}/g, 'v1.0')
    .replace(/\$\{\{\s*github\.repository\s*\}\}/g, 'owner/name');
}

function drive(fixtureExit, fixtureText) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'trail-summary-'));
  try {
    fs.mkdirSync(path.join(dir, 'scripts'));
    fs.writeFileSync(path.join(dir, 'scripts', 'check-release-trail.py'),
      '#!/usr/bin/env python3\nimport sys\nsys.stdout.write(' + JSON.stringify(fixtureText) + ')\nsys.exit(' + fixtureExit + ')\n');
    const summary = path.join(dir, 'summary.md');
    fs.writeFileSync(summary, '');
    const script = path.join(dir, 'step.sh');
    fs.writeFileSync(script, stepScript());
    const run = spawnSync('bash', [script], {
      cwd: dir, encoding: 'utf8',
      env: { ...process.env, GITHUB_STEP_SUMMARY: summary, PATH: process.env.PATH },
    });
    return { code: run.status, out: (run.stdout || '') + (run.stderr || ''), summary: fs.readFileSync(summary, 'utf8') };
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

const HOLE = [
  'round   tag      release  registry  verdict',
  '14192   -        -        -         NO TAG',
  '',
  'The release trail has 1 hole(s):',
  '  round 14192 landed as 008c60d7 and has no version tag, so nothing was released for it',
  '',
].join('\n');

test('a failing trail writes the round into the run summary and keeps the run red', () => {
  const r = drive(1, HOLE);
  assert.notEqual(r.code, 0, 'a failing trail left the step green:\n' + r.out);
  assert.match(r.summary, /Release trail: a round landed without a version/,
    'the summary has no trail section:\n' + r.summary);
  assert.match(r.summary, /round 14192 landed as 008c60d7 and has no version tag/,
    'the summary does not name the round:\n' + r.summary);
  assert.match(r.summary, /release-trail-exceptions\.txt/, 'the summary does not say what a declared exception is:\n' + r.summary);
});

test('a clean trail adds nothing to the summary and leaves the step green', () => {
  const r = drive(0, 'round   tag      release  registry  verdict\n14192   v85.0    yes      yes       ok\n\nthe last 25 app round(s) each have a tag, a release and a package\n');
  assert.equal(r.code, 0, 'a clean trail failed the step:\n' + r.out);
  assert.equal(r.summary.trim(), '', 'a clean trail wrote a hole section into the summary:\n' + r.summary);
});
