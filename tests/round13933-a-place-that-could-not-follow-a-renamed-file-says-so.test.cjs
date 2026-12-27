/* Round 13933 (w3-storage): a saved place that could not follow a renamed file says so.
   Runs the round's own named move out of the bundle in a vm against a store that refuses the write and one that takes it,
   and reads the store back in both cases: a refused move must report false and leave the place under the old key, a landed
   move must report true and leave it under the new name. It also holds the shelf's sentence to the refusal it belongs to. */
const fs = require('fs'), path = require('path'), vm = require('vm');

const root = path.resolve(__dirname, '..');
// Round N (w14): the page is read through tests/page-source.cjs, which is the one door a static test uses
// for the page. The bundle's name comes from the helper's own list, not from the raw markup - the assembled
// page has no src attributes left to match.
const named = require('./page-source.cjs').namedScripts(root).find((f) => /^app-1\.[0-9a-f]+\.js$/.test(f));
if (!named) { console.error('FAIL the page names no app-1 bundle'); process.exit(1); }
const app = fs.readFileSync(path.join(root, named), 'utf8');

const FN = 'window.__vpPosMove13933';
const at = app.indexOf(FN + ' = function');
if (at < 0) { console.error('FAIL the bundle has no ' + FN); process.exit(1); }
const end = app.indexOf('\n      };\n', at);
if (end < 0) { console.error('FAIL the move function does not close'); process.exit(1); }
const fnSrc = app.slice(at, end + '\n      };'.length);

const OLD = 'file:old.mp4|1000|111';
const NOW = 'file:new.mp4|1000|111';

function run(refuse) {
  const store = { 'vp-lp-pos.v1': JSON.stringify({ [OLD]: { t: 222 } }) };
  const localStorage = {
    getItem: (k) => (k in store ? store[k] : null),
    setItem: (k, v) => {
      if (refuse) { const e = new Error('quota'); e.name = 'QuotaExceededError'; throw e; }
      store[k] = String(v);
    },
    removeItem: (k) => { delete store[k]; },
  };
  const ctx = { localStorage, JSON, Object, String, Array, console };
  ctx.window = ctx;
  vm.runInNewContext(fnSrc, ctx);
  let moved;
  try { moved = ctx.window['__vpPosMove13933'](OLD, NOW); } catch (e) { console.error('FAIL the move threw: ' + e.message); process.exit(1); }
  const pm = JSON.parse(store['vp-lp-pos.v1'] || '{}');
  return { moved, oldPlace: pm[OLD] ? pm[OLD].t : null, newPlace: pm[NOW] ? pm[NOW].t : null };
}

const refusing = run(true), accepting = run(false);
const bad = [];
if (refusing.moved !== false) bad.push('a refused move reported ' + JSON.stringify(refusing.moved) + ' instead of false');
if (refusing.oldPlace !== 222) bad.push('a refused move did not leave the place under the old key (read ' + JSON.stringify(refusing.oldPlace) + ')');
if (refusing.newPlace !== null) bad.push('a refused move wrote the place to the new name anyway');
if (accepting.moved !== true) bad.push('a landed move reported ' + JSON.stringify(accepting.moved) + ' instead of true');
if (accepting.newPlace !== 222) bad.push('a landed move did not put the place under the new name (read ' + JSON.stringify(accepting.newPlace) + ')');
if (accepting.oldPlace !== null) bad.push('a landed move left the old key behind');

/* The call site must read the answer: the sentence is the whole point of the round. */
if (!/if \(window\.__vpPosMove13933\(k, kNow\) === false\) posMoved13933 = false;/.test(app)) {
  bad.push('the rename path does not read what the move returned');
}
if (!/if \(posMoved13933 === false\) \{/.test(app)) bad.push('nothing tests the refused move before saying it');
const sentence = 'Renamed, but its saved position stayed with the old name: browser storage is full or blocked.';
const row = app.match(new RegExp('"' + sentence.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '": \\[("[^"]*"), ("[^"]*")\\]'));
if (!row) bad.push('the sentence has no translation row');
else {
  if (!/[\u0900-\u097F]/.test(row[1])) bad.push('the Hindi row is not Hindi');
  if (!/[\u0A80-\u0AFF]/.test(row[2])) bad.push('the Gujarati row is not Gujarati');
}
/* The old inline write is gone: the move happens in one place only. */
if (app.indexOf('if (pm && typeof pm === "object" && !Array.isArray(pm) && pm[k] && !pm[kNow]) { pm[kNow] = pm[k]; delete pm[k]; localStorage.setItem("vp-lp-pos.v1"') >= 0) {
  bad.push('the swallowed inline move is still in the bundle');
}

if (bad.length) { console.error('FAIL ' + bad.join('; ')); process.exit(1); }
console.log('PASS a refused move reports false and leaves the place under the old key, a landed move puts it under the new name, the rename path reads the answer, and the shelf says it in Hindi and Gujarati');
