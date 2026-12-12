// The Save and Open handlers must agree about which recipes the app can read.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const html = fs.readFileSync(require('node:path').join(__dirname, '../index.html'), 'utf8');
const start = html.indexOf('    function valid(p){return p&&p.format===\'vp-local-playlist\'');
const end = html.indexOf("    $('recipeMedia276').addEventListener", start);
assert.ok(start >= 0 && end > start);
const nodes = new Map(), downloads = [];
function $(id) {
  if (!nodes.has(id)) nodes.set(id, { addEventListener(type, fn) { this[type] = fn; } });
  return nodes.get(id);
}
const entry = { name: 'movie.mp4', size: 256, lastModified: 1700000000000 };
let currentPlan, status;
const env = { $, Blob, request: 0, window: { vpLocalPlan276: () => currentPlan }, paint() { status = env.state; },
  setTimeout() {}, URL: { createObjectURL(blob) { downloads.push(blob); return 'blob:recipe'; } },
  document: { createElement() { return { click() {} }; } } };
vm.runInNewContext(html.slice(start, end), env);
function save(entries) {
  currentPlan = { format: 'vp-local-playlist', version: 1, files: entries, index: 0, position: 12 };
  $('recipeSave276').click();
}
(async () => {
  save(Array.from({ length: 501 }, (_, i) => ({ ...entry, name: `${i}.mp4` })));
  assert.equal(downloads.length, 0, 'a 501-file recipe must not download when Open would reject it');
  assert.match(status, /cannot be saved.*500 files/);
  save([{ ...entry, name: 'x'.repeat(501) }]);
  assert.equal(downloads.length, 0, 'an invalid filename must not produce an unreadable recipe');
  save(Array.from({ length: 500 }, () => ({ ...entry, name: '\x01'.repeat(500) })));
  assert.equal(downloads.length, 0, 'the JSON writer must respect the reader’s byte limit');
  save(Array.from({ length: 500 }, (_, i) => ({ ...entry, name: `${i}.mp4` })));
  assert.equal(downloads.length, 1, 'the 500-file boundary remains saveable');
  assert.match(status, /^Recipe saved/);
  const open = $('recipeJSON276');
  open.files = [downloads[0]];
  await open.change();
  assert.match(status, /^Recipe ready/, 'the exact downloaded bytes reopen through the real reader');
  assert.equal(env.plan.files.length, 500);
  console.log('PASS recipe Save and Open agree about the file count, name length and JSON byte limits');
})().catch(error => { console.error(error); process.exitCode = 1; });
