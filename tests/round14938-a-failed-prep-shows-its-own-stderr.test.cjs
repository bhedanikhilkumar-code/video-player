// GUARD-BUDGET: 90 s
// Round w13, from main and w3: a prep that fails says why, and the abort shows it.
//
// Every prep abort printed (stdout + stderr)[-12:]. A prep that dies says why near the top of its stderr - a traceback, a git
// refusal, a missing module - and the last twelve lines are the tail of whatever it printed after that, so the reason was cut
// off. w3 spent a morning reading an abort that named nothing. This asks what a lane sees: a prep that dies after printing
// its reason, and an abort that carries the reason.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { fixtureRepo } = require('./fixture-repo.cjs');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'r-prepstderr-'));
const fx = fixtureRepo();
try {
  const prep = path.join(dir, 'prep-fails.sh');
  // The reason first, then forty lines of noise after it - which is what a real prep does when it dies inside a tool.
  const noise = Array.from({ length: 40 }, (_, i) => 'printf "noise line %d\\n" >&2' % (i + 1));
  fs.writeFileSync(prep, ['#!/bin/sh',
    'printf "PREP-REASON: the module /tmp/patch-99999.py is not there, so nothing could be applied\\n" >&2',
    ...noise,
    'exit 1', ''].join('\n').replace(/%d/g, '%d'));
  fs.chmodSync(prep, 0o755);
  const msg = path.join(dir, 'm.txt'), title = path.join(dir, 't.txt'), body = path.join(dir, 'b.txt');
  fs.writeFileSync(msg, 'Round 99572 (w13): a prep that fails says why\n');
  fs.writeFileSync(title, 'Round 99572 (w13): a prep that fails says why\n');
  fs.writeFileSync(body, 'probe\n');
  fs.writeFileSync(path.join(fx.dir, 'docs', 'probe-prep-stderr.js'), 'window.PREP_STDERR = 1;\n');
  const out = fx.run(['--branch', 'w13/99572-prep-stderr', '--base', fx.head, '--lane', 'w13',
    '--message-file', msg, '--title-file', title, '--body-file', body,
    '--files', 'docs/probe-prep-stderr.js', '--prep', 'sh ' + prep], { env: { ...fx.env, VP_GUARDS_PER_ROUND: '1' }, timeout: 80000 });
  const said = String(out.stdout || '') + String(out.stderr || '');
  fs.writeFileSync(path.join(os.tmpdir(), 'r-prepstderr-said.txt'), said);
  assert.match(said, /--prep command failed/, 'the prep must fail for this guard to mean anything: ' + said.slice(-800));
  assert.match(said, /PREP-REASON/,
    'the abort must carry the prep\'s own reason - it is the first line of its stderr, and printing only the last twelve '
    + 'lines of stdout+stderr cuts it off. The lane saw: ' + said.slice(-1400));
} finally {
  try { fx.cleanup(); } catch (e) { /* already gone */ }
}

console.log('ok - a failed prep shows its own stderr in the abort');
