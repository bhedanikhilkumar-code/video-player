/* Round 14804 (w3-storage): a note save the browser refuses answers false and the card says it was not saved. */
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.resolve(__dirname, '..');
const named = require('./page-source.cjs').namedScripts(root).find((f) => /^app-1\.[0-9a-f]+\.js$/.test(f));
assert.ok(named, 'the page names an app-1 bundle');
const app = fs.readFileSync(path.join(root, named), 'utf8');

const at = app.indexOf('function notesSave() {');
assert.ok(at >= 0, 'the bundle still has the note save');
let depth = 0, end = -1;
for (let i = at + 'function notesSave()'.length; i < app.length; i++) {
  if (app[i] === '{') depth++;
  else if (app[i] === '}') { depth--; if (depth === 0) { end = i + 1; break; } }
}
assert.ok(end > at, 'the note save closes');
const src = app.slice(at, end);

// Measured on this tree with the browser refusing every write (1 KB chunks, then 64-byte chunks, then a 64-byte probe
// refused): the video-notes card read "Not saved - export a backup before closing." and vp-notes.v1 stayed empty. This
// pins the two halves of that truth: the save answers false, and the card has a sentence to say.
function run(mode) {
  const warned = [];
  const store = {};
  const ctx = {
    NOTES_KEY: 'vp-notes.v1',
    notes: { dQw4w9WgXcQ: 'a note worth keeping' },
    notesBaseline239: {},
    JSON, Object, String, Array, console,
    storageWarn: () => warned.push(1),
    localStorage: {
      getItem: (k) => (k in store ? store[k] : null),
      setItem: (k, v) => {
        if (mode === 'full') { const e = new Error('full'); e.name = 'QuotaExceededError'; throw e; }
        store[k] = String(v);
      }
    }
  };
  vm.runInNewContext(src + '\nthis.__save = notesSave;', ctx);
  const first = ctx.__save();
  return { first, warned: warned.length, stored: store['vp-notes.v1'], notes: ctx.notes };
}

// 1. the browser refuses every write: the save answers false, says so, and the store is not written
const full = run('full');
assert.equal(full.first, false, 'a refused note save answers false, so the card cannot say "Note saved"');
assert.equal(full.warned, 1, 'the app says the write was refused');
assert.equal(full.stored, undefined, 'nothing was written to the note store');
assert.equal(full.notes.dQw4w9WgXcQ, 'a note worth keeping', 'the words stay in memory, so a later save can retry them');

// 2. there is room: the save answers true and the row is stored
const room = run('room');
assert.equal(room.first, true, 'a save with room answers true');
assert.equal(room.warned, 0, 'a save that went through says nothing about storage');
assert.ok(String(room.stored).indexOf('a note worth keeping') > 0, 'the row is in the store');

// 3. after space is freed (the card asks for an export first), the same save answers true again
{
  const warned = [];
  const store = {};
  let full = true;
  const ctx = {
    NOTES_KEY: 'vp-notes.v1',
    notes: { dQw4w9WgXcQ: 'kept through a refusal' },
    notesBaseline239: {},
    JSON, Object, String, Array, console,
    storageWarn: () => warned.push(1),
    localStorage: {
      getItem: (k) => (k in store ? store[k] : null),
      setItem: (k, v) => { if (full) { const e = new Error('full'); e.name = 'QuotaExceededError'; throw e; } store[k] = String(v); }
    }
  };
  vm.runInNewContext(src + '\nthis.__save = notesSave;', ctx);
  assert.equal(ctx.__save(), false, 'the first save is refused');
  full = false;
  assert.equal(ctx.__save(), true, 'once there is room the same save answers true');
  assert.ok(String(store['vp-notes.v1']).indexOf('kept through a refusal') > 0, 'and the words that survived the refusal are the ones stored');
}

// the card's sentence, quoted from the bundle the person reads
assert.ok(app.indexOf('Not saved - export a backup before closing.') > 0, 'the notes card still has the sentence it says over a refused save');

console.log('PASS a refused note save answers false and says so, keeps the words for a later retry, and answers true again once there is room');
