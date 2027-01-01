// GUARD-BUDGET: 60 s
// Round 16270 (w13): the second library check called every non-200 a dead video; the first has used oembedVerdict268 since round 268.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const page = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const bundle = (page.match(/app-1\.[0-9a-f]{10}\.js/) || [])[0];
assert.ok(bundle, 'index.html names an app-1 bundle');
const src = fs.readFileSync(path.join(root, bundle), 'utf8');

assert.ok(src.includes('function oembedVerdict328(status)'), 'the check has a rule with a name');
assert.ok(!src.includes('st = r.ok ? "ok" : "dead";'), 'and the line that called a rate limit a dead video is gone');
assert.ok(src.includes('st = oembedVerdict328(r.status);'), 'the check asks the rule');
const start = src.indexOf('function oembedVerdict328(status)');
let depth = 0, end = start;
for (let i = src.indexOf('{', start); i < src.length; i += 1) {
  if (src[i] === '{') depth += 1;
  else if (src[i] === '}') { depth -= 1; if (depth === 0) { end = i + 1; break; } }
}
const body = src.slice(start, end);
const fn = new Function(body + '\nreturn oembedVerdict328;')();
assert.equal(fn(200), 'ok', 'a video that answers is fine');
assert.equal(fn(404), 'dead', '404 is gone');
assert.equal(fn(400), 'dead', '400 is gone');
assert.equal(fn(401), 'blocked', '401 is private, not gone');
assert.equal(fn(403), 'blocked', '403 is private, not gone');
assert.equal(fn(429), 'unk', 'a rate limit is not a dead video');
assert.equal(fn(500), 'unk', 'a server error is not a dead video');
assert.equal(fn(503), 'unk', 'nor is an outage');
assert.equal(fn(302), 'unk', 'nor a redirect');
assert.ok(/else if \(st === "dead"\) dead\.push\(id\);/.test(src), 'only a dead verdict reaches the removal list');
console.log('ok - a check that could not read a video does not call it dead');
