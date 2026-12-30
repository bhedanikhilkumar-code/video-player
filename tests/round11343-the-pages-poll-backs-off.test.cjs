// Round 11343 (worker 4), from main: one landing could spend 25 REST calls watching the Pages check because the poll asked
// every 6 s for up to 150 s. Sixteen lanes doing that put a secondary rate limit on the user. The waits grow now, so watching
// the same window costs about six calls. The check settles when it settles; asking again while it runs tells nobody anything.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const file = path.join(os.tmpdir(), 'backoff-' + process.pid + '.py');
fs.writeFileSync(file, `
import json, importlib.util
spec = importlib.util.spec_from_file_location("land", "scripts/land.py")
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
print(json.dumps({"waits": m.pages_poll_delays(150), "short": m.pages_poll_delays(20), "beat": m.LOCK_BEAT, "max_age": m.LOCK_MAX_AGE}))
`);
const out = JSON.parse(execFileSync('python3', [file], { cwd: root, encoding: 'utf8', env: Object.assign({}, process.env, { VP_LAND_REEXEC: '1' }) }).trim().split('\n').pop());
const w = out.waits;
assert.ok(w.length > 0, 'the ladder has waits in it');
assert.ok(w.length <= 8, 'watching the whole 150 s window costs at most eight reads, not twenty-five: ' + w.length);
assert.ok(w[0] <= 6, 'the first read comes as soon as the old poll did: ' + w[0]);
assert.ok(Math.max.apply(null, w) <= 30, 'and no wait is longer than the ceiling: ' + Math.max.apply(null, w));
assert.ok(w.reduce((a, b) => a + b, 0) >= 149, 'the ladder still covers the window: ' + w.reduce((a, b) => a + b, 0));
for (let i = 1; i < w.length - 1; i++) assert.ok(w[i] >= w[i - 1], 'the waits never shrink, except the last, which is what is left of the window: ' + JSON.stringify(w));
assert.ok(out.short.reduce((a, b) => a + b, 0) >= 19, 'a short window is covered too: ' + JSON.stringify(out.short));
assert.ok(out.beat >= 20 && out.beat <= 25, 'the lock beats every 20-25 s, not every 10: ' + out.beat);
assert.ok(out.beat * 2 <= out.max_age, 'and beats well inside the age at which the lock is called stale: ' + out.beat + ' against ' + out.max_age);
console.log('PASS the Pages poll backs off: ' + w.length + ' reads over 150 s, first ' + w[0] + ' s, longest ' + Math.max.apply(null, w) + ' s');
