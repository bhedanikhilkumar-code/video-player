// GUARD-BUDGET: 10 s - measured 0.2 s in this box's own pool on 2026-12-30 (two file reads), plus margin.
// Round 16497 (w13), from main: the post-merge bundle check runs on every file that can break it.
//
// .github/workflows/bundle-names.yml runs scripts/check-bundles.sh on a merge to main, and its paths list is meant to be exactly
// the files that can produce the drift. scripts/bundles.manifest was not one of them, and the check reads it to compare each
// bundle's name against its bytes - so a merge that rewrote the manifest without touching a bundle ran no check at all, and the
// drift it made was found by the next lane's gate instead of by the run that made it.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const workflow = fs.readFileSync(path.join(ROOT, '.github/workflows/bundle-names.yml'), 'utf8');
const script = fs.readFileSync(path.join(ROOT, 'scripts/check-bundles.sh'), 'utf8');

// The paths the workflow triggers on, as written.
const paths = [];
const start = workflow.indexOf('paths:');
assert.ok(start >= 0, 'the workflow should say which paths it runs on');
for (const line of workflow.slice(start).split('\n').slice(1)) {
  const m = line.match(/^\s*-\s*'([^']+)'\s*$/);
  if (m) paths.push(m[1]);
  else if (line.trim() && !/^\s*#/.test(line) && !/^\s*-/.test(line)) break;
}
assert.ok(paths.length >= 3, 'the workflow should name its paths, got ' + JSON.stringify(paths));

// Every file the check reads besides the bundles it finds for itself.
const reads = ['index.html', 'scripts/bundles.manifest'];
for (const file of reads) {
  assert.ok(script.includes(file), 'this guard is written for a check that reads ' + file);
  assert.ok(paths.includes(file),
    'the post-merge check reads ' + file + ' and the workflow does not run on it, so a merge that only changes ' + file
    + ' is never checked. Paths: ' + JSON.stringify(paths));
}
assert.ok(paths.some((p) => p === 'app-*.js'), 'the workflow should still run on a bundle, and its paths are ' + JSON.stringify(paths));

console.log('round 16497: the post-merge bundle check runs on every file it reads - the bundles, the page and the manifest');
