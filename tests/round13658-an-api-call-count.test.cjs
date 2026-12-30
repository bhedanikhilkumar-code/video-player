// Round 13658 (w4): a landing can write down every API call it makes, and says the totals at exit.
//
// Main's question at 17:49 was a count, not a fix: 5000 calls an hour for fifteen lanes, zero hit twice in one hour, and no way to
// say which endpoint spent it. The measurement has to come from inside the tool that spends it, and it must cost no call itself.
//
// This drives api() - the single choke point every phase goes through - against a stub, with VP_API_LOG set, and asserts the file
// records one line per call and the summary folds ids and numbers so 200 shas are one line rather than 200.
// The case that must ACCEPT is a landing with no VP_API_LOG: no file, no summary, no change to an ordinary landing.
// GUARD-BUDGET: 60 s
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const land = path.join(root, 'scripts', 'land.py');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'apicount-'));
const stub = path.join(tmp, 'stub.py');
fs.writeFileSync(stub, [
  'def api(method, path, body=None, tok=None, quiet=False):',
  '    return {"ok": True}',
].join('\n'));

const probe = (log) => `
import importlib.util, os, json, io, contextlib
os.environ['VP_CALL_BUDGET'] = '900'
os.environ['VP_LAND_API_STUB'] = ${JSON.stringify(stub)}
${log ? `os.environ['VP_API_LOG'] = ${JSON.stringify(log)}` : "os.environ.pop('VP_API_LOG', None)"}
spec = importlib.util.spec_from_file_location('land', ${JSON.stringify(land)})
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
buf = io.StringIO()
with contextlib.redirect_stdout(buf):
    m.api('GET', '/repos/o/r/git/ref/heads/main', tok='t')
    m.api('GET', '/repos/o/r/commits/' + 'a' * 40, tok='t')
    m.api('GET', '/repos/o/r/commits/' + 'b' * 40, tok='t')
    m.api('POST', '/repos/o/r/git/refs', body={'ref': 'x'}, tok='t')
    m._api_log_say()
print('PROBE' + json.dumps({'out': buf.getvalue()}))
`;
const run = (log) => {
  const r = spawnSync('python3', ['-c', probe(log)], { cwd: root, encoding: 'utf8' });
  const line = (r.stdout || '').split('\n').find((l) => l.startsWith('PROBE'));
  assert.ok(line, 'the probe printed no result: ' + ((r.stdout || '') + (r.stderr || '')).slice(0, 900));
  return JSON.parse(line.slice(5)).out;
};

// 1. With VP_API_LOG set: one line per call, exact method and path.
const log = path.join(tmp, 'calls.log');
const said = run(log);
assert.ok(fs.existsSync(log), 'VP_API_LOG was set and no file was written');
const lines = fs.readFileSync(log, 'utf8').trim().split('\n');
assert.equal(lines.length, 4, 'the log does not hold one line per call: ' + JSON.stringify(lines));
assert.equal(lines[0], 'GET /repos/o/r/git/ref/heads/main');
assert.match(lines[1], /^GET \/repos\/o\/r\/commits\/a{40}$/);
assert.equal(lines[3], 'POST /repos/o/r/git/refs');

// 2. The summary folds ids: two different commit shas are one endpoint line with a count of 2, not two lines.
const total = said.match(/this landing made (\d+) API call\(s\) across (\d+) endpoint\(s\)/);
assert.ok(total, 'the summary line is missing: ' + said.slice(0, 600));
assert.equal(total[1], '4', 'the summary counts the wrong number of calls: ' + total[0]);
assert.equal(total[2], '3', 'the summary does not fold ids into endpoints: ' + said.slice(0, 600));
assert.match(said, /\s+2 {2}GET \/repos\/o\/r\/commits\/\*/,
  'the two commit reads are not folded into one endpoint with a count of 2: ' + said.slice(0, 600));

// 3. The accept case: an ordinary landing is unchanged - no file, no summary, no new line in its log.
const quiet = run(null);
assert.doesNotMatch(quiet, /API call\(s\) across/,
  'a landing with no VP_API_LOG printed a summary: ' + quiet.slice(0, 400));
assert.equal(fs.readdirSync(tmp).filter((f) => f.endsWith('.log') && f !== 'calls.log').length, 0,
  'a landing with no VP_API_LOG wrote a call log');

console.log('PASS every call is recorded when asked, ids are folded in the totals, and an ordinary landing is unchanged');
