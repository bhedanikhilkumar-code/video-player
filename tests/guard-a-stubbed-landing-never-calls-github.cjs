const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const src = fs.readFileSync(path.join(root, 'scripts', 'land.py'), 'utf8');
assert.ok(src.includes('def refuse_a_real_call_with_a_stub(where)'), 'the rule has a name');
assert.ok(src.includes("refuse_a_real_call_with_a_stub('api.github.com' + path)"), 'the API call asks it first');
assert.ok(src.includes("refuse_a_real_call_with_a_stub('api.github.com/graphql')"), 'and the GraphQL mutation');
const probe = [
 'import sys', "sys.path.insert(0, 'scripts')", 'import land',
 "land.API_STUB = '/tmp/stub.py'", 'stopped = False', 'try:',
 "    land.refuse_a_real_call_with_a_stub('api.github.com/x')",
 'except BaseException:', '    stopped = True',
 "assert stopped, 'a stub set and a real call must stop the landing'",
 'land.API_STUB = None', "land.refuse_a_real_call_with_a_stub('api.github.com/x')", "print('ok')"
].join('\n');
const out = execFileSync('python3', ['-c', probe], { cwd: root, encoding: 'utf8', timeout: 50000 });
assert.match(out, /ok/, 'the probe must complete');
console.log('ok - a stubbed landing never calls GitHub');
