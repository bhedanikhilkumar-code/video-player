// GUARD-BUDGET: 40 s
// Round w13, from main and 14962: a merge whose version nothing named is published by the next landing.
//
// 14962 merged at 535b46819 carrying 124.8.0 and no tag v124.8 existed. A landing publishes only when its file list declares
// package.json, and a call killed between the merge and the publish leaves nothing behind - the resume path needs that round to
// be landed again, and rounds/needs-tag.md only records publishes that were attempted and failed. So the question is asked of
// main itself, at the start of every landing: which of the last merges carries a version no tag names?
//
// The guard hands the sweep a main with two merges - one whose version is tagged, one whose version is not - and asks what it
// publishes: the untagged one, and only that one.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const LAND = path.join(ROOT, 'scripts', 'land.py');
const probe = [
  'import base64, importlib.util, json, sys',
  'spec = importlib.util.spec_from_file_location("land", sys.argv[1])',
  'land = importlib.util.module_from_spec(spec); spec.loader.exec_module(land)',
  'if not hasattr(land, "sweep_untagged_merges"):',
  '    print("SWEEP-MISSING")',
  '    raise SystemExit(0)',
  'tagged, untagged = "a" * 40, "b" * 40',
  'def body(version):',
  '    return {"content": base64.b64encode(json.dumps({"version": version}).encode()).decode()}',
  'def fake_api(method, path, *a, **k):',
  '    if "commits?sha=main" in path:',
  // Round 17618 (w29): recent_merge_shas sweeps only a commit with two parents - a round commit is never a merge, and
  // asking for its tag recorded a debt that did not exist. The stub hands the sweep two merges, not two commits.
  '        parents = [{"sha": "c" * 40}, {"sha": "d" * 40}]',
  '        return [{"sha": tagged, "parents": parents}, {"sha": untagged, "parents": parents}]',
  '    if "contents/package.json" in path:',
  '        return body("124.9.0") if tagged in path else body("124.8.0")',
  '    raise AssertionError("unexpected API call " + path)',
  'land.api = fake_api',
  // Round 17618 (w29): the tagged merge's tag is on origin, and a tag is not a Release - the sweep asks about the
  // Release too, so the stub answers that question instead of raising on a path it did not expect.
  'land.tags_on_origin = lambda root: {"v124.9"}',
  'land.release_exists = lambda tok, tag: tag == "v124.9"',
  'published = []',
  'def fake_publish(tok, sha):',
  '    published.append(sha)',
  '    return "v124.8"',
  'land.publish_release = fake_publish',
  'land.sweep_untagged_merges("stub-token")',
  'print("PUBLISHED %s" % (published,))',
  ''
].join('\n');
const out = execFileSync('python3', ['-c', probe, LAND], { encoding: 'utf8', timeout: 30000 });
fs.writeFileSync(path.join(os.tmpdir(), 'r-sweep-said.txt'), out);
assert.ok(!/SWEEP-MISSING/.test(out),
  'the landing must sweep main for merges whose version no tag names - 14962 merged 124.8.0 with no v124.8 and nothing noticed');
const m = /PUBLISHED (\[.*\])/.exec(out);
assert.ok(m, 'the sweep must say what it published: ' + out);
const published = JSON.parse(m[1].replace(/'/g, '"'));
assert.equal(published.length, 1,
  'exactly one merge is owed a tag - the one whose version no tag names, not the one already published: ' + out);
assert.equal(published[0], 'b'.repeat(40),
  'and it is the untagged merge, not the tagged one: ' + out);

console.log('ok - the sweep publishes the merge whose version nothing named');
