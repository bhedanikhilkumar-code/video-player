// Move the page's large inline script blocks into their own content-hashed files, so a repeat visit downloads
// nothing and the page's own bytes are what is left to fetch. Blocks stay in place and in order, one file per block,
// which keeps every block's top-level scope exactly as it was - concatenating them into one file would merge 99
// scopes into one and turn a duplicate `const` across two blocks into a SyntaxError.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const root = path.resolve(__dirname, '..');
const MIN = 50000;
const file = path.join(root, 'index.html');
let html = fs.readFileSync(file, 'utf8');
const made = [];
let n = 0;
html = html.replace(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g, function (whole, body) {
  if (body.length < MIN) return whole;
  n++;
  const hash = crypto.createHash('sha1').update(body).digest('hex').slice(0, 10);
  const name = 'app-' + n + '.' + hash + '.js';
  fs.writeFileSync(path.join(root, name), body);
  made.push({ name, bytes: body.length });
  return '<script src="' + name + '"></script>';
});
fs.writeFileSync(file, html);
console.log(JSON.stringify({ extracted: made, pageBytes: html.length }, null, 1));
