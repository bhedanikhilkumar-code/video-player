// Round 12896 (worker 5, vm sandboxes): no guard may call a name its sandbox does not provide.
//
// Every guard that lifts app source into a vm carries a hand-written list of the app's globals, and a later round can make the
// lifted code call a name the list does not have. Round 11009 was red on main for exactly that: the search-feed branch had
// started calling customName480 and its sandbox never listed it, so the guard reported the app broken on a path that works.
//
// This runs scripts/vm-context-survey.py, which reads index.html and its bundles, finds each guard's lifted function, and
// reports names the body calls that the context does not provide and the app does define. It fails if there are any, so the
// next round that adds a global cannot leave an old sandbox behind.
const assert = require('node:assert/strict');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
let out = '', code = 0;
try {
  out = execFileSync('python3', [path.join(root, 'scripts', 'vm-context-survey.py'), '--check'], { cwd: root, encoding: 'utf8' });
} catch (e) {
  out = String(e.stdout || '') + String(e.stderr || '');
  code = e.status === undefined ? 1 : e.status;
}

const unanswered = out.split('\n').filter((l) => l.startsWith('UNANSWERED'));
const skipped = out.split('\n').filter((l) => l.startsWith('SKIPPED'));

console.log('  ' + (skipped.length ? skipped.length + ' guard(s) lift by concatenation and cannot be read statically' : 'every guard lifts by a literal anchor'));
assert.equal(code, 0, 'every vm guard answers the names its lifted source calls' + (unanswered.length ? ': ' + unanswered.join(' | ') : '') + '\n' + out);
assert.ok(/ok: every vm guard answers the names its lifted source calls/.test(out), 'the survey said so in words: ' + out.trim());
console.log('ok: no guard calls a name its sandbox does not provide');
