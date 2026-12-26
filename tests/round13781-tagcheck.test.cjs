// Round 13781 (w4): a tag that points at this merge is this landing's tag, and the untagged sentence only prints when it does not.
//
// From main on w17's 13743: the landing published v62.9 on its own merge, printed that it had, and two lines later its final check
// called itself MERGED-NOT-TAGGED for that same commit - because the check compared nothing but the tag's existence. This drives
// publish_release() itself, with the tag pointing at the merge and then at another commit.
// GUARD-BUDGET: 60 s
const assert = require('node:assert/strict');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const land = path.join(root, 'scripts', 'land.py');

const MERGE = '9f8c85ca' + 'a'.repeat(32);
const OTHER = '12345678' + 'b'.repeat(32);
const TAG_OBJECT = 'c'.repeat(40);

const probe = `
import contextlib, importlib.util, io, json, sys, urllib.error
spec = importlib.util.spec_from_file_location('land', ${JSON.stringify(land)})
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)

r = {'has': hasattr(m, 'publish_release') and hasattr(m, 'tag_name_for')}
if not r['has']:
    print('PROBE' + json.dumps(r))
    raise SystemExit(0)

def run(tag_points_at):
    def fake_api(method, path, body=None, tok=None, quiet=False):
        if '/git/ref/tags/' in path:
            return {'ref': path.split('/git/ref/tags/')[-1], 'object': {'sha': '${TAG_OBJECT}', 'type': 'tag'}}
        if '/git/tags/' in path:
            return {'object': {'sha': tag_points_at}}
        return {}
    m.api = fake_api
    m.api.__module__ = m.__name__
    m.api.__name__ = 'api'
    m.version_in_commit = lambda tok, sha: '62.9.0'
    buf = io.StringIO()
    with contextlib.redirect_stdout(buf):
        got = m.publish_release('tok', '${MERGE}')
    return {'got': got, 'said': buf.getvalue()}

r['ours'] = run('${MERGE}')
r['theirs'] = run('${OTHER}')
r['tag'] = m.tag_name_for('62.9.0')
print('PROBE' + json.dumps(r))
`;
const p = spawnSync('python3', ['-c', probe], { cwd: root, encoding: 'utf8', timeout: 45000 });
const line = (p.stdout || '').split('\n').filter((l) => l.startsWith('PROBE')).pop();
assert.ok(line, 'the probe printed no result: ' + ((p.stdout || '') + (p.stderr || '')).slice(0, 900));
const r = JSON.parse(line.slice(5));
assert.equal(r.has, true, 'the landing has no publish_release to drive');
assert.equal(r.tag, 'v62.9', 'the tag name for a version changed shape: ' + r.tag);

// The tag points at this merge: it is this landing's, and nothing may call it untagged.
assert.ok(!/MERGED-NOT-TAGGED/.test(r.ours.said), 'a tag on this landing\'s own merge was called untagged: ' + r.ours.said.slice(-600));
assert.match(r.ours.said, /is on this merge/, 'the landing did not say the tag is on its merge: ' + r.ours.said.slice(-600));
assert.equal(r.ours.got, 'v62.9', 'a tag on this merge did not count as published: ' + JSON.stringify(r.ours.got));

// The tag points elsewhere: the sentence prints, and it names the commit the tag is on.
assert.match(r.theirs.said, /MERGED-NOT-TAGGED/, 'a tag on another commit was accepted as this landing\'s: ' + r.theirs.said.slice(-600));
assert.match(r.theirs.said, new RegExp(OTHER.slice(0, 8)), 'the untagged line did not name the commit the tag is on: ' + r.theirs.said.slice(-600));
assert.equal(r.theirs.got, null, 'a tag on another commit returned a tag name: ' + JSON.stringify(r.theirs.got));

console.log('PASS a tag on this merge counts as published, and the untagged sentence prints only for a tag on another commit');
