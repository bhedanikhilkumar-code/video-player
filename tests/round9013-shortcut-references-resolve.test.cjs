// Round 9013: the feature finder does not restate a shortcut - its rows point at the help list by id, like
// "#sc31". That keeps the two places from disagreeing about a key, but it means a renamed or removed help
// row silently orphans a finder row: the row stays in the finder and jumps nowhere. This checks the whole
// file, so the drift fails a test instead of being found by a person tapping a row that does nothing.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");

function audit(html) {
  const ids = new Set();
  // ids written in the markup
  for (const m of html.matchAll(/\bid\s*=\s*"([^"]+)"/g)) ids.add(m[1]);
  for (const m of html.matchAll(/\bid\s*=\s*'([^']+)'/g)) ids.add(m[1]);
  // ids assigned in script: el.id = "x" / el.id='x'
  for (const m of html.matchAll(/\.id\s*=\s*["']([^"']+)["']/g)) ids.add(m[1]);
  // references of the form "#sc..." used as a target
  const refs = new Set();
  for (const m of html.matchAll(/["'](#sc[0-9A-Za-z_]+)["']/g)) refs.add(m[1].slice(1));
  const missing = [...refs].filter((r) => !ids.has(r)).sort();
  return { ids: ids.size, refs: refs.size, missing };
}

const html = require('./page-source.cjs')();
const result = audit(html);
assert.deepEqual(result.missing, [], "every #sc reference resolves to an id that exists: " + JSON.stringify(result.missing));

// The audit can fail: a reference to an id that is not in the file is caught.
const broken = html.replace('"#sc9434"', '"#scNoSuchRow9999"');
const caught = audit(broken);
assert.deepEqual(caught.missing, ["scNoSuchRow9999"], "and the check catches a reference that resolves to nothing");

console.log("PASS every shortcut reference resolves (" + result.refs + " references against " + result.ids + " ids), and the check catches a dangling one");
