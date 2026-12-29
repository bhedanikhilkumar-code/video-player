const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const src = fs.readFileSync(path.join(root, 'scripts', 'land.py'), 'utf8');
assert.ok(src.includes('IT DOES NOT LAND ANYTHING'), 'a guard-only run says it does not land');
assert.ok(src.includes('sys.exit(3)'), 'and exits non-zero');
assert.ok(src.includes('Reset the tree to origin/main and launch in the same call'), 'the base refusal says how to fix it');
assert.ok(src.includes('def warn_about_a_fixed_tree_base()'), 'a fixed tree base is named');
const probe = [
 'import sys', "sys.path.insert(0, 'scripts')", 'import land, io, contextlib, os',
 "os.environ['VP_TREE_BASE'] = 'deadbeef'",
 "buf = io.StringIO()",
 "with contextlib.redirect_stdout(buf): land.warn_about_a_fixed_tree_base()",
 "assert 'VP_TREE_BASE is set to deadbeef' in buf.getvalue(), buf.getvalue()",
 "del os.environ['VP_TREE_BASE']",
 "buf2 = io.StringIO()",
 "with contextlib.redirect_stdout(buf2): land.warn_about_a_fixed_tree_base()",
 "assert buf2.getvalue() == '', buf2.getvalue()",
 "print('ok')"
].join('\n');
const out = execFileSync('python3', ['-c', probe], { cwd: root, encoding: 'utf8', timeout: 50000 });
assert.match(out, /ok/, 'the probe must complete');
console.log('ok - the lander says what it does');
