// GUARD-BUDGET: 120 s
// Round 16193 (w4): a translated row says the sentence in its own language. The words that have an ordinary Hindi or
// Gujarati form - queue, share, audio, video, playlist and the rest of this list - must not survive in a row, and the
// placeholders must still line up, or the sentence a reader gets is neither language.
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
console.log('tree ' + root);
const page = require('./page-source.cjs')(root);
const unq = (s) => { try { return JSON.parse('"' + s + '"'); } catch (e) { return s; } };
const rows = new Map();
for (const m of page.matchAll(/TR_MSG\[\s*"((?:[^"\\]|\\.){2,300})"\s*\]\s*=\s*\[\s*"((?:[^"\\]|\\.)*)"\s*,\s*"((?:[^"\\]|\\.)*)"\s*\]/g)) rows.set(unq(m[1]), [unq(m[2]), unq(m[3])]);
for (const m of page.matchAll(/\n\s*"((?:[^"\\]|\\.){2,300})"\s*:\s*\[\s*"((?:[^"\\]|\\.)*)"\s*,\s*"((?:[^"\\]|\\.)*)"\s*\]/g)) if (!rows.has(unq(m[1]))) rows.set(unq(m[1]), [unq(m[2]), unq(m[3])]);
// words with an ordinary Hindi or Gujarati form; brands, formats, key names and file names are not on this list
const ENGLISH = ['queue', 'share', 'audio', 'video', 'playlist', 'channel', 'bookmark', 'bookmarks', 'folder', 'download', 'upload', 'search', 'filter', 'history', 'subtitle', 'subtitles', 'caption', 'captions', 'volume', 'speed', 'timer', 'alarm', 'save', 'saved', 'list', 'lists', 'note', 'notes', 'moment', 'moments', 'photo', 'loop', 'lyrics', 'reminder', 'backup', 'restore', 'settings'];
const FIXED = ["This code carries the first {n} videos; {m} are left out. Share copies a link with all of them.", "Not even {n} videos fit in one QR code. Share copies a link instead.", "This link's queue replaced yours - {n} videos. Alt+Z brings the old one back.", "Queue restored from the link.", "This link carries sound only, with no video to save. Ask for Audio to keep it as it is, or MP3 to convert it."];
// rows where the English words are data, not prose: this one names the TSV columns a reader will see in the file
const DATA = ['Import or export a TSV file: Question, Answer, Video, Time. Quoted multiline fields are supported. Imports only add cards, never replace them.'];
function problems(map, keys) {
  const out = [];
  for (const k of keys) {
    if (DATA.indexOf(k) !== -1) continue;
    const row = map.get(k);
    if (!row) { out.push('no row: ' + k.slice(0, 50)); continue; }
    for (const [i, cell] of row.entries()) {
      const plain = cell
        .replace(/\{[a-z]+\}[a-z]*/g, ' ')
        .replace(/https?:\/\/\S+/g, ' ')
        .replace(/\b[\w.-]+\.(json|html|csv|txt|srt|vtt|lrc|tsv|png|jpg|jpeg|webm|mp4|mkv|mp3|wav|js)\b/gi, ' ')
        .replace(/\b[a-z]+=[^\s)]*/g, ' ')
        .replace(/\b\w+\s+\.(json|html|csv|txt|srt|vtt|lrc|tsv|png|jpg|jpeg)\b/gi, ' ')
        .replace(/\([^)]*\)/g, ' ')
        .replace(/\[[^\]]*\]/g, ' ');
      for (const w of ENGLISH) {
        const re = new RegExp('(^|[^A-Za-z:./])' + w + '($|[^A-Za-z:/])', 'i');
        if (re.test(plain)) out.push((i ? 'gujarati' : 'hindi') + ' still says "' + w + '": ' + k.slice(0, 50));
      }
    }
    const holes = (s) => (s.match(/\{[a-z]+\}/g) || []).sort().join(',');
    if (holes(row[0]) !== holes(k)) out.push('hindi placeholders differ: ' + k.slice(0, 50));
    if (holes(row[1]) !== holes(k)) out.push('gujarati placeholders differ: ' + k.slice(0, 50));
  }
  return out;
}
// the accept case: a row written in its own language passes, one that kept "queue" is caught
{
  const ok = new Map([['The queue is full at {n}.', ['क़तार {n} पर भर गई है।', 'કતાર {n} પર ભરાઈ ગઈ છે.']]]);
  assert.deepEqual(problems(ok, ['The queue is full at {n}.']), [], 'the checker accepts a row in its own language');
  const bad = new Map([['The queue is full at {n}.', ['queue {n} पर भर गई है।', 'કતાર {n} પર ભરાઈ ગઈ છે.']]]);
  assert.ok(problems(bad, ['The queue is full at {n}.']).length > 0, 'the checker catches a word left in English');
}
const found = problems(rows, [...rows.keys()]);
assert.deepEqual(found, [], 'no translated row is left in English: ' + JSON.stringify(found.slice(0, 8)));
const kept = problems(rows, FIXED);
assert.deepEqual(kept, [], 'the rows this round fixed read right: ' + JSON.stringify(kept.slice(0, 8)));
console.log('PASS ' + rows.size + ' row(s) read in their own language, ' + FIXED.length + ' of them fixed by this round, placeholders in step');
