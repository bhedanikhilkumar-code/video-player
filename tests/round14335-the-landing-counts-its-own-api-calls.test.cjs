// Round w13: the landing counts its own API calls, on every landing, and says which phase they were made in.
//
// The fleet's ceiling is the shared GitHub API budget, and until now the number "how many calls does one landing take,
// and where" was only measurable by a lane that knew to set VP_API_LOG. A counter nobody sees does not answer the
// question the ceiling asks. The count now runs on every landing, and each line names the phase, so the tally says where
// the budget went.
//
// The probe is three calls in two phases through api() itself, with the network stubbed, and VP_API_LOG deliberately
// unset: a counter that only counts when the variable is set fails here, and so does one that drops the phase.
const assert = require('node:assert');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const ROOT = path.resolve(__dirname, '..');
const LAND = path.join(ROOT, 'scripts', 'land.py');
const STUB = path.join(ROOT, 'tests', 'fixtures', 'land-api-stub.py');

const probe = `
import importlib.util, sys
spec = importlib.util.spec_from_file_location('land', ${JSON.stringify(LAND)})
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
m.phase('gate')
m.api('GET', '/repos/x/y/commits/' + 'a' * 40, tok='t')
m.api('GET', '/repos/x/y/commits/' + 'b' * 40, tok='t')
m.phase('merge')
m.api('POST', '/repos/x/y/pulls/1/merge', {'merge_method': 'merge'}, tok='t')
m._api_log_say()
`;

const env = Object.assign({}, process.env, {
  VP_LAND_API_STUB: STUB,
  VP_LAND_API_STUB_LOG: path.join(require('node:os').tmpdir(), 'vp-counter-' + process.pid + '.log'),
});
delete env.VP_API_LOG;

const r = spawnSync('python3', ['-c', probe], { cwd: ROOT, env, encoding: 'utf8' });
const out = (r.stdout || '') + (r.stderr || '');
assert.strictEqual(r.status, 0, 'the probe ran: ' + out.slice(-400));

assert.match(out, /made 3 API call\(s\)/, 'every landing reports its own count, without VP_API_LOG being set:\n' + out);
assert.match(out, /\b2\s+gate GET /, 'the two gate calls are counted under the gate phase:\n' + out);
assert.match(out, /\b1\s+merge POST /, 'the merge call is counted under the merge phase:\n' + out);

console.log('PASS the landing counts its API calls by phase on every landing');
