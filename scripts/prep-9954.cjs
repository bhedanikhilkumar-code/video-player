// Round 9954 (worker 14): re-apply the whole round onto whatever main is now, and print the three lines land.py's
// --prep wants. Every edit is applied by pattern and is idempotent, so a second run on an already-prepared tree does
// nothing. The bundle is found through index.html, so a relink upstream does not break it.
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');
const crypto = require('crypto');

const cwd = process.argv[2] || '/downloads/vp';
const run = (cmd) => execSync(cmd, { cwd, encoding: 'utf8' }).trim();
const base = run('git rev-parse HEAD');
// Captured before anything is edited: the old bundle's own bytes, which is its base hash. This clone is a partial clone
// (--filter=blob:none), so `git cat-file` on a blob it never fetched fails here - the working tree at the base is the
// reliable copy, and at this point it is unmodified.
const oldBundle = bundleName();
const oldBundleSha = crypto.createHash('sha256').update(fs.readFileSync(cwd + '/' + oldBundle)).digest('hex');
const sha = (p) => {
  try { return crypto.createHash('sha256').update(execSync('git cat-file blob ' + base + ':' + p, { cwd, encoding: 'latin1' }), 'latin1').digest('hex'); }
  catch (e) { return null; }
};

function bundleName() {
  return run("grep -o 'app-1\\.[0-9a-f]*\\.js' index.html | head -1");
}
function edit(file, pairs, marker) {
  let s = fs.readFileSync(file, 'utf8');
  if (s.indexOf(marker) >= 0) { console.log('prep: ' + path.basename(file) + ' already carries ' + marker); return false; }
  for (const [oldText, newText, label] of pairs) {
    const n = s.split(oldText).length - 1;
    if (n !== 1) throw new Error(path.basename(file) + ' ' + label + ': expected 1 occurrence, found ' + n);
    s = s.replace(oldText, newText);
  }
  fs.writeFileSync(file, s);
  console.log('prep: edited ' + path.basename(file));
  return true;
}

// 1. The card.
const bundle = bundleName();
edit(cwd + '/' + bundle, [
  ['var cache = await caches.open("vp-thumbs-v1");',
    'var cache = await caches.open("vp-thumbs-prepared-v1");', 'prep cache'],
  ['var keys = await cache.keys(); for (var j=0; j<keys.length-400; j++) await cache.delete(keys[j]);',
    'var keys = await cache.keys(); preparedTrimmed342 = Math.max(0, keys.length-400); for (var j=0; j<preparedTrimmed342; j++) await cache.delete(keys[j]);', 'prep trim'],
  ['async function cacheCount() { var c = await caches.open("vp-thumbs-v1"); count = (await c.keys()).length; }',
    'async function cacheCount() { var c = await caches.open("vp-thumbs-prepared-v1"); var ks = await c.keys(); count = ks.length; var byId342 = {}, full342 = 0, rec342 = []; ks.forEach(function (k) { var m342 = /\\/vi\\/([a-zA-Z0-9_-]{11})\\//.exec(k.url); if (!m342) return; byId342[m342[1]] = (byId342[m342[1]] || 0) + 1; }); try { rec342 = JSON.parse(localStorage.getItem("vp-pics-prepared.v1") || "[]"); } catch (e342) { rec342 = []; } if (!Array.isArray(rec342)) rec342 = []; rec342.forEach(function (id342) { if ((byId342[id342] || 0) >= 2) full342++; }); preparedVideos342 = { full: full342, any: rec342.length }; }', 'cacheCount'],
  ['var busy = false, cancelled = false, controller = null, reportKey = "", stats = null, count = null;',
    'var busy = false, cancelled = false, controller = null, reportKey = "", stats = null, count = null, preparedVideos342 = null, preparedTrimmed342 = 0;', 'card state'],
  ['if (count !== null) text += " " + T("Saved pictures: {n}").replace("{n}",count);',
    'if (count !== null) text += " " + T("Saved pictures: {n}").replace("{n}",count);\n      if (preparedVideos342) text += " " + T("Prepared videos: {n}/{total}").replace("{n}",preparedVideos342.full).replace("{total}",preparedVideos342.any);\n      if (preparedTrimmed342) text += " " + T("Only the first 200 videos are kept. The earlier pictures were cleared.");', 'paint'],
  ['await cacheCount(); reportKey = cancelled ? "Picture preparation cancelled." : "Picture preparation finished.";',
    'try { var rec342 = JSON.parse(localStorage.getItem("vp-pics-prepared.v1") || "[]"); if (!Array.isArray(rec342)) rec342 = []; source.slice(0,100).forEach(function (x342) { var at342 = rec342.indexOf(x342.id); if (at342 >= 0) rec342.splice(at342, 1); rec342.push(x342.id); }); while (rec342.length > 200) rec342.shift(); localStorage.setItem("vp-pics-prepared.v1", JSON.stringify(rec342)); } catch (e342) {}\n        await cacheCount(); reportKey = cancelled ? "Picture preparation cancelled." : "Picture preparation finished.";', 'record'],
  ['try { await caches.delete("vp-thumbs-v1"); count = 0; reportKey = "Pictures cleared. Your library is unchanged."; }',
    'try { await caches.delete("vp-thumbs-v1"); await caches.delete("vp-thumbs-prepared-v1"); try { localStorage.removeItem("vp-pics-prepared.v1"); } catch (e342) {} count = 0; preparedVideos342 = null; preparedTrimmed342 = 0; reportKey = "Pictures cleared. Your library is unchanged."; }', 'clear'],
  ['"Only the first 100 videos are included.": [',
    '"Prepared videos: {n}/{total}": ["तैयार वीडियो: {n}/{total}", "તૈયાર વીડિયો: {n}/{total}"],\n    "Only the first 200 videos are kept. The earlier pictures were cleared.": ["सिर्फ पहले 200 वीडियो रखे जाते हैं. पहले के चित्र मिट गए.", "માત્ર પહેલા 200 વીડિયો રખાય છે. પહેલાંનાં ચિત્રો કઢાયાં."],\n    "Only the first 100 videos are included.": [', 'table'],
], 'vp-thumbs-prepared-v1');

