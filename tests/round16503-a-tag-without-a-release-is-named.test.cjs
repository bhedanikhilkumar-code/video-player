// GUARD-BUDGET: 20 s - measured 1 s in this box's own pool on 2026-12-30 (one python import), plus margin.
// Round 16503 (w13), from main and v378.2: a tag on origin with no Release is named.
//
// v378.2's tag was cut and its Release never arrived - fifteen package-release runs, every one a success, and no Release for the tag -
// and the sweep said nothing, because the only thing it asked was whether the tag existed. "Tag hai par Release nahi" stayed
// invisible for good. This drives the sweep with a merge whose tag exists and whose Release does not, and asks what a person asks:
// does it say so?
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const py = [
  'import importlib.util, io, sys, contextlib, urllib.error',
  'spec = importlib.util.spec_from_file_location("landmod", sys.argv[1])',
  'm = importlib.util.module_from_spec(spec)',
  'try:',
  '    spec.loader.exec_module(m)',
  'except SystemExit:',
  '    pass',
  'm.recent_merge_shas = lambda tok, limit=20: ["a" * 40]',
  'm.version_in_commit = lambda tok, sha: "378.2.0"',
  'm.tag_name_for = lambda v: "v378.2"',
  'm.tags_on_origin = lambda root: ["v378.2"]',
  'def fake_api(method, path, body=None, tok=None, quiet=False):',
  '    raise urllib.error.HTTPError(path, 404, "Not Found", {}, None)',
  'm.api = fake_api',
  'buf = io.StringIO()',
  'with contextlib.redirect_stdout(buf):',
  '    m.sweep_untagged_merges(None, publish=False)',
  'print(buf.getvalue())',
].join('\n');

const out = execFileSync('python3', ['-c', py, path.join(ROOT, 'scripts', 'land.py')], { encoding: 'utf8' });
assert.match(out, /no Release names it/, 'the sweep should say a tag on origin has no Release, and it said: ' + out.slice(0, 400));
assert.match(out, /v378\.2/, 'the line should name the tag, and it said: ' + out.slice(0, 400));
assert.match(out, /a tag alone is not a release/, 'the line should say why it matters, and it said: ' + out.slice(0, 400));

console.log('round 16503: a tag on origin with no Release is named by the sweep');
