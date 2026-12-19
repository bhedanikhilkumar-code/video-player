#!/usr/bin/env node
// Round NUMBER (worker 4), from main and w14: the app's raw stores each carry a validator in VP_RAW_KEYS, and the backup round
// trip guard (tests/round9461-...) needs one sample value per store that its own validator accepts. w14 added a store key
// (vp-pics-prepared.v1) and the guard went red on main - and it surfaced hours later, when some other lane happened to run that
// guard, because the landing gate never ran it. A round that adds a store owes its sample in the same commit.
//
// This is the gate-shaped version: no browser, no page load, just the page's own validator map against the sample pool. The pool
// lives here rather than in the guard so there is one list, and the guard requires it.
//
// usage: node scripts/check-raw-key-samples.cjs [DIR]     (default: the current directory)
// exit: 0 every store has a sample its validator accepts; 1 otherwise; 2 bad arguments.
const fs = require('node:fs');
const path = require('node:path');

// The candidate pool the round trip guard draws on. A store's validator has to accept at least one of these - that is what makes
// the store round-trippable in the guard, not merely declared.
const SAMPLES = ['0', '1', '2', '3', '5', '7', '10', '30', '60', '90', '128', '192', '320',
  'new', 'az', 'rate', 'short', 'long', 'recent', 'off', 'pro-1', 'w-glass', 'y-solid', 'c-clear',
  'left', 'right', 'br', 'std', 'all', 'thirds', '[]', '{}', '{"a":1}', '["dQw4w9WgXcQ"]',
  '12:30', '90s', 'true', 'false', 'dark', 'light', 'auto',
  // the page backdrop is a data URL and its validator wants 100 base64 characters at least
  'data:image/png;base64,' + 'A'.repeat(120)];

// The page as the browser assembles it: index.html with every script it loads inlined where the page loads it.
function pageSource(root) {
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  return html.replace(/<script\b[^>]*\bsrc="([^"]+\.js)"[^>]*><\/script>/g, (whole, src) => {
    try { return '\n<script>\n' + fs.readFileSync(path.join(root, src.replace(/^\.?\//, '')), 'utf8') + '\n</script>\n'; }
    catch (e) { return whole; }
  });
}

// The map literal: every "store": /validator/ pair between `VP_RAW_KEYS = {` and the closing `};`.
function rawKeys(src) {
  const start = src.indexOf('VP_RAW_KEYS');
  if (start < 0) return null;
  const open = src.indexOf('{', start);
  const close = src.indexOf('};', open);
  if (open < 0 || close < 0) return null;
  const body = src.slice(open + 1, close);
  const out = [];
  const re = /"([^"]+)"\s*:\s*\/((?:\\.|[^\\/])+)\/([a-z]*)/g;
  let m;
  while ((m = re.exec(body))) out.push({ key: m[1], source: m[2], flags: m[3] });
  return out;
}

function main() {
  const root = process.argv[2] || '.';
  if (!fs.existsSync(path.join(root, 'index.html'))) {
    console.error('check-raw-key-samples: no index.html in ' + root + ', so there is no page to read');
    return 2;
  }
  const keys = rawKeys(pageSource(root));
  if (!keys) {
    console.error('check-raw-key-samples: the page has no VP_RAW_KEYS map, so nothing ties a raw store to a validator');
    return 2;
  }
  const unmatched = [];
  for (const k of keys) {
    let re;
    try { re = new RegExp('^(?:' + k.source + ')$', k.flags); }
    catch (e) { unmatched.push({ key: k.key, why: 'its validator does not compile: ' + e.message }); continue; }
    if (!SAMPLES.some((s) => re.test(s))) unmatched.push({ key: k.key, why: 'no sample in the pool passes ' + re });
  }
  if (unmatched.length) {
    for (const u of unmatched) {
      console.error('index.html: the raw store ' + u.key + ' has no sample value its own validator accepts (' + u.why + ')');
    }
    console.error('check-raw-key-samples: ' + unmatched.length + ' of ' + keys.length + ' raw stores owe a sample - add one to '
      + 'SAMPLES in scripts/check-raw-key-samples.cjs in the same commit that adds the store');
    return 1;
  }
  console.log('check-raw-key-samples: ' + keys.length + ' raw stores, every one has a sample its own validator accepts');
  return 0;
}

if (require.main === module) process.exit(main());

module.exports = { SAMPLES, rawKeys, pageSource };
