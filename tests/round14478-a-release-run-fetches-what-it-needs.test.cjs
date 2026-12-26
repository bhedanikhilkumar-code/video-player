// Round w13f (w13), from main and the night's release trail: six publish runs ended cancelled after 11 to 18 minutes in
// actions/checkout, because the job fetched 450 MB of history to release one tag; a dispatch for a tag that does not exist
// passed the shape check and died in checkout; and a repair for an old tag ran that tag's own defective scripts.
//
// The workflow is the artifact, so the facts are read from it:
//   the tag must exist before anything is fetched
//   the checkout is shallow (one commit plus tags), not the whole history
//   a repair can name the ref the SCRIPTS come from, defaulting to the tag itself
//   a hole in the release trail warns after a publish that already happened instead of turning it red
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const wf = fs.readFileSync(path.join(root, '.github', 'workflows', 'package-release.yml'), 'utf8');

// 1. the tag is confirmed with ls-remote, and that step comes before the checkout
const confirm = wf.indexOf('git ls-remote --exit-code --tags');
const checkout = wf.indexOf('actions/checkout@v4');
assert.ok(confirm > 0, 'the run confirms the tag with ls-remote before it fetches anything');
assert.ok(checkout > confirm, 'and it does that before the checkout');

// 2. the checkout is shallow: one commit and the tags, not the whole history
const co = wf.slice(checkout, wf.indexOf('actions/setup-node', checkout));
assert.match(co, /fetch-depth:\s*1\b/, 'the checkout takes one commit: ' + co.split('\n').slice(0, 8).join(' | '));
assert.match(co, /fetch-tags:\s*true/, 'and the tags it needs');
assert.equal(/fetch-depth:\s*0\b/.test(co), false, 'the whole history is not fetched for a tag');

// 3. a repair names where the scripts come from, and the default is the tag
assert.match(wf, /scripts_ref:/, 'the workflow takes a scripts_ref input');
const inputBlock = wf.slice(wf.indexOf('scripts_ref:'), wf.indexOf('permissions:'));
assert.match(inputBlock, /default:\s*''/, 'which defaults to empty, so a normal publish runs the tag own scripts');
assert.match(wf, /if:\s*\$\{\{\s*inputs\.scripts_ref != ''\s*\}\}/, 'and only fetches anything when a repair names one');
assert.match(wf, /git archive FETCH_HEAD scripts/, 'it takes scripts/ from that ref, not the tree');
assert.match(wf, /\.release-scripts\/scripts\/publish-release\.sh/, 'and the publish step prefers them');
assert.match(wf, /exec bash scripts\/publish-release\.sh/, 'while a normal run still uses the tag own script');

// 4. a trail hole after a publish warns instead of failing the run
const trail = wf.slice(wf.indexOf('Check the release trail'));
assert.equal(/exit "\$code"/.test(trail), false, 'a trail hole no longer fails a run whose publish already happened');
assert.match(trail, /::warning::The release trail has a hole/, 'it is reported as a warning in the summary');

console.log('ok: the release run fetches one tag, confirms it exists, can borrow main\'s scripts for a repair, and warns on a trail hole');
