// Run: node tests/round274.test.cjs. No dependencies. Source checks only; behaviour was tested in a browser.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const html = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8');
const man = JSON.parse(fs.readFileSync(path.join(__dirname, '../manifest.webmanifest'), 'utf8'));
assert.ok(html.includes('window.vpOpenFiles = function'), 'drop/open-with door');
// Round 8869: 8868 made the drop listener hand the whole batch to Open With so one notice
// can report both rejected files and Undo. Run the real listener, filter and Open With in
// the VM instead of stubbing Open With as if it still received only the prefiltered list.
const vm = require('node:vm');
const dropScript = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)].map(m => m[1]).find(s => s.includes('window.addEventListener("drop",function(e)') && s.includes('window.vpOpenFiles(all)'));
assert.ok(dropScript, 'file drop handler delegates the full batch');
function definition(start, after) {
  const i = html.indexOf(start), j = html.indexOf(after, i);
  assert.ok(i >= 0 && j > i, start);
  return html.slice(i, j);
}
const listeners = {}, opened = [], messages = [];
// Round 9064 sends a failed open through window.toastFail9064 rather than the plain toast the
// drop path used when this test was written, so the stub carries it and it records into the same
// messages list. What the test asserts - one notice for an all-invalid drop, none otherwise - is
// unchanged.
const win = { T: s => s, addEventListener: (name, fn) => { listeners[name] = fn; }, toast: s => messages.push(s), toastFail9064: s => messages.push(s) };
const env = vm.createContext({ window: win, T: win.T, toast: win.toast, document: {}, URL,
  replaceQueue8862: (list, skipped) => opened.push({ list: Array.from(list), skipped }) });
vm.runInContext(definition('window.__vpFileKey8857 = function', '\n') + '\n' +
  definition('  function dedupePicked8627(list)', '\n  file.addEventListener') + '\n' +
  definition('  window.__vpFilePlayable5577 = function', '  // Round 8862: two doors') + '\n' +
  definition('  window.vpOpenFiles = function', '  window.vpLocalPlan276 = function'), env);
vm.runInContext(dropScript, env);
const first = {name:'one.mp4', type:'video/mp4', size:123}, second = {name:'two.mp3', type:'audio/mpeg', size:456}, invalid = {name:'notes.txt', type:'text/plain', size:9};
function drop(files) { let prevented = false; listeners.drop({dataTransfer:{types:['Files'], files}, preventDefault(){prevented = true;}}); assert.ok(prevented); }
drop([first, invalid, second]);
assert.deepEqual(opened.pop(), {list:[first, second], skipped:1}, 'a mixed drop hands the ordered playable files and rejected count to one notice');
drop([first]);
assert.deepEqual(opened.pop(), {list:[first], skipped:0}, 'single file also enters the normal File queue');
drop([invalid]);
assert.equal(opened.length, 0, 'invalid files do not enter the queue');
assert.deepEqual(messages, ['That file cannot be played here.'], 'only an all-invalid drop needs a separate notice');
assert.ok(Array.isArray(man.file_handlers) && man.file_handlers[0].accept['video/mp4'] && man.file_handlers[0].accept['video/mp4'].includes('.mp4') && man.file_handlers[0].accept['audio/mpeg'].includes('.mp3'), 'file handlers');
assert.ok(html.includes('lq.setConsumer'), 'launch consumer');
assert.ok(html.includes('pad274') && html.includes('gamepadconnected'), 'game controller');
assert.ok(html.includes('if (raw && !/^[a-z][a-z0-9+.-]*:\\/\\//i.test(raw)) raw = "https://" + raw;'), 'playlist link without scheme');
assert.ok(html.includes('lpShotCopyBtn') && html.includes('new ClipboardItem'), 'copy frame');
assert.ok(html.includes('swp274'), 'swipe to remove');
assert.ok(html.includes('.help-card .actions{flex-wrap:wrap}'), 'help row wraps');
assert.ok(html.includes('k==="n"||k==="N"||k==="p"||k==="P"'), 'local N/P');
console.log('PASS round274 ok');
