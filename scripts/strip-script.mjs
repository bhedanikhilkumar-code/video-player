// Strips comments and indentation from a file the browser downloads, without touching a character of code.
//
// Why a build step rather than an edit: 862 KB of the 3.0 MB payload is comments and indentation - 29% - and no
// browser needs any of it, while a person reading the repository needs all of it. So the repository keeps its
// comments and the shipped artifact loses them.
//
// Why a parser rather than a regular expression: this app's own source contains the words it would be matched
// against. A `//` inside a string, a `/*` inside a regular expression, an indented template literal that is
// whitespace the person sees - a regex eats all three, silently. This module parses with acorn, deletes exactly the
// comment ranges the parser reports, and throws rather than shipping a file it could not parse.
//
// Line numbers are preserved by construction: a removed comment keeps its newlines, and indentation is removed only
// at the start of a line, so every line of the stripped file is the same line of the original. A stack trace from a
// user's browser therefore lands on the line a person would open in the repository, and the emitted source map maps
// line to line on top of that.
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, mkdirSync, readdirSync, statSync, unlinkSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);

function acorn() {
  try {
    return require('acorn');
  } catch (err) {
    // A lane reads this message, not a stack trace, so it says what is missing, why, and the command that fixes it.
    throw new Error([
      'strip: the stripper needs the acorn parser, and this worktree does not have it installed.',
      '  acorn is a devDependency of this repository (package.json), used by scripts/strip-script.mjs to find the',
      '  comments it removes. Nothing is wrong with the code.',
      '  Fix it by running, in this worktree:',
      '      npm install',
      '  That also installs playwright, which the --with-load guards need. Nothing was written.'
    ].join('\n'));
  }
}
// The build asks this before it touches anything, so a missing parser costs a message rather than a half-written dist.
export function checkParser() { acorn(); return true; }

// Every range where a run of spaces or tabs at the start of a line is content, not layout.
function protectedRanges(ast) {
  const ranges = [];
  (function walk(node) {
    if (!node || typeof node.type !== 'string') return;
    if (node.type === 'TemplateLiteral' || node.type === 'Literal') ranges.push([node.start, node.end]);
    for (const key of Object.keys(node)) {
      const value = node[key];
      if (Array.isArray(value)) value.forEach(walk);
      else if (value && typeof value === 'object' && typeof value.type === 'string') walk(value);
    }
  })(ast);
  return ranges;
}

// Sorted, merged ranges, so a line start is answered by walking a pointer forward instead of scanning every range.
function mergeRanges(ranges) {
  const sorted = ranges.filter(([a, b]) => b > a).sort((x, y) => x[0] - y[0]);
  const out = [];
  for (const r of sorted) {
    const last = out[out.length - 1];
    if (last && r[0] <= last[1]) last[1] = Math.max(last[1], r[1]);
    else out.push([r[0], r[1]]);
  }
  return out;
}

// Deletes comments outright, including their newlines, and removes leading indentation outside strings and
// templates. The output is shorter in lines as well as bytes, so it carries a real line map: every output line
// knows which line of the original it came from, and a stack trace resolves through the emitted source map.
// Round 14896 (lane queue): the strip is a pure function of the source, and the package build is paid per tree - so a
// round re-applied on a moved base strips the same 12 MB again for nothing (1.7 s each time). The output is cached in the
// repository's git directory, keyed by the source's own sha256; the git common dir rather than the tree, so every worktree
// shares one cache and no check that reads a clean worktree has to know about it. VP_STRIP_CACHE overrides the place.
function stripCacheDir() {
  if (process.env.VP_STRIP_CACHE) return process.env.VP_STRIP_CACHE;
  try {
    const root = fileURLToPath(new URL('../', import.meta.url));
    const gitDir = execFileSync('git', ['rev-parse', '--git-common-dir'], { cwd: root, encoding: 'utf8' }).trim();
    return path.join(path.resolve(root, gitDir), 'vp-strip-cache');
  } catch (e) { return null; }
}
// A cache that grows without bound is a second defect: the bundle changes most rounds, so keep the newest few and drop the
// rest by mtime. Six is well over what one round touches (the bundle plus the language packs) and bounds the directory.
const STRIP_CACHE_KEEP = 6;
function pruneStripCache(dir) {
  try {
    const files = readdirSync(dir).map(name => ({ name, at: statSync(path.join(dir, name)).mtimeMs })).sort((a, b) => b.at - a.at);
    for (const { name } of files.slice(STRIP_CACHE_KEEP)) unlinkSync(path.join(dir, name));
  } catch (e) { /* housekeeping: a cache that cannot prune is still a working cache */ }
}
function stripCacheKey(code, keepLines) {
  return createHash('sha256').update(keepLines ? 'keep' : 'cut').update('\u0000').update(code).digest('hex');
}

