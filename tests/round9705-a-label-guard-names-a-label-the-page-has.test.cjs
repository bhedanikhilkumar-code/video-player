/* Round 9705 (w2): twenty-four guards were asserting a Gujarati button label the app no longer says.

   The term decision is recorded in docs/term-consistency.md: volume is वॉल्यूम / વોલ્યુમ and sound is आवाज़ / અવાજ, so
   the two controls stop sharing a word. A later round applied it - 39 Hindi and 37 Gujarati occurrences - and the
   guards that pin those labels one by one were left behind: twenty-two volume buttons still expected અવાજ and two
   copy-time buttons still expected the shorter sentence without "વિડિયોમાં". Main has been red on twenty-four browser
   tests since, and nothing said so, because each of them is a single label assertion that only runs when someone
   runs that file.

   This is the guard for the shape of that mistake. A label guard should name a label the page has: it reads every
   test that pins a button's text against a regular expression, takes the expression's text, and requires the page to
   contain it. A wording change in the app then fails one test with a sentence about a stale expectation, instead of
   silently leaving a file that fails only when someone runs it - and a guard cannot be "fixed" by loosening it,
   because the thing it names has to exist.

   What it can see: `getElementById('id').textContent),/regex/` and nothing else. A label asserted through
   `innerText`, through a variable, through `assert.equal` on a string, or through a selector rather than an id is
   outside it, and the twenty-four files this round repaired were found by the same narrow pattern - which is how
   they were found at all. */
const fs = require('fs');
const path = require('path');
const page = require('./page-source.cjs')();
const unescape = (s) => s.replace(/\\u([0-9a-fA-F]{4})/g, (m, h) => String.fromCharCode(parseInt(h, 16)));
const pagePlain = unescape(page);

const dir = path.join(__dirname);
const stale = [];
let checked = 0;
for (const f of fs.readdirSync(dir).filter((n) => /\.browser\.cjs$/.test(n))) {
  const src = unescape(fs.readFileSync(path.join(dir, f), 'utf8'));
  for (const m of src.matchAll(/getElementById\('([A-Za-z0-9_]+)'\)\.textContent\)\s*,\s*\/((?:\\.|[^/\n]){4,200})\//g)) {
    const body = m[2].replace(/\\(.)/g, '$1');
    // Only a label: a sentence with a space, no regular-expression syntax and no slash. A label built at runtime - a
    // clock, a progress line, a count - is not a label this scan can look for, and its guard is asserting a computed
    // value rather than a word the page carries. Excluding them by shape is what keeps this scan from naming five
    // innocent files, and it is stated here rather than hidden in an allowlist.
    if (!/ /.test(body) || /[\\[\](){}|*+?^$/]/.test(body) || !/[A-Za-z\u0900-\u0aff]/.test(body)) continue;
    checked++;
    if (pagePlain.indexOf(body) < 0) stale.push(f + ': #' + m[1] + ' expects "' + body.slice(0, 50) + '"');
  }
}
if (stale.length) {
  for (const s of stale) console.error('round 9705: ' + s + ' - the page does not contain that label, so this guard fails whenever it is run');
  process.exit(1);
}
if (checked < 200) { console.error('round 9705: only ' + checked + ' label guards found - this scan is reading a tree without them'); process.exit(1); }
console.log('round 9705: ' + checked + ' button-label guards name a label the page contains');
