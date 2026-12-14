// Round 9655 (w2): the page ended at </html> and then carried a stray block of Python patch-script text -
// "REMOVED = r'''" and nine lines of old source under it. It was left there by a commit's companion patch
// script, and a browser renders anything after </html> as ordinary text, so every visitor's page ended with
// a wall of code. Nothing about it is subtle once seen; the point of this test is that nobody has to see it.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const end = html.lastIndexOf('</html>');
assert.ok(end > 0, 'index.html has a closing </html>');
const after = html.slice(end + '</html>'.length);
assert.equal(after.trim(), '', 'nothing but whitespace may follow </html> - a browser renders it as page text (found ' + JSON.stringify(after.trim().slice(0, 120)) + ')');
// The block that was actually there, named once so the failure is recognisable if it comes back.
assert.ok(!/REMOVED\s*=\s*r'''/.test(html), 'no patch-script fragment ("REMOVED = r\'\'\'") in index.html');
console.log('PASS nothing but whitespace follows </html> (' + after.trim().length + ' characters after it)');