export function stripJs(code, filename = 'source', options = {}) {
  const keepLines = !!options.keepLines;
  const cacheDir = stripCacheDir();
  const cacheKey = cacheDir ? stripCacheKey(code, keepLines) : null;
  if (cacheDir) {
    try { return JSON.parse(readFileSync(path.join(cacheDir, cacheKey + '.json'), 'utf8')); } catch (e) { /* a miss is the normal case */ }
  }
  const A = acorn();
  const comments = [];
  const base = { ecmaVersion: 'latest', allowHashBang: true, allowReturnOutsideFunction: true, allowAwaitOutsideFunction: true, onComment: comments };
  let ast = null, why = 'unknown parse error';
  for (const sourceType of ['script', 'module']) {
    comments.length = 0;
    try { ast = A.parse(code, Object.assign({ sourceType }, base)); break; }
    catch (err) { ast = null; why = err.message; }
  }
  if (!ast) throw new Error('strip: ' + filename + ' does not parse (' + why + '). Nothing was written.');

  // keepLines is for a block inside a page: the page's line numbers must not move, so a comment loses its text and
  // keeps its newlines. A standalone script can lose the newlines too, and its source map carries the line shift.
  const cuts = [];
  for (const c of comments) {
    if (!keepLines) { cuts.push([c.start, c.end]); continue; }
    let start = c.start;
    for (let i = c.start; i < c.end; i++) {
      if (code[i] === '\n') { if (i > start) cuts.push([start, i]); start = i + 1; }
    }
    if (c.end > start) cuts.push([start, c.end]);
  }
  const keep = mergeRanges(protectedRanges(ast));
  let k = 0, lineStart = 0;
  while (lineStart < code.length) {
    const nl = code.indexOf('\n', lineStart);
    const end = nl < 0 ? code.length : nl;
    let i = lineStart;
    while (i < end && (code[i] === ' ' || code[i] === '\t')) i++;
    while (k < keep.length && keep[k][1] <= lineStart) k++;
    const guarded = k < keep.length && keep[k][0] <= lineStart && lineStart < keep[k][1];
    if (!guarded && i > lineStart) cuts.push([lineStart, i]);
    lineStart = end + 1;
  }
  cuts.sort((a, b) => a[0] - b[0]);

  // Assemble the output from the kept parts, remembering where each part came from so lines can be mapped back.
  const parts = [], origins = [];
  let at = 0;
  for (const [a, b] of cuts) {
    if (b <= at) continue;
    const from = Math.max(a, at);
    if (from > at) { parts.push(code.slice(at, from)); origins.push(at); }
    at = b;
  }
  parts.push(code.slice(at)); origins.push(at);
  const out = parts.join('');

  // Newline positions of the original, so an original offset becomes an original line by binary search.
  const newlines = [];
  for (let i = 0; i < code.length; i++) if (code[i] === '\n') newlines.push(i);
  const lineOf = offset => { let lo = 0, hi = newlines.length; while (lo < hi) { const mid = (lo + hi) >> 1; if (newlines[mid] < offset) lo = mid + 1; else hi = mid; } return lo; };
  // Walk the output line by line, carrying the original line for each.
  const lines = [];   // original line number per generated line
  let outOffset = 0;
  for (let p = 0; p < parts.length; p++) {
    const part = parts[p], origin = origins[p];
    if (!part) continue;
    let idx = 0;
    while (true) {
      const nl = part.indexOf('\n', idx);
      if (outOffset === 0 || (lines.length && part.slice(0, idx).lastIndexOf('\n') === idx - 1)) { /* first line of the part is a new output line only when the previous part ended with a newline */ }
      if (lines.length === 0 || out.slice(0, outOffset + idx).endsWith('\n')) lines.push(lineOf(origin + idx));
      if (nl < 0) break;
      idx = nl + 1;
      if (idx >= part.length) break;
    }
    outOffset += part.length;
  }
  const lineCount = out.split('\n').length;
  while (lines.length < lineCount) lines.push(lines.length ? lines[lines.length - 1] : 0);
  const result = { code: out, comments: comments.length, removed: code.length - out.length, lines: lineCount, lineMap: lines.slice(0, lineCount) };
  if (cacheDir) {
    try {
      mkdirSync(cacheDir, { recursive: true });
      writeFileSync(path.join(cacheDir, cacheKey + '.json'), JSON.stringify(result));
      pruneStripCache(cacheDir);
    } catch (e) { /* a cache that cannot write is a slow build, not a broken one */ }
  }
  return result;
}

