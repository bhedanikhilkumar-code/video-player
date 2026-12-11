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

const isCli = process.argv[1] && process.argv[1].endsWith('check-markers.mjs');
if (isCli) {
  const file = process.env.MARKER_FILE || 'index.html';
  const head = process.argv[3] || 'HEAD';
  const base = process.argv[2] || `${head}^1`;
  const baseText = show(base, file);
  const headText = show(head, file);
  if (baseText === null || headText === null) {
    console.log(`SKIP: cannot read ${file} at ${base} or ${head} (no git history for it)`);
    process.exit(0);
  }
  const r = report(baseText, headText, { base, head });
  r.lines.forEach((l) => console.log(l));
  process.exit(r.ok ? 0 : 1);
}
