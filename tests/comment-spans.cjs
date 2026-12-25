/* Round 13960 (w3-storage): the comment spans of a page, found by a scan that steps over strings, template literals and
   regexes. Round 13820's guard asked whether a cap declaration sat before the end of the bundle's leading comment and read
   "before the end" as "inside", so it called MOMENT_CAP - declared in the page's preamble, before that comment opens, and
   live when the page runs - a commented-out declaration. The question it meant to ask is whether an offset is inside a
   comment at all, and that needs the page's own structure rather than a marker count: a "/*" inside a string or a regex is
   text, and a "/" that starts a regex is not a comment. This scan answers that, and the guard's mutation case proves it is
   not fooled by a marker carried in a string. */
'use strict';

// The tokens after which a "/" opens a regular expression rather than dividing.
const REGEX_AFTER_WORD = new Set(['return', 'typeof', 'case', 'in', 'of', 'new', 'delete', 'void', 'instanceof', 'do', 'else', 'yield', 'await', 'throw']);

function spans(text) {
  const out = [];
  const n = text.length;
  let i = 0;
  let lastSignificant = '';
  let lastWord = '';
  function startsRegex() {
    if (!lastSignificant) return true;
    if ('(,=:[!&|?{};+-*%~^<>'.indexOf(lastSignificant) >= 0) return true;
    return REGEX_AFTER_WORD.has(lastWord);
  }
  while (i < n) {
    const c = text[i];
    const d = text[i + 1];
    if (c === '/' && d === '/') {
      const start = i;
      while (i < n && text[i] !== '\n') i++;
      out.push([start, i, 'line']);
      continue;
    }
    if (c === '/' && d === '*') {
      const start = i;
      i += 2;
      while (i < n && !(text[i] === '*' && text[i + 1] === '/')) i++;
      i = Math.min(n, i + 2);
      out.push([start, i, 'block']);
      continue;
    }
    if (c === '"' || c === "'") {
      const q = c;
      i++;
      while (i < n && text[i] !== q) { if (text[i] === '\\') i++; i++; }
      i++;
      lastSignificant = q; lastWord = '';
      continue;
    }
    if (c === '`') {
      i++;
      let depth = 0;
      while (i < n) {
        if (text[i] === '\\') { i += 2; continue; }
        if (text[i] === '`' && depth === 0) { i++; break; }
        if (text[i] === '$' && text[i + 1] === '{') { depth++; i += 2; continue; }
        if (text[i] === '}' && depth > 0) { depth--; i++; continue; }
        i++;
      }
      lastSignificant = '`'; lastWord = '';
      continue;
    }
    if (c === '/' && startsRegex()) {
      i++;
      let inClass = false;
      while (i < n) {
        const ch = text[i];
        if (ch === '\\') { i += 2; continue; }
        if (ch === '[') inClass = true;
        else if (ch === ']') inClass = false;
        else if (ch === '/' && !inClass) { i++; break; }
        else if (ch === '\n') break;
        i++;
      }
      while (i < n && /[a-z]/.test(text[i])) i++;
      lastSignificant = '/'; lastWord = '';
      continue;
    }
    if (/[A-Za-z_$]/.test(c)) {
      const start = i;
      while (i < n && /[A-Za-z0-9_$]/.test(text[i])) i++;
      lastWord = text.slice(start, i);
      lastSignificant = lastWord.slice(-1);
      continue;
    }
    if (!/\s/.test(c)) { lastSignificant = c; lastWord = ''; }
    i++;
  }
  return out;
}

function insideAny(list, index) {
  for (let k = 0; k < list.length; k++) {
    if (index > list[k][0] && index < list[k][1]) return list[k];
  }
  return null;
}

module.exports = { spans, insideAny };
