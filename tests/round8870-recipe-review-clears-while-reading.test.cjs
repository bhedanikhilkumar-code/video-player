// Exercise the real recipe handlers and paint with a controlled pending file read.
const assert = require('node:assert/strict');
const fs = require('node:fs'), vm = require('node:vm');
const html = fs.readFileSync(require('node:path').join(__dirname, '../index.html'), 'utf8');
const start = html.indexOf('    function paint(){box.querySelector(\'summary\').textContent=T(\'Local playlist exchange\')');
const end = html.indexOf('    (window.__relang=', start);
assert.ok(start >= 0 && end > start);
const nodes = new Map();
function $(id) {
  if (!nodes.has(id)) nodes.set(id, { children: [], addEventListener(type, fn) { this[type] = fn; },
    appendChild(child) { this.children.push(child); }, set textContent(text) { this.text = text; this.children = []; },
    get textContent() { return this.text || ''; } });
  return nodes.get(id);
}
const env = { $, T: s => s, window: {}, document: { createElement: () => ({}) },
  box: { querySelector: () => $('summary'), querySelectorAll: () => [] } };
vm.runInNewContext('var plan=null,matched=[],state="",review=[],request=0;\n' + html.slice(start, end), env);
function open(files) { const node = $('recipeJSON276'); node.files = files; return node.change(); }
function recipe(name) { return JSON.stringify({ format: 'vp-local-playlist', version: 1, files: [{name, size: 1}], index: 0, position: 0 }); }
async function run() {
  await open([{size: 100, text: async () => recipe('first.mp4')}]);
  const locate = $('recipeMedia276'); locate.files = [{name: 'first.mp4', size: 1}]; locate.change();
  assert.equal($('recipeApply276').disabled, false);
  assert.deepEqual($('recipeReview276').children.map(row => row.textContent), ['Matched: first.mp4']);
  let finish;
  const pending = open([{size: 100, text: () => new Promise(resolve => { finish = resolve; })}]);
  assert.equal($('recipeApply276').disabled, true, 'Restore disables while the next recipe is still reading');
  assert.equal($('recipeLocate276').disabled, true);
  assert.deepEqual($('recipeReview276').children, [], 'old review rows clear immediately');
  assert.equal($('recipeStatus276').textContent, 'Reading playlist recipe.');
  await open([]); // Cancelling a subsequent file picker does not cancel a read already in progress.
  finish(recipe('second.mp4'));
  await pending;
  assert.equal($('recipeStatus276').textContent, 'Recipe ready. Locate the media files.');
  assert.equal($('recipeLocate276').disabled, false);
  assert.equal($('recipeApply276').disabled, true);
  assert.equal(env.plan.files[0].name, 'second.mp4');
  console.log('PASS recipe loading clears the old review immediately and survives an empty pick');
}
run().catch(error => { console.error(error); process.exitCode = 1; });
