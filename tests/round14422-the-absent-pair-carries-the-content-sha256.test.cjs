// Round W13QNUM (w13): the gate authorises a deletion with "<path> <base sha256> absent". land.py wrote that pair from
// `git rev-parse <base>:<path>`, which is git's own blob id - a sha1 - so every pair it wrote was a hash the gate could
// never match, and a landing that declared a deletion was refused for not declaring it. w2, w24, w9, w6 and w8 all died
// on that refusal.
//
// Driven against a real temporary repository: the whole content of the pair is a hash of bytes, and a stubbed git would
// pass while writing a number no tree has.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const root = path.join(__dirname, '..');
const LAND = process.env.VP_LAND_PY || path.join(root, 'scripts', 'land.py');

function drive(body) {
  const script = `
import importlib.util, json
spec = importlib.util.spec_from_file_location("land", ${JSON.stringify(LAND)})
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
${body}
`;
  const file = path.join(os.tmpdir(), 'pairsha-' + process.pid + '-' + Math.random().toString(16).slice(2) + '.py');
  fs.writeFileSync(file, script);
  return JSON.parse(execFileSync('python3', [file], { cwd: root, encoding: 'utf8' }).trim().split('\n').pop());
}

const work = fs.mkdtempSync(path.join(os.tmpdir(), 'pairsha-repo-'));
const git = (...a) => execFileSync('git', a, { cwd: work, encoding: 'utf8' }).trim();
git('init', '-q');
git('config', 'user.email', 'guard@example.invalid');
git('config', 'user.name', 'guard');
const body = 'console.log("the bundle that is going away");\n';
fs.writeFileSync(path.join(work, 'app-2.old.js'), body);
fs.writeFileSync(path.join(work, 'index.html'), '<script src="app-2.old.js"></script>\n');
git('add', '-A');
git('commit', '-qm', 'base with the old bundle');
const base = git('rev-parse', 'HEAD');
// A second commit, so the pair is proved against a base the landing did not start from: a landing that re-applies onto a
// moved tip writes its pair from the base it is about to commit on, and that is the case w6 saw fail at the second gate.
fs.writeFileSync(path.join(work, 'README.md'), 'moved\n');
git('add', '-A');
git('commit', '-qm', 'the tip moved');
const base2 = git('rev-parse', 'HEAD');
const gitBlob = git('rev-parse', base + ':app-2.old.js');
const want = crypto.createHash('sha256').update(Buffer.from(body)).digest('hex');

const got = drive(`
print(json.dumps({
  "pairs": m.absent_pairs_from_base(${JSON.stringify(work)}, "${base}", ["app-2.old.js"]),
  "gone": m.absent_pairs_from_base(${JSON.stringify(work)}, "${base}", ["app-2.nothere.js"]),
  "moved": m.absent_pairs_from_base(${JSON.stringify(work)}, "${base2}", ["app-2.old.js"]),
}))
`);

assert.equal(got.pairs.length, 1, 'one pair for the deleted path (' + JSON.stringify(got) + ')');
const [p, sha] = got.pairs[0];
assert.equal(p, 'app-2.old.js', 'the pair names the path (' + JSON.stringify(got) + ')');
assert.equal(sha, want, 'the pair carries the sha256 of the bytes the base holds (' + sha + ' vs ' + want + ')');
assert.notEqual(sha, gitBlob, 'and never git\'s blob id, which is a sha1 the gate cannot match (' + sha + ' vs ' + gitBlob + ')');
assert.match(sha, /^[0-9a-f]{64}$/, 'it is a sha256 (' + sha + ')');
assert.deepEqual(got.gone, [], 'a path the base does not have declares nothing rather than a made-up hash');
assert.equal(got.moved.length, 1, 'the same deletion declares a pair against the moved base too (' + JSON.stringify(got) + ')');
assert.equal(got.moved[0][1], want, 'and the hash is that base own content sha256 (' + JSON.stringify(got.moved) + ')');

// and the module the landing writes is the shape the gate reads: "<path> <sha256> absent"
const modulePath = path.join(work, 'module.py');
fs.writeFileSync(modulePath, '# a module the round brought\n');
drive(`
m.write_absent_pairs(${JSON.stringify(modulePath)}, ${JSON.stringify([[p, sha]])})
print(json.dumps({"ok": True}))
`);
const text = fs.readFileSync(modulePath, 'utf8');
const line = text.split('\n').find((l) => l.includes('app-2.old.js'));
assert.match(line, new RegExp('^WHOLEFILE_\\d+ = "app-2\\.old\\.js ' + want + ' absent"$'),
  'the declaration is the one the gate asks for (' + line + ')');

console.log('ok: the absent pair carries the content sha256 the gate asks for, and never git\'s blob id');
