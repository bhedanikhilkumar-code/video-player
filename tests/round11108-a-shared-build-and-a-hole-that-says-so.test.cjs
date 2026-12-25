// GUARD-BUDGET: 60 s - it runs two builds and the shipped-page scan, and each of those is seconds alone
/* Round 11108, from main through w11: seven guards build dist/ when it is absent, and scripts/package-static.mjs did
   `rm -rf dist` and then wrote into it file by file. The guard stage runs up to 24 guards at once, so the first landing
   after a clean tree had several of them building over each other: 9692 read a page whose language packs had been
   swapped underneath it and reported "5 literal keys would reach a reader as English", which accuses the tree of a
   missing translation that is not missing. Measured cold on one commit: 9692 alone passes (4968 keys, 11843 rows);
   9692 beside 9170 fails with exactly those 5 keys.

   The build now writes into .dist-build-<pid>/ and publishes by rename, under a lock, so a reader sees either no dist
   or a complete one, and a second builder waits for the first instead of writing into the same tree. This test drives
   the failure: two builds at once, then the shipped-page scan over what they left, plus the reuse case (a build that
   finds a fresh artifact of the same inputs does no work and says so).
*/
const {spawnSync, execFileSync} = require('child_process');
const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '..');
const build = path.join(root, 'scripts', 'package-static.mjs');
const dist = path.join(root, 'dist', 'video-player');
const fails = [];

function runBuild() {
  return new Promise((resolve) => {
    const {spawn} = require('child_process');
    const child = spawn('node', [build], {cwd: root});
    let out = '';
    child.stdout.on('data', (d) => { out += d; });
    child.stderr.on('data', (d) => { out += d; });
    child.on('close', (code) => resolve({code, out}));
  });
}

(async () => {
  fs.rmSync(path.join(root, 'dist'), {recursive: true, force: true});

  const [a, b] = await Promise.all([runBuild(), runBuild()]);
  if (a.code !== 0) fails.push('the first of two concurrent builds exited ' + a.code + ': ' + a.out.slice(-300));
  if (b.code !== 0) fails.push('the second of two concurrent builds exited ' + b.code + ': ' + b.out.slice(-300));

  const built = fs.existsSync(path.join(dist, 'index.html'));
  if (!built) {
    fails.push('two builds left no complete dist/video-player');
  } else {
    const html = fs.readFileSync(path.join(dist, 'index.html'), 'utf8');
    const packs = [...html.matchAll(/lang-(?:hi|gu)\.[0-9a-f]+\.js/g)].map((m) => m[0]);
    const named = [...new Set(packs)];
    const missing = named.filter((f) => !fs.existsSync(path.join(dist, f)));
    const present = fs.readdirSync(dist).filter((f) => /^lang-hi\.[0-9a-f]+\.js$/.test(f));
    if (missing.length) fails.push('the page names a language pack that is not in the artifact: ' + missing.join(', '));
    if (present.length > 1) fails.push('the artifact carries ' + present.length + ' Hindi packs (' + present.join(', ') + '), so one build left its files behind another');
    if (named.length !== packs.length) fails.push('the page names more than one build\'s packs: ' + named.join(', '));

    // the failure this round exists for, end to end: the scan that w11 saw go red under load
    const scan = spawnSync('node', [path.join(root, 'tests', 'round9692-the-shipped-page-keeps-every-row.test.cjs')],
      {cwd: root, encoding: 'utf8'});
    if (scan.status !== 0) {
      fails.push('the shipped-page scan failed on the artifact two concurrent builds left: ' +
        (scan.stderr || scan.stdout || '').split('\n').slice(0, 4).join(' | '));
    }
  }

  // reuse: a build over an artifact of the same inputs does no work, and says so
  const info = path.join(dist, 'BUILD-INFO.json');
  const before = fs.existsSync(info) ? fs.readFileSync(info, 'utf8') : '';
  const again = await runBuild();
  const after = fs.existsSync(info) ? fs.readFileSync(info, 'utf8') : '';
  if (again.code !== 0) fails.push('the reuse build exited ' + again.code + ': ' + again.out.slice(-300));
  if (before !== after) fails.push('a second build over unchanged inputs rewrote the artifact, so it did the work twice');
  if (!/reused/.test(again.out)) fails.push('a build that did no work did not say so: ' + JSON.stringify(again.out.slice(0, 200)));


  // the desk's own holes: a .py change selects guards now, and a killed guard says it did not run
  const deskPy = [
    "import importlib.util, json",
    "spec = importlib.util.spec_from_file_location('land', 'scripts/land.py')",
    "m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)",
    "print(json.dumps({'exts': list(m.GUARDED_EXTENSIONS), 'skip': m.skipped_sentence('tests/round684-shape.test.cjs', 30.0)}))",
  ].join("\n");
  const desk = JSON.parse(execFileSync('python3', ['-c', deskPy], {cwd: root, encoding: 'utf8'}));
  for (const want of ['.py', '.mjs', '.cjs', '.html', '.js']) {
    if (desk.exts.indexOf(want) < 0) fails.push('a landing that changes a ' + want + ' file selects no guards: ' + want + ' is not in GUARDED_EXTENSIONS');
  }
  if (desk.skip.indexOf('DID NOT RUN') < 0) fails.push('a guard killed at its budget is not reported as not having run: ' + JSON.stringify(desk.skip));
  if (desk.skip.indexOf('round684-shape') < 0) fails.push('the not-run line does not name the guard: ' + JSON.stringify(desk.skip));
  if (desk.skip.indexOf('30.0') < 0) fails.push('the not-run line does not say the budget it was killed at: ' + JSON.stringify(desk.skip));

  if (fails.length) {
    console.error('FAIL round11108');
    for (const f of fails) console.error('  - ' + f);
    process.exit(1);
  }
  console.log('OK round11108: two builds at once leave one complete artifact, the shipped page scans clean, a rebuild over the same inputs does nothing, a .py change selects guards, and a killed guard says it did not run');
})();
