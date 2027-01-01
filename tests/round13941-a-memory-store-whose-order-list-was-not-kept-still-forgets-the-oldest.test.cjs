/* Round 13941 (w3-storage): a memory store whose order list the browser would not keep still forgets the oldest video.
   Runs the app's own trim out of the bundle in a vm across two sessions, with the memory write landing and the order write
   refused: the store must stay at its cap, and the second session must name the oldest video the store still holds. */
const fs = require('fs'), path = require('path'), vm = require('vm');

const root = path.resolve(__dirname, '..');
// Round N (w14): the page is read through tests/page-source.cjs, which is the one door a static test uses
// for the page. The bundle's name comes from the helper's own list, not from the raw markup - the assembled
// page has no src attributes left to match.
const named = require('./page-source.cjs').namedScripts(root).find((f) => /^app-1\.[0-9a-f]+\.js$/.test(f));
if (!named) { console.error('FAIL the page names no app-1 bundle'); process.exit(1); }
const app = fs.readFileSync(path.join(root, named), 'utf8');

const i = app.indexOf('window.__vpTrimMemVideos13129 = function');
if (i < 0) { console.error('FAIL the bundle has no trim'); process.exit(1); }
const j = app.indexOf('\n    };', i);
if (j < 0) { console.error('FAIL the trim does not close'); process.exit(1); }
const trimSrc = app.slice(i, j + '\n    };'.length);
if (app.indexOf('memIds13941 = Object.keys(mem)') < 0) {
  console.error('FAIL the trim does not rebuild an order that does not describe the store');
  process.exit(1);
}

const CAP = 25, KEY = 'vp-abmem.v1';
function session(store, refuseOrder) {
  const localStorage = {
    getItem: (k) => (k in store ? store[k] : null),
    setItem: (k, v) => {
      if (refuseOrder && k === KEY + '.o') { const e = new Error('quota'); e.name = 'QuotaExceededError'; throw e; }
      store[k] = String(v);
    },
    removeItem: (k) => { delete store[k]; },
  };
  const ctx = { localStorage, JSON, Object, String, Array, console, window: {} };
  vm.runInNewContext(trimSrc + '\nwindow.__vpMemVideosMax13129=' + CAP + ';', ctx);
  const mem = JSON.parse(store[KEY] || '{}'), order = JSON.parse(store[KEY + '.o'] || '[]');
  return {
    mem, order,
    add(id) {
      mem[id] = { a: 1, b: 2 };
      const o = order.filter((x) => x !== id); o.push(id);
      order.length = 0; order.push.apply(order, o);
      const dropped = ctx.window.__vpTrimMemVideos13129(order, mem);
      try { localStorage.setItem(KEY, JSON.stringify(mem)); } catch (e) {}
      try { localStorage.setItem(KEY + '.o', JSON.stringify(order)); } catch (e) {}
      return dropped;
    },
  };
}
function run(refuseOrder) {
  const store = {};
  const a = session(store, refuseOrder);
  for (let n = 1; n <= CAP; n++) a.add('v' + n);
  const first = a.add('v26');
  const b = session(store, refuseOrder);
  const memAtReload = Object.keys(b.mem).length;
  const second = b.add('v27');
  return { first, memAtReload, second, memAtEnd: Object.keys(b.mem).length };
}

const refusing = run(true), landing = run(false);

/* The order write refusing on every save, across three reloads: the order is rebuilt from the memories on every trim, so the
   cap must still hold and every add must still name the oldest video the store holds. This is the case that decides whether
   "rebuilt rather than kept" is a limit at all. */
function runMany(refuseOrder) {
  const store = {};
  const seed = session(store, refuseOrder);
  for (let n = 1; n <= CAP; n++) seed.add('v' + n);
  const out = [];
  for (let s = 0; s < 3; s++) {
    const x = session(store, refuseOrder);
    const dropped = x.add('w' + s);
    out.push({ dropped: dropped, mem: Object.keys(x.mem).length });
  }
  return out;
}
const many = runMany(true), manyLanding = runMany(false);
const bad = [];
if (refusing.first.join() !== 'v1') bad.push('with the order write refused the first add named ' + JSON.stringify(refusing.first) + ' instead of the oldest (v1)');
if (refusing.memAtReload !== CAP) bad.push('with the order write refused the store came back holding ' + refusing.memAtReload + ' memories for a cap of ' + CAP);
if (refusing.second.join() !== 'v2') bad.push('with the order write refused the next add named ' + JSON.stringify(refusing.second) + ' instead of the oldest the store still holds (v2)');
if (refusing.memAtEnd !== CAP) bad.push('with the order write refused the store ended at ' + refusing.memAtEnd + ' memories for a cap of ' + CAP);
if (landing.first.join() !== 'v1' || landing.second.join() !== 'v2' || landing.memAtEnd !== CAP) {
  bad.push('the landing case changed: ' + JSON.stringify(landing));
}
const wantMany = ['v1', 'v2', 'v3'];
[many, manyLanding].forEach(function (runSet, which) {
  const name = which === 0 ? 'with the order write refused on every save' : 'with the order write landing';
  runSet.forEach(function (r, i) {
    if (r.mem !== CAP) bad.push(name + ', reload ' + (i + 1) + ' ended at ' + r.mem + ' memories for a cap of ' + CAP);
    if (r.dropped.join() !== wantMany[i]) bad.push(name + ', reload ' + (i + 1) + ' named ' + JSON.stringify(r.dropped) + ' instead of the oldest still held (' + wantMany[i] + ')');
  });
});
if (bad.length) { console.error('FAIL ' + bad.join('; ')); process.exit(1); }
console.log('PASS a memory store whose order list was not kept still forgets the oldest video it holds - the cap holds at ' + CAP + ' across a reload, the next add names the oldest, and it holds for three reloads with the order write refused on every save');
