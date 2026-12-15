// The page as a browser sees it: index.html with every external script the page loads inlined where the page loads
// it. Static tests read the app's source to assert that a sentence is there, that a function has a shape, that a
// literal has a translation row - and once the app's script lives in its own file, reading index.html alone would
// return a page with no script in it, so those tests would pass or fail for a new reason and nobody would know which.
// This returns the same text a person's browser assembles, in load order, and returns index.html unchanged while the
// script is still inline, so a file can move to it before the extraction lands.
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
module.exports = function pageSource() {
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  return html.replace(/<script\b[^>]*\bsrc="([^"]+\.js)"[^>]*><\/script>/g, function (whole, src) {
    try { return '<script>\n' + fs.readFileSync(path.join(root, src.replace(/^\.?\//, '')), 'utf8') + '\n</script>'; }
    catch (e) { return whole; }
  });
};
