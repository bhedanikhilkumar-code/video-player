// GUARD-BUDGET: 60 s
// Round 16253 (w13), measured: 15 of 21 fetch sites have no abort signal and no timer; three are the oEmbed calls a person waits on.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
// the bundles are content-addressed and another lane's landing renames them, so the file is read from the page, not by name
const page = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const bundle = (page.match(/app-1\.[0-9a-f]{10}\.js/) || [])[0];
assert.ok(bundle, 'index.html names an app-1 bundle');
const src = fs.readFileSync(path.join(root, bundle), 'utf8');

assert.ok(src.includes('window.vpFetchDeadline = function (url, opts, ms)'), 'one door with a deadline');
assert.ok(src.includes('ctl.abort()'), 'the deadline aborts the request');
const oembed = (src.match(/window\.vpFetchDeadline\("https:\/\/www\.youtube\.com\/oembed/g) || []).length;
assert.ok(oembed === 3, 'all three oEmbed calls a person waits on go through it, found ' + oembed);
assert.ok(!/^\s+fetch\("https:\/\/www\.youtube\.com\/oembed/m.test(src), 'and none of them still calls fetch directly');
assert.ok(src.includes('function () { return "unknown"; })'), 'giving up is counted as unknown, not as a dead video');

// the helper itself: a request that never settles gives up, and one that answers does not
const start = src.indexOf('window.vpFetchDeadline = function (url, opts, ms) {');
const end = src.indexOf('\n  };', start) + '\n  };'.length;
const helper = src.slice(start, end);
assert.ok(helper.length > 100, 'the helper is readable');
const win = { AbortController: AbortController };
let aborted = false, mode = 'hang';
win.fetch = function (url, opts) {
  if (mode === 'ok') return Promise.resolve({ ok: true });
  return new Promise(function (resolve, reject) {
    if (opts && opts.signal) {
      opts.signal.addEventListener('abort', function () {
        aborted = true;
        var e = new Error('aborted'); e.name = 'AbortError'; reject(e);
      });
    }
    // never resolves on its own: this is the network that dies mid-request
  });
};
new Function('window', 'fetch', 'setTimeout', 'clearTimeout', helper + '\nreturn window.vpFetchDeadline;')(
  win, win.fetch, setTimeout, clearTimeout);
const gaveUp = win.vpFetchDeadline('https://x/y', null, 30);
gaveUp.then(function () { throw new Error('a request that never settles must not resolve'); },
            function () {
              assert.ok(aborted, 'the deadline aborted it');
              mode = 'ok';
              return win.vpFetchDeadline('https://x/y', null, 30).then(function (r) {
                assert.equal(r.ok, true, 'a request that answers is returned as it is');
                console.log('ok - a request that waits has a deadline');
              });
            })
      .catch(function (e) { console.error('FAILED:', e && e.message); process.exit(1); });
