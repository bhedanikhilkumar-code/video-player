// Round 15502 (w19): a repair run of the release reads the repair ref's helper scripts, not only its publish script.
//
// Run 52361340881 was dispatched for tag v173.9 with scripts_ref: main and still failed with "v173.9 does not name a
// round": the workflow executed .release-scripts/scripts/publish-release.sh, and that script calls
// scripts/release-notes.py relative to the checkout root, which is the tag's tree. The repair copy was executed and never
// read. This guard holds both halves: the workflow replaces the scripts tree the helpers are read from, and the publish
// script really does call them by that relative path - which is what makes the replacement the fix rather than decoration.
const test = require('node:test');
const assert = require('node:assert');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const WORKFLOW = path.join(ROOT, '.github', 'workflows', 'package-release.yml');
const PUBLISH = path.join(ROOT, 'scripts', 'publish-release.sh');

test('the workflow replaces the scripts tree the publish script reads its helpers from', () => {
  const text = fs.readFileSync(WORKFLOW, 'utf8');
  const step = text.indexOf('Take the release scripts from the repair ref');
  assert.ok(step > 0, 'the repair step is in the workflow');
  const publishStep = text.indexOf('Verify signed source, stage release, publish package');
  assert.ok(publishStep > step, 'and the publish step comes after it');
  const between = text.slice(step, publishStep);
  assert.ok(between.includes('cp -a .release-scripts/scripts/. scripts/'),
    'the repair ref\'s scripts are copied over the ones the helpers are read from, before anything is published');
  assert.ok(between.indexOf('git archive FETCH_HEAD scripts') < between.indexOf('cp -a .release-scripts/scripts/. scripts/'),
    'and the copy happens after the archive is taken, not before');
});

test('the publish script calls its helpers by the path the replacement fixes', () => {
  const text = fs.readFileSync(PUBLISH, 'utf8');
  for (const helper of ['scripts/release-notes.py', 'scripts/check-release-assets.py', 'scripts/check-packed-parity.sh']) {
    assert.ok(text.includes(helper), 'publish-release.sh calls ' + helper + ' relative to the checkout root, so the repair copy has to land there');
  }
});

test('the replacement really does put the repair ref\'s script where the helper is read', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'repair-scripts-'));
  fs.mkdirSync(path.join(dir, '.release-scripts', 'scripts'), { recursive: true });
  fs.mkdirSync(path.join(dir, 'scripts'), { recursive: true });
  fs.writeFileSync(path.join(dir, '.release-scripts', 'scripts', 'release-notes.py'), 'print("repair ref")\n');
  fs.writeFileSync(path.join(dir, 'scripts', 'release-notes.py'), 'print("tag tree")\n');
  fs.writeFileSync(path.join(dir, 'scripts', 'only-in-the-tag.sh'), 'tag only\n');
  execFileSync('sh', ['-c', 'cp -a .release-scripts/scripts/. scripts/'], { cwd: dir });
  const now = fs.readFileSync(path.join(dir, 'scripts', 'release-notes.py'), 'utf8');
  assert.equal(now, 'print("repair ref")\n', 'the helper path now holds the repair ref\'s script');
  assert.ok(fs.existsSync(path.join(dir, 'scripts', 'only-in-the-tag.sh')),
    'and a file only the tag had is left alone - the copy adds and replaces, it does not empty the tree');
});
