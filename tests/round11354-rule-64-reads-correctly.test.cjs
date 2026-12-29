// Round 11354: rule 64 says the trap and the three steps, and still reads that way.
//
// A docs round has no behaviour to drive, so its proof is that the section it adds is there and still says the things that
// make it useful. This reads the file the round commits and fails if the rule is dropped, if the case it came from loses its
// attribution, if the command loses the bracket that stops it killing its own shell, or if the recovery step goes missing.
const fs = require('node:fs');
const assert = require('node:assert/strict');
const doc = fs.readFileSync('docs/guard-discipline.md', 'utf8');
const start = doc.indexOf('## 64. A wall cut kills the shell, not the child');
assert.ok(start >= 0, 'rule 64 is in the file');
const section = doc.slice(start, doc.indexOf('\n## ', start + 10) > 0 ? doc.indexOf('\n## ', start + 10) : doc.length);
assert.ok(section.indexOf('w12') >= 0, 'the rule says where the case came from: ' + JSON.stringify(section.slice(0, 160)));
assert.ok(section.indexOf('pgrep -f "[s]cripts/land.py"') >= 0, 'the command carries the bracket that keeps it from matching its own command line');
assert.ok(section.indexOf('kills the shell') >= 0, 'and the rule says why the plain form is wrong');
assert.ok(section.indexOf('land.py --resume <pr>') >= 0, 'the recovery for a merged-but-uncleaned round is named');
assert.ok(section.indexOf('MERGED') >= 0, 'and the log line to read before retrying');
console.log('Round 11354: rule 64 is in the file and still says the trap, the attribution and the three steps');
