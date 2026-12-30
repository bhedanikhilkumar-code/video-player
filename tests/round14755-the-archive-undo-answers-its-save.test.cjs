/* Round 14755 (w3-storage): the archive undo answers its save, so a refused write cannot say the row was restored. */
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.resolve(__dirname, '..');
const named = require('./page-source.cjs').namedScripts(root).find((f) => /^app-1\.[0-9a-f]+\.js$/.test(f));
assert.ok(named, 'the page names an app-1 bundle');
const app = fs.readFileSync(path.join(root, named), 'utf8');

const anchor = app.indexOf('T("Archive entry restored")');
assert.ok(anchor > 0, 'the archive undo still names its done message');
// The undo callback is the function literal that ends just before that label.
const open = app.lastIndexOf('function () {', anchor);
assert.ok(open > 0, 'the archive undo still runs a callback');
let depth = 0, end = -1;
for (let i = open + 'function () {'.length - 1; i < app.length; i++) {
  if (app[i] === '{') depth++;
  else if (app[i] === '}') { depth--; if (depth === 0) { end = i + 1; break; } }
}
assert.ok(end > open, 'the archive undo callback closes');
const src = app.slice(open, end);
assert.ok(src.indexOf('saveArch388()') > 0, 'the callback still saves the archive');

function run(saveResult) {
  const ctx = {
    archData388: [{ id: 'a' }, { id: 'b' }],
    it: { id: 'a' },
    i: 0,
    Math, JSON, Object, String, Array, console,
    saveArch388: () => saveResult,
    renderArch388: () => {},
    paintArch388: () => {}
  };
  ctx.window = {};
  vm.runInNewContext('this.__undo = (' + src + ');', ctx);
  return ctx.__undo();
}

const refused = run(false);
assert.equal(refused, false, 'a refused archive write answers false, so the helper does not say "Archive entry restored"');
const kept = run(true);
assert.notEqual(kept, false, 'a write that went through answers anything but false, so the row is said to be back');
// the helper's own rule, quoted from the bundle: a callback that returns false is believed
assert.ok(app.indexOf('said13057 !== false') > 0, 'the undo helper still believes a callback that returns false');

console.log('PASS the archive undo answers its save: a refused write returns false and the restored line is not said, a write that went through still says it');
