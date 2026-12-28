// GUARD-BUDGET: 20 s - reads two files, no browser.
// Round 15305 (downloader lane, docs): a frame that goes does not take the transfer with it.
//
// 15176 saves a download through a hidden frame and removes that frame ten minutes later. I suspected the removal could cut
// a transfer still in flight on a slow link, so it was measured instead of guessed (2026-12-28): a node http server trickled
// 1 KB every 400 ms with Content-Disposition: attachment, and Playwright opened the address in two iframes - one left alone,
// one removed two seconds into the transfer. Both downloads completed at the full 20480 bytes and neither reported a failure.
// Chromium keeps an in-flight download when its frame goes, so the timer is safe and no round was made of it.
//
// This guard holds the note that says so, and the index row that has to keep counting its sections.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const NOTE = path.join(ROOT, 'docs/lane-notes/downloader.md');
const INDEX = path.join(ROOT, 'docs/lane-notes.md');
const SENTENCE = 'frame hatana chalti download ko nahi kaatta - Chromium transfer apne paas rakhta hai';

const note = fs.readFileSync(NOTE, 'utf8');
const index = fs.readFileSync(INDEX, 'utf8');

const flat = note.replace(/\s+/g, ' ');
assert.ok(flat.indexOf(SENTENCE) >= 0, 'the lane note carries the measurement in one line: ' + JSON.stringify(SENTENCE));
const sections = (note.match(/^## /gm) || []).length;
const row = index.match(/\| \[downloader\.md\]\(lane-notes\/downloader\.md\) \| (\d+) \|/);
assert.ok(row, 'the index has a row for the downloader lane');
assert.equal(Number(row[1]), sections, 'the index row counts the note\'s sections: row says ' + row[1] + ', the note has ' + sections);
console.log('PASS the lane note says what the frame measurement found, and the index row counts its sections (' + sections + ')');
