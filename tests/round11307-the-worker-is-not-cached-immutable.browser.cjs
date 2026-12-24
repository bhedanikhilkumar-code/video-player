// Run with: node tests/round11307-the-worker-is-not-cached-immutable.browser.cjs
//
// Worker 14, round 11307. _headers gives every root .js a year of immutable caching, because "the app's script files
// carry a content hash in their name, so a given name never changes". sw.js is a root .js and carries no content hash:
// it is the one file whose change is what makes a browser install a new worker, and it is served by the deploy at
// https://vp-player.pages.dev/ as
//
//     cache-control: no-cache, public, max-age=31536000, immutable
//
// - the /sw.js rule and the /*.js rule merged into one self-contradictory header. `immutable` is the browser's licence
// not to revalidate, and a browser that takes it on a worker script stops asking for a new one, which is the update
// path the whole app depends on.
//
// This test reads _headers the way the host does - path globs, most specific rule per path, headers accumulated - and
// checks the two promises that file makes: the worker is revalidated, and the content-hashed scripts are not.
//
// The guards, shown able to fail, by name, both measured: put the rule back on /*.js and assertion A fails, with the
// merged Cache-Control that the live site answers; take the rule off the hashed scripts entirely and assertion B fails,
// because a year of caching is the point of a content-hashed name.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');

const root = path.resolve(__dirname, '..');

// The subset of the host's _headers semantics this file needs: a path glob per line ("/" starts a block), the last
// matching rule wins for a header of the same name, and every matching rule contributes its other headers.
function headersFor(file, text) {
  const blocks = [];
  let cur = null;
  for (const raw of text.split('\n')) {
    const line = raw.replace(/\r$/, '');
    if (!line.trim() || line.trim().startsWith('#')) continue;
    if (!/^\s/.test(line)) { cur = { glob: line.trim(), headers: [] }; blocks.push(cur); continue; }
    if (cur) cur.headers.push(line.trim());
  }
  const matches = (glob, p) => {
    if (glob === '/*') return true;
    if (glob.indexOf('*') < 0) return glob === p;
    const re = new RegExp('^' + glob.split('*').map((s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('[^/]*') + '$');
    return re.test(p);
  };
  const out = {};
  for (const b of blocks) {
    if (!matches(b.glob, file)) continue;
    for (const h of b.headers) {
      const i = h.indexOf(':');
      if (i < 0) continue;
      out[h.slice(0, i).trim().toLowerCase()] = h.slice(i + 1).trim();
    }
  }
  return out;
}

const text = fs.readFileSync(path.join(root, '_headers'), 'utf8');

// A: the worker must be revalidated. A freshness lifetime or `immutable` on it is the browser's licence to stop asking.
const worker = headersFor('/sw.js', text);
const cc = String(worker['cache-control'] || '');
assert.match(cc, /no-cache|max-age=0/, 'the worker must be served revalidated: ' + JSON.stringify(cc));
assert.equal(/max-age=[1-9]/.test(cc), false, 'the worker must not carry a freshness lifetime: ' + JSON.stringify(cc));
assert.equal(/immutable/.test(cc), false, 'the worker must not be immutable - that is a year of no update checks: ' + JSON.stringify(cc));

// B: the content-hashed scripts keep the year, so the fix is not "stop caching scripts".
const bundle = headersFor('/app-1.7c81fdd434.js', text);
assert.match(String(bundle['cache-control'] || ''), /max-age=31536000/, 'a content-hashed bundle keeps its year: ' + JSON.stringify(bundle['cache-control']));
const pack = headersFor('/lang-hi.0123456789.js', text);
assert.match(String(pack['cache-control'] || ''), /max-age=31536000/, 'a content-hashed language pack keeps its year: ' + JSON.stringify(pack['cache-control']));

console.log('the worker is not cached immutable: ' + JSON.stringify({ worker: cc, bundle: bundle['cache-control'], pack: pack['cache-control'] }));
