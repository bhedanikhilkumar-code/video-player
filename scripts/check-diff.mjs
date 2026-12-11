#!/usr/bin/env node
// Round 7682 (worker 3): a worker's merge guard counted the paths a PR reported and expected a
// rename to appear twice, so a clean rename came back as a discrepancy. A guard that cries wolf
// teaches the habit of merging past it, which is how a real foreign change gets through on the day
// the guard is right. This compares what actually changed - each entry is a file or a rename pair,
// read from git itself rather than from a hosted compare - and names every entry that was not
// declared, plus every removed line that no declaration covers.
//
// usage: node scripts/check-diff.mjs <baseRef> <headRef> [--file PATH]... [--rename NEW:OLD]...
//                                        [--removed TEXT]...
//   --file    a path this change is expected to add, modify or delete
//   --rename  a path this change is expected to move, as new:old
//   --removed a substring that every removed line must contain (repeat for each intended removal);
//             with none given, any removed line is reported as foreign
// exit 0 = the change is exactly what was declared, 1 = it is not.
import { execFileSync } from 'node:child_process';

function git(args) {
  return execFileSync('git', args, { encoding: 'utf8' });
}

// git's own view of the change: one entry per path, with a rename carrying both names.
export function changedEntries(base, head) {
  const out = [];
  const text = git(['diff', '--name-status', '-M', '--diff-filter=ACDMRT', base, head]);
  for (const line of text.split('\n')) {
    if (!line.trim()) continue;
    const parts = line.split('\t');
    const status = parts[0];
    if (status.startsWith('R') || status.startsWith('C')) out.push({ kind: 'rename', status, path: parts[2], previousPath: parts[1] });
    else out.push({ kind: 'file', status, path: parts[1] });
  }
  return out;
}

// The lines a change takes out, one per removed line, without the diff headers.
// The lines two blobs disagree on, used for a rename where the old path no longer exists at head.
export function removedLinesBetween(oldSpec, newSpec) {
  const text = git(['diff', '-U0', oldSpec, newSpec]);
  return text.split('\n').filter((l) => l.startsWith('-') && !l.startsWith('---')).map((l) => l.slice(1));
}

export function removedLines(base, head, path) {
  const text = git(['diff', '-U0', base, head, '--', path]);
  return text.split('\n').filter((l) => l.startsWith('-') && !l.startsWith('---')).map((l) => l.slice(1));
}

export function checkDiff({ base, head, files = [], renames = [], removed = [] }) {
  const actual = changedEntries(base, head);
  const problems = [];
  const declared = new Set();
  const wanted = new Set();
  for (const f of files) wanted.add('file:' + f);
  for (const r of renames) wanted.add('rename:' + r);
  const key = (e) => (e.kind === 'rename' ? 'rename:' + e.path + ':' + e.previousPath : 'file:' + e.path);
  const actualKeys = new Set(actual.map(key));
  for (const e of actual) {
    const k = key(e);
    declared.add(k);
    if (!wanted.has(k)) problems.push('undeclared change: ' + k);
  }
  for (const w of wanted) if (!actualKeys.has(w)) problems.push('declared change did not happen: ' + w);
  for (const e of actual) {
    // a rename's removals are the lines its two blobs disagree on, not the whole of the old file
    const lines = e.kind === 'rename' ? removedLinesBetween(base + ':' + e.previousPath, head + ':' + e.path) : removedLines(base, head, e.path);
    if (!lines.length) continue;
    if (!removed.length) { for (const l of lines) problems.push('foreign removed line in ' + e.path + ': ' + l.trim().slice(0, 120)); continue; }
    for (const l of lines) if (!removed.some((r) => l.includes(r))) problems.push('foreign removed line in ' + e.path + ': ' + l.trim().slice(0, 120));
  }
  return { actual, problems, ok: problems.length === 0 };
}

function main(argv) {
  const rest = argv.slice(2);
  const positional = rest.filter((a, i) => !a.startsWith('--') && !(i > 0 && rest[i - 1].startsWith('--')));
  const opt = (name) => rest.flatMap((a, i) => (a === name && rest[i + 1] !== undefined ? [rest[i + 1]] : []));
  const [base, head] = positional;
  if (!base || !head) {
    console.error('usage: node scripts/check-diff.mjs <baseRef> <headRef> [--file PATH]... [--rename NEW:OLD]... [--removed TEXT]...');
    return 2;
  }
  const res = checkDiff({ base, head, files: opt('--file'), renames: opt('--rename'), removed: opt('--removed') });
  for (const e of res.actual) console.log('  ' + (e.kind === 'rename' ? 'rename ' + e.previousPath + ' -> ' + e.path : e.status + ' ' + e.path));
  if (res.ok) { console.log('DIFF PASS: ' + res.actual.length + ' change(s), all declared'); return 0; }
  for (const p of res.problems) console.log('  ' + p);
  console.log('DIFF FAIL: ' + res.problems.length + ' problem(s)');
  return 1;
}

if (import.meta.url === 'file://' + process.argv[1]) process.exitCode = main(process.argv);
