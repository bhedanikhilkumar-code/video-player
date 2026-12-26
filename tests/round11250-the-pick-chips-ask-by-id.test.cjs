// Run: node tests/round11250-the-pick-chips-ask-by-id.test.cjs. No dependencies.
//
// Round 11250 (worker 19): the Pick many bar's chips asked whether a queue row was picked with qPicked.indexOf(it) - an
// identity test against row objects that lib.queue no longer holds once a save has merged the lists. The chip then did
// its work on no rows and still said "Moved to the top of the queue." Measured on main: picked ["ccccccccccc"], the queue
// holding the same id, lib.queue.indexOf(picked) === -1, and the move changing neither the store nor the page. The chips
// now ask by id, which is what qPickHas has always done, so this guard pins the shape rather than driving the bar: the
// behaviour needs a browser and belongs in the browser guard beside it.
const assert = require('node:assert/strict');
const html = require('./page-source.cjs')();

// Comments are not sites: the round's own explanation names the old call.
const code = html.split('\n').filter((l) => !/^\s*\/\//.test(l)).join('\n');
const identity = [...code.matchAll(/qPicked\.indexOf\(/g)].length;
assert.equal(identity, 0,
  'no Pick many chip may test membership by identity: qPicked holds row objects that a merge replaces, so indexOf finds '
  + 'nothing and the chip reports a move it did not make. Ask by id with qPickHas. Found ' + identity + ' site(s).');

// The control: the id test is still there and still used, so a fix that simply deleted the picks cannot pass.
assert.ok(/function qPickHas\(item\) \{[\s\S]{0,160}qPicked\[k\]\.id === item\.id/.test(html), 'qPickHas must still compare by id');
assert.ok((html.match(/qPickHas\(it\)/g) || []).length >= 10, 'the bar chips must use qPickHas');
console.log('round11250 ok');
