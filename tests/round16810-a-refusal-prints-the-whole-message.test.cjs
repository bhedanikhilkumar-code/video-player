// GUARD-BUDGET: 30 s
// Round 16810 (w4): a refused GraphQL call prints GitHub's message whole, and puts the whole body on disk.
//
// w21's KIT62: the refusal line was cut at 2000 characters, and GitHub's error object leads with the request it refused - so the
// one sentence that names the cause was the part that got cut, and three attempts went on guessing. The message is printed whole
// now, and the body it came from is written to /tmp/land-err-<round>.json so the next reader has the evidence rather than a cut.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const ROOT = path.resolve(__dirname, '..');
const driver = `
import io, json, os, sys, urllib.error
sys.path.insert(0, ${JSON.stringify(path.join(ROOT, 'scripts'))})
import land

LONG = 'A path was requested for deletion which does not exist as of commit ' + 'x' * 2600 + ' - END-OF-THE-MESSAGE'
said = land.graphql_refusal_sentence(422, json.dumps({'errors': [{'message': LONG}]}))
where = said.split('the whole body is in ')[-1].strip() if 'the whole body is in ' in said else ''
on_disk = ''
if where and os.path.exists(where):
    on_disk = open(where, encoding='utf-8').read()
print('RESULT ' + json.dumps({'said': said, 'where': where, 'disk_len': len(on_disk)}))
`;
const out = execFileSync('python3', ['-c', driver], { encoding: 'utf8' });
const m = out.match(/RESULT (\{.*\})/);
assert.ok(m, 'the probe should report what was said: ' + out.slice(-400));
const v = JSON.parse(m[1]);
assert.match(v.said, /END-OF-THE-MESSAGE/,
  'the message must be printed whole - it is the evidence, and a cut one is what hid the cause: ' + v.said.slice(-200));
assert.ok(v.said.length > 2500, 'and nothing of it may be trimmed away: the line is ' + v.said.length + ' characters');
assert.match(v.where, /land-err-/, 'the line must say where the whole body was written: ' + v.where);
assert.ok(v.disk_len > 2500, 'and the body must really be there, not only named: ' + v.disk_len + ' bytes');
console.log('ok - a refusal prints GitHub\'s message whole and keeps the body it came from');
