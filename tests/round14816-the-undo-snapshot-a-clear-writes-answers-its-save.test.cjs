/* Round 14816 (w3-storage): the undo snapshot a Clear writes answers its save, and says so when it is refused. */
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.resolve(__dirname, '..');
const named = require('./page-source.cjs').namedScripts(root).find((f) => /^app-1\.[0-9a-f]+\.js$/.test(f));
assert.ok(named, 'the page names an app-1 bundle');
const app = fs.readFileSync(path.join(root, named), 'utf8');

function body(name) {
  const at = app.indexOf('function ' + name + '(');
  assert.ok(at >= 0, 'the bundle still has ' + name);
  let depth = 0, end = -1;
  for (let i = at + ('function ' + name).length; i < app.length; i++) {
    if (app[i] === '{') depth++;
    else if (app[i] === '}') { depth--; if (depth === 0) { end = i + 1; break; } }
  }
  assert.ok(end > at, name + ' closes');
  return app.slice(at, end);
}

const saveSrc = body('restoreSave9378');
const readSrc = body('restoreRead9378');
const writeSrc = body('restoreWrite9378');

function run(mode) {
  const said = [];
  const toasts = [];
  const store = {};
  const ctx = {
    RESTORE_KEY9378: 'vp-restore9378.v1',
    RESTORE_CAP9378: 5,
    JSON, Object, String, Array, Number, Date, console,
    T: (x) => x,
    storageWarn: () => said.push('warn'),
    localStorage: {
      getItem: (k) => (k in store ? store[k] : null),
      setItem: (k, v) => { if (mode === 'full') { const e = new Error('full'); e.name = 'QuotaExceededError'; throw e; } store[k] = String(v); }
    },
    paintRestore9378: () => {},
    setTimeout: (fn) => { fn(); },
    window: { toastFail9064: (m) => toasts.push(m) }
  };
  vm.runInNewContext(readSrc + '\n' + saveSrc + '\n' + writeSrc + '\nthis.__save = restoreSave9378; this.__write = restoreWrite9378;', ctx);
  return { ctx, said, toasts, store };
}

// 1. the browser refuses: the snapshot save answers false
const full = run('full');
assert.equal(full.ctx.__save({ later: { at: Date.now(), rows: [1] } }), false, 'a refused snapshot save answers false');
assert.equal(full.said.length, 1, 'the app still warns that storage refused the write');

// 2. and the Clear path says the undo will not survive a reload, after its own line
const clearFull = run('full');
const dropped = clearFull.ctx.__write('later', [{ id: 'a' }, { id: 'b' }], null);
assert.equal(dropped, 0, 'the write still reports how many rows the cap dropped');
assert.equal(clearFull.toasts.length, 1, 'a refused snapshot is said once');
assert.ok(/undo/i.test(clearFull.toasts[0]), 'the sentence names the undo');
assert.ok(/refused|reload/i.test(clearFull.toasts[0]), 'and says why it will not be there: refused, and not after a reload');

// 3. there is room: the save answers true, the snapshot is stored, and nothing is said
const room = run('room');
assert.equal(room.ctx.__save({ later: { at: Date.now(), rows: [1] } }), true, 'a snapshot that went through answers true');
assert.equal(room.toasts.length, 0, 'a snapshot that went through says nothing about it');
const clearRoom = run('room');
clearRoom.ctx.__write('later', [{ id: 'a' }], null);
assert.equal(clearRoom.toasts.length, 0, 'a clear whose snapshot was written says nothing extra');
assert.ok(String(clearRoom.store['vp-restore9378.v1']).indexOf('"later"') > 0, 'and the snapshot is in the store');

console.log('PASS the undo snapshot a Clear writes answers its save: refused means false and a sentence about the undo after a reload, written means true and silence');
