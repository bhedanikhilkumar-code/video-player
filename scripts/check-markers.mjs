#!/usr/bin/env node
// Round 3550 (worker 4): merges have quietly dropped other lanes' CSS lines - a rule with a
// "Round NNNN" comment vanished from index.html even though the commit that added it was an
// ancestor of main. The base guard each worker runs only protects the worker doing the merge.
// This reads the round markers out of two refs and names every marker the second one lost.
//
// usage: node scripts/check-markers.mjs [baseRef] [headRef]
// defaults: base = <head>^1, head = HEAD, file = index.html (override with MARKER_FILE)
import { execFileSync } from 'node:child_process';

export const MARKER = /\bRound\s+(\d+)(?:\s*\(worker\s*(\d+)\))?/g;

// Every round marker in the text, as { key, round, worker, line }.
export function extractMarkers(text) {
  const out = [];
  String(text).split('\n').forEach((lineText, i) => {
    MARKER.lastIndex = 0;
    let m;
    while ((m = MARKER.exec(lineText)) !== null) {
      const round = Number(m[1]);
      const worker = m[2] ? Number(m[2]) : null;
      out.push({ key: worker ? `Round ${round} (worker ${worker})` : `Round ${round}`, round, worker, line: i + 1 });
    }
  });
  return out;
}

// Markers in base that are gone from head, one entry per distinct marker key.
export function lostMarkers(baseText, headText) {
  const head = new Set(extractMarkers(headText).map((m) => m.key));
  const seen = new Set();
  const lost = [];
  for (const m of extractMarkers(baseText)) {
    if (head.has(m.key) || seen.has(m.key)) continue;
    seen.add(m.key);
    lost.push(m);
  }
  return lost;
}

export function report(baseText, headText, { base = 'base', head = 'head' } = {}) {
  const baseMarkers = extractMarkers(baseText).length;
  const lost = lostMarkers(baseText, headText);
  const lines = [];
  if (!lost.length) {
    lines.push(`PASS: all ${baseMarkers} round markers in ${base} are still in ${head}`);
  } else {
    lines.push(`FAIL: ${lost.length} round markers in ${base} are missing from ${head}`);
    for (const m of lost) lines.push(` - ${m.key} (was line ${m.line})`);
  }
  return { ok: !lost.length, lost, lines, baseMarkers };
}

function show(ref, file) {
  try {
    return execFileSync('git', ['show', `${ref}:${file}`], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  } catch (e) {
    return null;
  }
}

// Round 9785 (w2): this defaulted to index.html, and after round 9353 moved the script into content-hashed app-*.js files
// it printed "SKIP: cannot read app-*.js at HEAD~3 or HEAD (no git history for it)" - a tool that had quietly stopped
// checking the only file that changes. Worse, a hashed name changes on every edit, so comparing one file by name can never
// work: the markers have to be compared across the set of files the page loads at each ref.
const PAGE_FILE = /^app-[0-9]+\.[0-9a-f]+\.js$/;
function scriptFiles(ref) {
  try {
    return execFileSync('git', ['ls-tree', '--name-only', ref], { encoding: 'utf8' })
      .split('\n').map((l) => l.trim()).filter((f) => f === 'index.html' || PAGE_FILE.test(f));
  } catch (e) { return []; }
}
function pageText(ref) {
  const files = scriptFiles(ref);
  if (!files.length) return null;
  return files.map((f) => show(ref, f) || '').join('\n');
}

const isCli = process.argv[1] && process.argv[1].endsWith('check-markers.mjs');
if (isCli) {
  const one = process.env.MARKER_FILE || '';
  const head = process.argv[3] || 'HEAD';
  const base = process.argv[2] || `${head}^1`;
  let baseText, headText, what;
  if (one) { baseText = show(base, one); headText = show(head, one); what = one; }
  else { baseText = pageText(base); headText = pageText(head); what = 'the page and its ' + scriptFiles(head).length + ' script file(s)'; }
  if (baseText === null || headText === null) {
    console.log(`SKIP: cannot read ${what} at ${base} or ${head}`);
    process.exit(0);
  }
  const r = report(baseText, headText, { base, head });
  r.lines.forEach((l) => console.log(l));
  process.exit(r.ok ? 0 : 1);
}
