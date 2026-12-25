// The page as a browser sees it: index.html with every external script the page loads inlined where the page loads
// it. Static tests read the app's source to assert that a sentence is there, that a function has a shape, that a
// literal has a translation row - and once the app's script lives in its own file, reading index.html alone would
// return a page with no script in it, so those tests would pass or fail for a new reason and nobody would know which.
// This returns the same text a person's browser assembles, in load order, and returns index.html unchanged while the
// script is still inline, so a file can move to it before the extraction lands.
const fs = require('node:fs');
const path = require('node:path');
const defaultRoot = path.join(__dirname, '..');
// Round 13001 (w2): an optional root, so the two gate-shaped scripts that run against another tree can read that tree's
// assembled page instead of hand-rolling their own copy. The default is the app this file lives in, exactly as before.
module.exports = function pageSource(root) {
  root = root || defaultRoot;
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  return html.replace(/<script\b[^>]*\bsrc="([^"]+\.js)"[^>]*><\/script>/g, function (whole, src) {
    const file = path.join(root, src.replace(/^\.?\//, ''));
    try { return '<script>\n' + fs.readFileSync(file, 'utf8') + '\n</script>'; }
    catch (e) {
      // Round 8551, from worker 3 through main. This used to return the tag unchanged, so a tree missing the bundle the page
      // loads came back as a page with four of its five scripts inlined - 2.0 MB instead of 11.0 MB - and about thirty guards
      // that scan the assembled page went red as if main were broken, each of them with its own plausible assertion text. A
      // page that could not be assembled is not a page with fewer rows; it is not the page, and saying so here is the only
      // place that can tell a real red from a tree that is missing a file.
      console.error('page-source: index.html loads ' + src + ' and that file is not in this tree (' + file + '). '
        + 'Refusing to return a partial page: a missing script makes every guard that scans it read a fraction of the rows '
        + 'and fail as though main were broken. Restore the file, or relink the bundle if its name changed.');
      process.exit(2);
    }
  });
};

// Round 8998: the names of the external scripts the page loads, so a test that needs the file list does not read
// index.html itself. Round 9351 refuses a test that reads index.html directly, because reading it alone returns a page
// with no script in it once the app lives in its own file - and three tests were doing exactly that to find the names.
module.exports.namedScripts = function namedScripts(root) {
  root = root || defaultRoot;
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  return [...new Set([...html.matchAll(/<script\b[^>]*\bsrc="([^"]+\.js)"/g)].map((m) => m[1].replace(/^\.?\//, '')))];
};
