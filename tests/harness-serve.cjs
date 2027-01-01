// Round 16482 (w13), from main and w2: the harness answers a missing file by naming it.
//
// The harness served the tree with `catch { r.writeHead(404); r.end(); }` - an empty body and nothing printed. So a page that
// asked for a file the served tree did not have booted half way, never reached ready, and reported "Cannot read properties of
// undefined (reading 'indexOf')" somewhere in a bundle, with no line anywhere naming the file that was missing. That is how one
// absent script became an unexplained boot failure for three lanes on three different bases.
//
// The handler is its own module so a guard can drive it without a browser: the 404 names the file, the root it looked in, and it
// prints the same line the harness's own output carries.
const fs = require('node:fs');
const path = require('node:path');

function makeHandler(root, opts) {
  const html = (opts || {}).html;
  return function (q, r) {
    let f = null;
    try {
      f = path.join(root, new URL(q.url, 'http://local').pathname.replace(/^\//, '') || 'index.html');
      r.setHeader('Content-Type', f.endsWith('.html') ? 'text/html' : f.endsWith('.js') ? 'application/javascript' : 'application/octet-stream');
      r.end(fs.readFileSync(f.endsWith('/index.html') && html ? html : f));
    } catch (e) {
      const missing = f || String((q && q.url) || '');
      const body = 'harness 404: ' + missing + ' - the page asked for it and it is not in the tree the harness serves ('
        + root + ')';
      console.log('HARNESS-404 ' + body);
      r.writeHead(404, { 'Content-Type': 'text/plain' });
      r.end(body);
    }
  };
}

module.exports = { makeHandler };