// 2. The worker.
edit(cwd + '/sw.js', [
  ['var THUMBS = "vp-thumbs-v1", THUMB_MAX = 400;',
    'var THUMBS = "vp-thumbs-v1", THUMB_MAX = 400;\n// Round 9954: a picture the person prepared for a trip is not the same thing as a picture the library happened to\n// show. The prepared set gets its own cache, so the browsing trim can never take one, and the fetch handler below\n// asks it first. The worker cannot read localStorage, so a list of prepared addresses in the app\'s own storage would\n// be invisible to the half that does the trimming - a second cache is the only place both sides can see.\nvar PREPARED = "vp-thumbs-prepared-v1", PREPARED_MAX = 400;', 'consts'],
  ['function trimThumbs(cache) {\n  return cache.keys().then(function(keys) {\n    return Promise.all(keys.slice(0, Math.max(0, keys.length - THUMB_MAX)).map(function(key) { return cache.delete(key); }));\n  });\n}',
    'function trimThumbs(cache) {\n  return cache.keys().then(function(keys) {\n    return Promise.all(keys.slice(0, Math.max(0, keys.length - THUMB_MAX)).map(function(key) { return cache.delete(key); }));\n  });\n}\n// Round 9954: the prepared set has its own cap, and only the card\'s own preparation calls this. Nothing on the browsing\n// path may ever trim it - that is the whole promise the card makes before a trip.\nfunction trimPrepared(cache) {\n  return cache.keys().then(function(keys) {\n    return Promise.all(keys.slice(0, Math.max(0, keys.length - PREPARED_MAX)).map(function(key) { return cache.delete(key); }));\n  });\n}', 'trimPrepared'],
  ['    e.respondWith(caches.open(THUMBS).catch(function() { return null; }).then(function(cache) {\n      if (!cache) return fetch(req).catch(function() { return Response.error(); });',
    '    // Round 9954: the prepared set is asked first, and its hit is served exactly as it was saved - not refreshed back\n    // into the browsing cache, because that cache is the one that trims, and putting a prepared picture back in it\n    // would hand it to the trim the prepared cache exists to escape.\n    e.respondWith(caches.open(PREPARED).catch(function() { return null; }).then(function(prep) {\n      return prep ? prep.match(req).then(function(p) { return (p && p.type !== "opaque") ? p : null; }, function() { return null; }) : null;\n    }).then(function(preparedHit) {\n      if (preparedHit) return preparedHit;\n      return caches.open(THUMBS).catch(function() { return null; }).then(function(cache) {\n        if (!cache) return fetch(req).catch(function() { return Response.error(); });', 'fetch head'],
  ['        return hit || net.catch(function() { return Response.error(); });\n      });\n    }));\n    return;',
    '        return hit || net.catch(function() { return Response.error(); });\n      });\n      });\n    }));\n    return;', 'fetch tail'],
], 'PREPARED_MAX');

