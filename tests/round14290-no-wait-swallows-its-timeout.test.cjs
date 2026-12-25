// Round 14290 (w14): a guard's wait must not swallow its own timeout.
//
// The shape: `p.waitForFunction(...)` (or waitForEvent, waitForSelector, waitForLoadState) whose statement ends in
// `.catch(() => {})`. A timeout then passes silently, the guard goes on reading the state it never confirmed, and it
// fails two steps later with a message about a line, a sentence or a count - a red that names the wrong thing and sends
// the next lane to the app instead of to the wait. Twenty-three of these were converted by hand today; this check is
// what stops the twenty-fourth coming back, and the list below is the backlog that is still to convert, file:line.
//
// The match is by statement, not by line: the wait's own parentheses are walked to their close and only a `.catch` that
// follows that close counts. A `.catch` on a neighbouring statement - `v.play().catch(() => {})` after a wait - is not a
// swallowed wait, and a line-based grep calls it one.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

// The backlog as it stood when this check landed. Shrink it as sites convert; never add to it.
const KNOWN = new Set([
  "round11262-the-goal-ring-works-on-a-local-file.browser.cjs:30",
  "round12528-an-open-page-is-told-a-new-build-is-ready.browser.cjs:129",
  "round12557-the-reload-does-not-claim-the-device-file-came-back.browser.cjs:116",
  "round13147-a-build-that-renamed-only-app-4-is-an-update.browser.cjs:136",
  "round13207-the-display-name-strips-only-a-known-extension.browser.cjs:44",
  "round13224-no-row-paints-its-clamped-title.browser.cjs:71",
  "round13266-the-old-copy-offers-an-update.browser.cjs:126",
  "round13270-the-tail-starts-on-a-whole-character-continue.browser.cjs:53",
  "round13270-the-tail-starts-on-a-whole-character-continue.browser.cjs:61",
  "round13270-the-tail-starts-on-a-whole-character-picker.browser.cjs:53",
  "round13270-the-tail-starts-on-a-whole-character-picker.browser.cjs:61",
  "round13270-the-tail-starts-on-a-whole-character-remembered.browser.cjs:53",
  "round13270-the-tail-starts-on-a-whole-character-remembered.browser.cjs:61",
  "round13270-the-tail-starts-on-a-whole-character-stats.browser.cjs:53",
  "round13270-the-tail-starts-on-a-whole-character-stats.browser.cjs:61",
  "round13395-nothing-jumps-the-first-time-the-page-is-scrolled.browser.cjs:66",
  "round14138-tell-a-friend-copies-when-the-share-sheet-refuses.browser.cjs:71",
  "round14138-tell-a-friend-copies-when-the-share-sheet-refuses.browser.cjs:104",
  "round14224-the-scan-keeps-its-highlight-clear-of-the-dock.browser.cjs:53",
  "round14276-a-mixed-batch-says-which-link-failed.browser.cjs:45",
  "round3414w4-feat-pill-containment.browser.cjs:11",
  "round5901-look-reset-appearance.browser.cjs:16",
  "round5937-sync-row-wraps-in-pairs.browser.cjs:8",
  "round8185-subtitle-shift-refused-write-warns.browser.cjs:34",
  "round8405w4-why-translated.browser.cjs:31",
  "round8678-the-pointer-follows-the-settings.browser.cjs:82",
  "round8743-a-note-follows-the-language-switch.browser.cjs:67",
  "round9436-a-damaged-activity-log-keeps-its-bytes.browser.cjs:10",
  "round9789-paste-says-what-happened.browser.cjs:50",
  "round9789-paste-says-what-happened.browser.cjs:59",
  "round9872-lane13-the-card-says-the-same-at-the-end.browser.cjs:50",
]);

const WAIT = /waitFor(Function|Event|Selector|LoadState)\s*\(/g;

function closeParen(text, open) {
  let depth = 0, quote = null;
  for (let i = open; i < text.length; i++) {
    const ch = text[i];
    if (quote) {
      if (ch === '\\') { i++; continue; }
      if (ch === quote) quote = null;
    } else if (ch === '"' || ch === "'" || ch === '`') quote = ch;
    else if (ch === '(') depth++;
    else if (ch === ')') { depth--; if (depth === 0) return i; }
  }
  return -1;
}

function offenders(text) {
  const out = [];
  WAIT.lastIndex = 0;
  let m;
  while ((m = WAIT.exec(text)) !== null) {
    const close = closeParen(text, m.index + m[0].length - 1);
    if (close < 0) continue;
    const rest = text.slice(close + 1, close + 80).replace(/^\s+/, '');
    if (/^\.catch\(\s*\(\s*\)\s*=>\s*\{\s*\}\s*\)/.test(rest)) {
      out.push(text.slice(0, m.index).split('\n').length);
    }
  }
  return out;
}

test('no guard adds a wait that swallows its own timeout', () => {
  const dir = __dirname;
  const files = fs.readdirSync(dir).filter((f) => f.endsWith('.browser.cjs'));
  const fresh = [];
  for (const f of files) {
    for (const line of offenders(fs.readFileSync(path.join(dir, f), 'utf8'))) {
      const key = f + ':' + line;
      if (!KNOWN.has(key)) fresh.push(key);
    }
  }
  assert.deepEqual(fresh, [], 'a wait that ends in .catch(() => {}) hides its own timeout; name the state it waited for: '
    + fresh.join(' '));
});
