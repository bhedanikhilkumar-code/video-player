/* Round 14842 (w3-storage): a restore point the browser refused to remove stays on screen and says why. */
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

const src = [body('restoreRead9378'), body('restoreSave9378'), body('restoreDrop9378')].join('\n');

function run(mode) {
  const toasts = [];
  const warned = [];
  const store = { 'vp-restore9378.v1': JSON.stringify({ later: { at: Date.now(), total: 2, rows: [{ id: 'a' }, { id: 'b' }], extra: null } }) };
  const ctx = {
    RESTORE_KEY9378: 'vp-restore9378.v1',
    JSON, Object, String, Array, Number, Date, console,
    T: (x) => x,
    storageWarn: () => warned.push(1),
    paintRestore9378: () => {},
    setTimeout: (fn) => { fn(); },
    window: { toastFail9064: (m) => toasts.push(m) },
    localStorage: {
      getItem: (k) => (k in store ? store[k] : null),
      setItem: (k, v) => { if (mode === 'full') { const e = new Error('full'); e.name = 'QuotaExceededError'; throw e; } store[k] = String(v); }
    }
  };
  vm.runInNewContext(src + '\nthis.__drop = restoreDrop9378;', ctx);
  const ok = ctx.__drop('later');
  return { ok, toasts, warned, store };
}

// 1. the browser refuses the write: the point stays on the device (so the card, which is painted from the store, keeps it)
//    and the person is told why
const full = run('full');
assert.equal(full.ok, false, 'a refused removal answers false');
assert.equal(full.warned.length, 1, 'the app still warns that storage refused the write');
assert.ok(String(full.store['vp-restore9378.v1']).indexOf('"later"') > 0, 'the restore point is still in the store, so it is still on screen');
assert.equal(full.toasts.length, 1, 'the refusal is said once');
assert.ok(/restore point/i.test(full.toasts[0]), 'the sentence names the restore point');
assert.ok(/still here/i.test(full.toasts[0]), 'and says the point is still there');

// 2. there is room: the point is gone from the store, nothing extra is said
const room = run('room');
assert.equal(room.ok, true, 'a removal that went through answers true');
assert.equal(String(room.store['vp-restore9378.v1']).indexOf('"later"'), -1, 'the restore point is gone from the store');
assert.equal(room.toasts.length, 0, 'a removal that went through says nothing extra');

console.log('PASS a restore point the browser refused to remove stays in the store and on screen and says why, and a removal that went through takes it away quietly');
