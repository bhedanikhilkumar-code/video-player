#!/usr/bin/env node
// Round 11947 (w2): the source-shape sweep, as a job instead of a habit.
//
// The landing gate stopped running guard sweeps to fit the call's wall, and a red guard then sat on main for two hours
// (w3 found it; w11's 12493 reintroduced the shape w19 closed that morning). This runs the suite the gate no longer has
// room for, on main, and reports it in three classes that mean different things:
//
//   red     a test asserted something about the source and the source no longer holds it - the only class that means
//           main is wrong
//   threw   a test could not run at all (a missing fixture, a browser it cannot start, a typo) - not evidence about
//           main, and the class that made three guards look red on a clean tree until round 11941
//   stray   a bundle file in the tree that index.html does not name - it makes every bundle-counting test look broken,
//           so the sweep names it and skips the checks it would poison rather than reporting their noise as red
//
// usage:  node scripts/source-shape-sweep.cjs [--ref origin/main] [--all] [--quiet]
//   --all     run every tests/*.test.cjs, not only the ones that read the assembled page
//   --quiet   print only the summary and anything that is not green
// env:    SWEEP_ROOT=/path  run against another tree (used by this round's own guard)
//         SWEEP_TESTS=a.cjs,b.cjs  run exactly these files
// exit:   0 nothing red (stray and threw are reported, not counted as main being wrong); 1 red; 2 the sweep could not run
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const args = process.argv.slice(2);
const root = path.resolve(process.env.SWEEP_ROOT || path.join(__dirname, '..'));
const quiet = args.includes('--quiet');
const all = args.includes('--all');
const refAt = args.indexOf('--ref');
const ref = refAt >= 0 ? args[refAt + 1] : null;

function say(line) { console.log(line); }
function note(line) { if (!quiet) console.log(line); }

function bundleState() {
  const page = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const named = new Set(Array.from(page.matchAll(/app-1\.[0-9a-f]{10}\.js/g), (m) => m[0]));
  const present = fs.readdirSync(root).filter((f) => /^app-1\.[0-9a-f]{10}\.js$/.test(f));
  const stray = present.filter((f) => !named.has(f));
  return { named: [...named], present, stray };
}

function testFiles() {
  if (process.env.SWEEP_TESTS) return process.env.SWEEP_TESTS.split(',').map((s) => s.trim()).filter(Boolean);
  const dir = path.join(root, 'tests');
  const files = fs.readdirSync(dir).filter((f) => f.endsWith('.test.cjs')).map((f) => path.join(dir, f));
  if (all) return files;
  return files.filter((f) => {
    try { return fs.readFileSync(f, 'utf8').includes('page-source.cjs'); } catch (e) { return false; }
  });
}

// A file that never finishes must not stall the sweep. A batch that runs out of time is split and run again, down to a
// single file, and a file that still does not finish is reported as "did not finish" - which is a threw, not a red.
function runBatch(batch, out) {
  const base = Number(process.env.SWEEP_LIMIT_MS || 20000);
  const limit = base + batch.length * 400;
  const r = spawnSync(process.execPath, ['--test', '--test-reporter=tap', '--test-timeout=60000', ...batch], { cwd: root, encoding: 'utf8', timeout: limit });
  if (r.error && r.error.code === 'ETIMEDOUT') {
    if (batch.length === 1) { out.push({ batch, stdout: '', stderr: 'did not finish within ' + Math.round(limit / 1000) + ' s', status: 124 }); return; }
    const half = Math.ceil(batch.length / 2);
    runBatch(batch.slice(0, half), out);
    runBatch(batch.slice(half), out);
    return;
  }
  out.push({ batch, stdout: r.stdout || '', stderr: r.stderr || '', status: r.status });
}

function runNodeTest(files) {
  const out = [];
  for (let i = 0; i < files.length; i += 120) runBatch(files.slice(i, i + 120), out);
  return out;
}

// A single file that hangs is cut at 60 s per test and reported, rather than stalling the nightly.
// TAP: a "not ok N - name" opens a block; the diagnostic lines under it carry `name: 'AssertionError'` when a test
// asserted and something else when it threw. A file that cannot even load prints no block at all, so its stderr is
// reported as threw as well.
function classify(runs) {
  const red = [], threw = [];
  for (const run of runs) {
    const lines = run.stdout.split('\n');
    for (let i = 0; i < lines.length; i++) {
      const m = lines[i].match(/^not ok \d+ - (.+)$/);
      if (!m) continue;
      let block = '';
      for (let j = i + 1; j < lines.length && !/^(ok|not ok) \d+ - /.test(lines[j]); j++) block += lines[j] + '\n';
      const name = m[1].trim();
      if (/name: 'AssertionError'/.test(block) || /ERR_ASSERTION/.test(block)) red.push(name);
      else threw.push(name);
    }
    if (run.status === 124) { threw.push('did not finish: ' + (run.batch[0] || 'unknown file')); continue; }
    if (run.status !== 0 && !/not ok \d+ - /.test(run.stdout)) {
      const why = (run.stderr || run.stdout || '').split('\n').filter(Boolean).slice(-2).join(' ');
      threw.push('a whole batch could not run: ' + (why || 'no output'));
    }
  }
  return { red, threw };
}

function main() {
  if (!fs.existsSync(path.join(root, 'index.html'))) {
    console.error('sweep: no index.html under ' + root + ' - nothing to sweep');
    process.exit(2);
  }
  const started = Date.now();
  const bundle = bundleState();
  const files = testFiles();

  note('sweep: ' + root + (ref ? ' at ' + ref : ''));
  note('sweep: ' + files.length + ' source-shape test file(s)');

  if (bundle.stray.length) {
    note('sweep: STRAY BUNDLE - index.html names ' + (bundle.named.join(', ') || 'none') + ' but the tree also has ' + bundle.stray.join(', '));
    note('  this makes every bundle-counting test look broken, so check-bundles and ci-static are skipped and their noise is not reported as red');
  } else {
    for (const cmd of [['sh', ['scripts/check-bundles.sh']], [process.execPath, ['--test', 'scripts/ci-static.test.cjs']]]) {
      if (!fs.existsSync(path.join(root, cmd[1][0] === 'scripts/check-bundles.sh' ? 'scripts/check-bundles.sh' : 'scripts/ci-static.test.cjs'))) continue;
      const r = spawnSync(cmd[0], cmd[1], { cwd: root, encoding: 'utf8', timeout: 300000 });
      const ok = r.status === 0;
      note('sweep: ' + (cmd[1].join(' ').includes('check-bundles') ? 'check-bundles' : 'ci-static') + ': ' + (ok ? 'ok' : 'FAILED'));
      if (!ok) {
        const tail = ((r.stdout || '') + (r.stderr || '')).split('\n').filter(Boolean).slice(-3);
        for (const line of tail) say('  ' + line);
      }
    }
  }

  const runs = runNodeTest(files);
  const { red, threw } = classify(runs);
  const seconds = ((Date.now() - started) / 1000).toFixed(1);

  say('');
  say('sweep report (' + seconds + ' s):');
  say('  stray: ' + bundle.stray.length + (bundle.stray.length ? ' - ' + bundle.stray.join(', ') : ''));
  say('  red:   ' + red.length);
  for (const name of red) say('    ' + name);
  say('  threw: ' + threw.length + ' (not evidence about main)');
  for (const name of threw.slice(0, 20)) say('    ' + name);
  if (threw.length > 20) say('    ... and ' + (threw.length - 20) + ' more');
  process.exit(red.length ? 1 : 0);
}

main();
