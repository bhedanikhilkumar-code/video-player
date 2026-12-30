// Round 8974: the guard for rule 40 on the desk page.
//
// Rule 40 says a fix to the landing path is tested on the path it sits on, and it was written after two rounds in a row
// proved their refusal and broke the stack. This reads the page for the rule, its worked example, and the second half -
// that the gate's "introduced by" line names where a file moved rather than who broke it - because each half is what
// made the other expensive to notice.
const assert = require('assert');
const fs = require('fs');
const path = require('path');

const page = fs.readFileSync(path.join(__dirname, '..', 'docs', 'guard-discipline.md'), 'utf8');

const at = page.indexOf('## 40. A fix to the landing path is tested on the path it sits on');
assert.ok(at > -1, 'rule 40 should be on the page');

const section = page.slice(at, page.indexOf('\n## ', at + 4) === -1 ? page.length : page.indexOf('\n## ', at + 4));
assert.ok(/8962/.test(section) && /8970/.test(section),
  'rule 40 should name the round that broke the path and the round that fixed it');
assert.ok(/args\.rounds/.test(section), 'rule 40 should say where the stack rounds live');
assert.ok(/introduced by/.test(section), 'rule 40 should carry the second half about the gate line');
assert.ok(/fresh clone/.test(section), 'rule 40 should say how to check before reporting a gate line as another lane\'s defect');
assert.ok(/a restore whose own first line raises is a restore that has never run/.test(section),
  'rule 40 should carry the sentence that says why: a restore that raises has never run');

const detach = page.indexOf('## 41. Detach-and-poll is a race a lane wins by sleeping longer than the work');
assert.ok(detach > -1, 'rule 41 should say what detach-and-poll is and is not');
assert.ok(/terminates detached children after the bash call returns/.test(page),
  'rule 41 should name the runtime\'s termination line, so a lane can tell which happened');
assert.ok(/## 42\. A guard can only catch a lie on a surface that can show it/.test(page),
  'rule 42 should say a guard needs a surface that can display the difference');

assert.ok(/## 43\. A fixture can only prove a refusal if it prints the state it built/.test(page),
  'rule 43 should say a fixture has to print the state it built');
assert.ok(/clone whose origin was the worktree itself/.test(page),
  'rule 43 should carry the three failed fixtures as its example');

for (const n of ['44', '45', '46', '47']) {
  assert.ok(new RegExp('^## ' + n + '\\.', 'm').test(page), 'rule ' + n + ' should be on the page');
}
assert.ok(/tip's marker/.test(page),
  'rule 44 should say a bundle landing checks the tip marker as well as its own');

console.log('round 8974: the page names rules 40 to 47, including the tip-marker rule');