// CSS has one comment form and two quote forms, and no escapes that matter for finding the end of a comment. The
// scanner still tracks quotes, because `content: "/*"` is a string a person can read on screen.
export function stripCss(css, filename = 'style') {
  let out = '', i = 0;
  while (i < css.length) {
    const ch = css[i];
    if (ch === '"' || ch === "'") {
      const quote = ch;
      out += ch; i++;
      while (i < css.length) {
        const c = css[i];
        out += c;
        if (c === '\\') { i++; if (i < css.length) { out += css[i]; i++; } continue; }
        i++;
        if (c === quote) break;
      }
      continue;
    }
    if (ch === '/' && css[i + 1] === '*') {
      const end = css.indexOf('*/', i + 2);
      if (end < 0) throw new Error('strip: ' + filename + ' has an unterminated CSS comment. Nothing was written.');
      for (let k = i; k < end + 2; k++) if (css[k] === '\n') out += '\n';
      i = end + 2;
      continue;
    }
    out += ch; i++;
  }
  return { code: out, removed: css.length - out.length };
}

// An HTML page: its inline scripts go through the parser, its style blocks through the CSS scanner, and its own
// <!-- --> comments lose their text but keep their newlines. Inline script and style blocks keep their line count, so
// every line of the stripped page is the same line of the original.
export function stripHtml(html, filename = 'page') {
  let out = html;
  let scripts = 0, styles = 0, htmlComments = 0;
  out = out.replace(/(<script\b(?![^>]*\bsrc=)[^>]*>)([\s\S]*?)(<\/script>)/g, (whole, open, body, close) => {
    if (!body.trim()) return whole;
    scripts++;
    return open + stripJs(body, filename + ' inline script #' + scripts, { keepLines: true }).code + close;
  });
  out = out.replace(/(<style\b[^>]*>)([\s\S]*?)(<\/style>)/g, (whole, open, body, close) => {
    styles++;
    return open + stripCss(body, filename + ' style block #' + styles).code + close;
  });
  out = out.replace(/<!--(?!\[if)([\s\S]*?)-->/g, (whole, body) => {
    htmlComments++;
    return body.replace(/[^\n]/g, '');
  });
  return { code: out, scripts, styles, htmlComments, removed: html.length - out.length };
}

// Source map v3 with one segment per generated line, each pointing at the original line it came from. The strip
// never renames or reorders anything, so a line map is the whole mapping: a stack trace resolves to the line a person
// would open in the repository.
const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
function vlq(value) {
  let v = value < 0 ? ((-value) << 1) | 1 : value << 1;
  let out = '';
  do {
    let digit = v & 31;
    v >>>= 5;
    if (v > 0) digit |= 32;
    out += B64[digit];
  } while (v > 0);
  return out;
}
export function sourceMap(filename, originalName, lineMap) {
  let prevOrig = 0;
  const segments = lineMap.map((origLine, i) => {
    const seg = vlq(0) + vlq(0) + vlq(origLine - prevOrig) + vlq(0);
    prevOrig = origLine;
    return seg;
  });
  return JSON.stringify({ version: 3, file: filename, sources: [originalName], names: [], mappings: segments.join(';') }) + '\n';
}
export const lineMap = (filename, originalName, lines) => sourceMap(filename, originalName, Array.from({ length: lines }, (_, i) => i));

if (import.meta.url === 'file://' + process.argv[1]) {
  const fs = require('node:fs'), path = require('node:path');
  const [input, output] = process.argv.slice(2);
  if (!input || !output) {
    console.error('usage: node scripts/strip-script.mjs <input> <output>');
    process.exit(2);
  }
  const text = fs.readFileSync(input, 'utf8');
  const name = path.basename(input);
  const result = name.endsWith('.html') ? stripHtml(text, name) : name.endsWith('.css') ? stripCss(text, name) : stripJs(text, name);
  fs.writeFileSync(output, result.code);
  const map = result.lineMap ? sourceMap(name, name, result.lineMap) : lineMap(name, name, result.code.split('\n').length);
  fs.writeFileSync(output + '.map', map);
  console.log(JSON.stringify({ input, output, bytesIn: text.length, bytesOut: result.code.length, removed: result.removed }));
}
