// GUARD-BUDGET: 60 s - this guard launches a browser twice and takes 16.5 to 16.9 s alone on an idle box; the sweep runs six
// guards at once on one CPU, where the same work takes about four times as long, so twenty seconds killed it there. The number
// is the alone time with a margin for the sweep, not a guess at what the assertions cost.
//
// Round 8592: the budget said 12 s and the guard took 16.1 s alone on an idle box, so it was being skipped for a budget that was
// never true. Measured three times at load average 0.09 to 0.19: 17.1 s, 16.5 s, 16.3 s. The assertion did not get slower - the page
// boot did - so the number is re-declared from the measurement with a margin rather than the assertion being cut down to fit a guess.
//
// Round 11114 (w4), from main through w15's landing: 20 s was still a budget measured alone, and the sweep killed this guard at it -
// "DID NOT RUN, killed at its 20.0 s budget" on a landing where it was one of 57 guards naming a touched file. Re-measured today on a
// quiet box: 16.9 s and 16.5 s, twice, exit 0 both times, so the guard is fine and the budget was the defect. Sixty seconds is about
// three and a half times the alone time, which is the margin the sweep's six-at-once contention has cost every other guard tonight.
//
// Round 8501 (worker 4), tooling: a tree that throws while it loads fails the landing before any test runs.
//
// Round 9882 was green on its own assertion and dead at boot: worker 15's patch threw "fvShow206 is not defined" while
// the page was still starting, the harness waited for a ready signal that never came, and it reported a closed page
// after two minutes - which read as a harness fault for two hours. Ten seconds of a plain load names it.
const assert = require('node:assert/strict');
const { execFileSync, spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const script = path.join(root, 'scripts', 'smoke-load.cjs');

// The verdict, without a browser: an empty list is a clean load, and the first error is the line.
const v = JSON.parse(execFileSync('node', ['-e',
  'const s=require(' + JSON.stringify(script) + ');console.log(JSON.stringify([s.verdict([]), s.verdict(["pageerror: fvShow206 is not defined"])]))'],
  { encoding: 'utf8' }));
assert.equal(v[0].ok, true, 'no errors is a clean load: ' + JSON.stringify(v[0]));
assert.match(v[0].line, /^SMOKE-OK/, 'and says so: ' + v[0].line);
assert.equal(v[1].ok, false, 'an error is a dirty load: ' + JSON.stringify(v[1]));
assert.match(v[1].line, /^SMOKE-FAIL pageerror: fvShow206 is not defined/, 'and names the first one: ' + v[1].line);

// The real page loads clean, in the tree being landed.
const clean = spawnSync('node', [script, '--root', root, '--wait', '1500'], { encoding: 'utf8', timeout: 90000 });
assert.equal(clean.status, 0, 'the app loads clean: ' + clean.stdout + clean.stderr);
assert.match(clean.stdout, /SMOKE-OK/, 'and the script says so: ' + clean.stdout);

// And a tree that throws while it loads fails, with the error the page actually threw - the 9882 shape.
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'round8501-'));
// Round 8506: the page comes from tests/page-source.cjs, so this copy is the page the browser assembles rather than the
// source page with its script still external - which matters here, because the error has to be injected into a page that
// actually carries the app.
const html = require('./page-source.cjs')()
  .replace('</head>', '<script>throw new Error("fvShow206 is not defined");</script></head>');
fs.writeFileSync(path.join(dir, 'index.html'), html);
for (const f of fs.readdirSync(root)) {
  if (/^app-\d+\.[0-9a-f]+\.js$/.test(f)) fs.copyFileSync(path.join(root, f), path.join(dir, f));
}
const dirty = spawnSync('node', [script, '--root', dir, '--wait', '1500'], { encoding: 'utf8', timeout: 90000 });
assert.equal(dirty.status, 1, 'a tree that throws on load fails: ' + dirty.stdout + dirty.stderr);
assert.match(dirty.stdout, /SMOKE-FAIL pageerror: fvShow206 is not defined/, 'and names the page error: ' + dirty.stdout);

// The wiring: the load runs before the round's test, and a failure stops the landing rather than continuing to it.
const source = fs.readFileSync(path.join(root, 'scripts', 'land.py'), 'utf8');
assert.ok(source.indexOf('smoke-load.cjs') < source.indexOf("print('land: running ' + t)"),
  'the plain load runs before the round test');
assert.match(source, /the tree does not load cleanly, so nothing was committed and no test was run/,
  'and a dirty load stops the landing with that sentence');
console.log('round8501: a clean tree loads and passes, a tree that throws on load fails before any test');
