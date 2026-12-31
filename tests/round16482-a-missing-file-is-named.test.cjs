// GUARD-BUDGET: 10 s - measured 0.2 s in this box's own pool on 2026-12-30 (two handler calls), plus margin.
// Round 16482 (w13), from main and w2: a file the served tree does not have is named.
//
// The harness answered a missing file with an empty 404 and printed nothing, so a page that asked for a file the served tree did
// not have booted half way and failed somewhere inside a bundle with "Cannot read properties of undefined (reading 'indexOf')".
// Three lanes lost a window to that on three different bases. This asks what a lane asks: when the file is missing, does the
// answer say which one?
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const { makeHandler } = require('./harness-serve.cjs');

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'harness-404-'));
fs.writeFileSync(path.join(root, 'index.html'), '<!doctype html><title>probe</title>');
fs.writeFileSync(path.join(root, 'app-1.aaaaaaaaaa.js'), 'var probe = 1;\n');

function ask(handler, url) {
  const seen = { status: 200, headers: {}, body: '' };
  const res = {
    setHeader: (k, v) => { seen.headers[k.toLowerCase()] = v; },
    writeHead: (code, h) => { seen.status = code; if (h) for (const k of Object.keys(h)) seen.headers[k.toLowerCase()] = h[k]; },
    end: (body) => { seen.body = body == null ? '' : String(body); },
  };
  const lines = [];
  const realLog = console.log;
  console.log = (...a) => lines.push(a.join(' '));
  try { handler({ url }, res); } finally { console.log = realLog; }
  return { ...seen, lines };
}

const handler = makeHandler(root);

const present = ask(handler, '/app-1.aaaaaaaaaa.js');
assert.equal(present.status, 200, 'a file the tree has should still be served');
assert.match(String(present.body), /var probe = 1/, 'the file the tree has should arrive whole');

const missingName = 'app-1.bbbbbbbbbb.js';
const missing = ask(handler, '/' + missingName);
assert.equal(missing.status, 404, 'a file the tree does not have should still be a 404');
assert.match(String(missing.body), new RegExp(missingName.replace(/\./g, '\\.')),
  'the 404 body should name the file the page asked for, and it says: ' + String(missing.body).slice(0, 160));
assert.ok(missing.lines.some((l) => l.includes(missingName)),
  'the harness output should carry the missing file\'s name, so a boot failure in a guard\'s log points at it: '
  + JSON.stringify(missing.lines.slice(0, 3)));


// And the harness has to be the thing that serves through it, or this is a module nobody runs.
const harness = fs.readFileSync(path.join(__dirname, 'round538-harness.cjs'), 'utf8');
assert.match(harness, /harness-serve\.cjs/,
  'the harness should serve through this handler, not keep its own copy of the empty 404');

console.log('round 16482: a file the served tree does not have is named in the answer and in the harness output');