// 3. The note.
const notePath = cwd + '/docs/lane-notes/w14.md';
let note = fs.readFileSync(notePath, 'utf8');
if (note.indexOf('Round 9954 (worker 14)') < 0) {
  const section = fs.readFileSync('/tmp/w14-9954-section.md', 'utf8');
  fs.writeFileSync(notePath, note + section);
  console.log('prep: appended the 9954 section to the lane note');
} else {
  console.log('prep: the lane note already carries round 9954');
}

// 3. The reset list lives in index.html, not in a bundle: round 9203's guard reads the page source and refuses a store
// the code touches that nobody decided about. A record of what the card prepared is derived state about cached
// pictures, so Reset to default forgets it.
let html = fs.readFileSync(cwd + '/index.html', 'utf8');
if (html.indexOf('"vp-pics-prepared.v1"') < 0) {
  const n = html.split('KEYS = ["vp-prefs.v1"').length - 1;
  if (n !== 1) throw new Error('index.html reset list: expected 1 occurrence, found ' + n);
  html = html.replace('KEYS = ["vp-prefs.v1", ', 'KEYS = ["vp-prefs.v1", "vp-pics-prepared.v1", ');
  fs.writeFileSync(cwd + '/index.html', html);
  console.log('prep: added the prepared record to the reset list in index.html');
} else {
  console.log('prep: the reset list already carries the prepared record');
}

// 4. Relink: the bundle's name is its content hash, and gate rule 8 checks it.
if (!fs.existsSync(cwd + '/tests/round9954-the-prepared-pictures-outrank-the-browsing-cache.browser.cjs')) {
  throw new Error('the round 9954 test is not in the tree');
}
run('node scripts/vp-relink.cjs ' + oldBundle);
const newBundle = bundleName();
// Any app-1 the page does not name is a leftover from an earlier attempt in this tree, and the gate refuses a bundle
// that is present and unloaded (check-bundles). Clean them here rather than leaving the next attempt to find them.
for (const f of fs.readdirSync(cwd)) {
  if (/^app-1\.[0-9a-f]{10}\.js$/.test(f) && f !== newBundle) {
    fs.unlinkSync(cwd + '/' + f);
    console.log('prep: removed the stray bundle ' + f);
  }
}
console.log('prep: relinked ' + oldBundle + ' -> ' + newBundle);

// 5. The patch module, with the base hashes of every file this round touches that already exists at the base.
const lines = [
  '# Round 9954 (worker 14): prepared pictures outrank the browsing cache - a second cache the browsing trim never',
  '# touches, the worker asking it first, the card recording which videos it prepared, and Review naming coverage.',
  '# Test: tests/round9954-the-prepared-pictures-outrank-the-browsing-cache.browser.cjs (green; red with the card',
  '# preparing into the browsing cache, and red without the prepared-first lookup in the worker).',
];
let n = 0;
for (const p of ['index.html', 'sw.js', 'docs/lane-notes/w14.md']) {
  const h = sha(p);
  if (!h) throw new Error(p + ' is not in the base');
  lines.push('BASEFILE_' + n + ' = "' + p + ' ' + h + '"');
  n++;
}
// The old bundle is a rename, so it must be declared WHOLEFILE "<path> <sha> absent" - a BASEFILE entry for a path that
// is also deleted sends the gate into a line-by-line check of an 11 MB file it is removing.
const oldSha = oldBundleSha;
if (!oldSha) throw new Error('the old bundle ' + oldBundle + ' has no hash at the base, so the rename cannot be declared');
lines.push('WHOLEFILE_' + n + ' = "' + oldBundle + ' ' + oldSha + ' absent"');
fs.writeFileSync(cwd + '/scripts/patch-9954.py', lines.join('\n') + '\n');
console.log('prep: wrote scripts/patch-9954.py');

console.log('base ' + base);
console.log('files ' + ['index.html', newBundle, 'sw.js', 'docs/lane-notes/w14.md', 'scripts/patch-9954.py',
  'tests/round9954-the-prepared-pictures-outrank-the-browsing-cache.browser.cjs'].join(' '));
console.log('delete ' + oldBundle);
console.log('patch scripts/patch-9954.py');
