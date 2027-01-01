// Round 16533 (w4): the two guards the sweep found red assert wording the page no longer carries.
//
// The nightly sweep turned up tests/round1007-title-save-list-key and tests/round1009-words-save-list-key red on a clean
// tip. Both pin an exact translation string for "Save list key"; the page now carries the same label in Hindi and
// Gujarati with a different word for "save" ("सूची सेव करने की कुंजी", "યાદી સેવ કરવાની કી"), and the romanized finder
// words the 1009 guard exists for are still there ("save list kunji key dollar txt file suchi sahejo"). So the label is
// translated and the finder words are intact: the guards were reading a wording that changed under them.
//
// This guard does not assert a sentence of its own. It takes the string each of those two guards asserts and asks the
// page source whether it carries it, which is the same question those guards ask - so a guard that has drifted from the
// page goes red here too, whatever the wording becomes next.
//
// Cases:
//   A  each of the two guards' expected string is really in the page source
//   B  a guard whose string the page does not carry is reported, not passed (the accept case: the check can fail)
//   C  tests/round13940-captions-travel-with-the-file_test.py skips when the server's flask is missing, instead of
//      failing with ModuleNotFoundError - and does NOT skip when flask is there (that case must still measure)
const path = require('node:path'), fs = require('node:fs'), os = require('node:os'), { spawnSync } = require('node:child_process');
const ROOT = process.env.VP_APP || path.resolve(__dirname, '..');
const fails = [];
const say = (s) => console.log(s);
function want(cond, msg) { if (cond) say('  ok   ' + msg); else { say('  FAIL ' + msg); fails.push(msg); } }
const src = require(path.join(ROOT, 'tests', 'page-source.cjs'))();
const expectedOf = (rel) => {
  const text = fs.readFileSync(path.join(ROOT, rel), 'utf8');
  const m = text.match(/src\.includes\('([^']+)'\)/) || text.match(/src\.includes\("([^"]+)"\)/);
  return m ? m[1] : '';
};
say('guard: measuring ' + ROOT);
for (const rel of ['tests/round1007-title-save-list-key.test.cjs', 'tests/round1009-words-save-list-key.test.cjs']) {
  const want1 = expectedOf(rel);
  want(!!want1, 'A: ' + path.basename(rel) + ' asserts a string at all (' + (want1 ? want1.slice(0, 60) + '...' : 'none found') + ')');
  if (want1) want(src.includes(want1), 'A: the page carries what ' + path.basename(rel) + ' expects');
}
// B: the check itself can fail - a string the page does not carry is reported as missing
const absent = 'Save list key": ["यह पंक्ति पेज में कहीं नहीं है"';
want(!src.includes(absent), 'B: a wording the page does not carry is reported missing, so A is a real question');
// C: the flask-less box
const pyTest = 'tests/round13940-captions-travel-with-the-file_test.py';
const run = (extraEnv) => spawnSync(process.env.VP_PYTHON || 'python3', [path.join(ROOT, pyTest)], {
  cwd: ROOT, encoding: 'utf8', timeout: 60000, env: Object.assign({}, process.env, extraEnv || {}),
});
const bare = run();
const bareOut = (bare.stdout || '') + (bare.stderr || '');
want(bare.status === 0 && /SKIP/i.test(bareOut), 'C: with no flask the guard skips instead of failing (exit ' + bare.status + ', said "' + (bareOut.split('\n').filter((l) => /SKIP/i.test(l))[0] || bareOut.slice(0, 80)).slice(0, 100) + '")');
const stub = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-flask-stub-'));
fs.writeFileSync(path.join(stub, 'flask.py'), 'class Flask(object):\n    pass\n');
const withFlask = run({ PYTHONPATH: stub + (process.env.PYTHONPATH ? ':' + process.env.PYTHONPATH : '') });
const withOut = (withFlask.stdout || '') + (withFlask.stderr || '');
want(!/SKIP/i.test(withOut), 'C: with flask on the path it does not skip, so the skip is about the missing module and not about the guard (exit ' + withFlask.status + ')');
try { fs.rmSync(stub, { recursive: true, force: true }); } catch (e) {}
say(fails.length ? 'GUARD FAILED (' + fails.length + ')' : 'GUARD PASSED');
process.exit(fails.length ? 1 : 0);
