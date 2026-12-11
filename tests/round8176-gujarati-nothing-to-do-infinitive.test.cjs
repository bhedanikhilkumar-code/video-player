/* Round 8176 (w2): two Gujarati lines said "કરવાં કંઈ નથી" - "there is nothing to do" - with the wrong
   infinitive. Before "કંઈ નથી" the infinitive is "કરવા"; "કરવાં" is the form that belongs with a plural
   subject. The lines were the empty-queue save ("કતાર ખાલી છે, એટલે સેવ કરવાં કંઈ નથી.") and the import with
   nothing in it ("ઇમ્પોર્ટ કરવાં કંઈ નવું નથી"), both of which tell a Gujarati reader there is nothing to do.
   This is a source check over the app's own text, and its scope is stated because a source check is easy to
   over-trust: it proves no Gujarati string in index.html writes "કરવાં", which is the wrong form before "કંઈ".
   It says nothing about rendering, and it is not a grammar checker - if a future line ever needs "કરવાં" with
   a plural subject, this check will fail and that line's reason belongs in this header.
   Not covered: the other Gujarati grammar the reading has not reached. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const file = process.env.VP_T_SCAN_FILE || path.join(__dirname, '..', 'index.html');
const src = fs.readFileSync(file, 'utf8');
const lineOf = (i) => src.slice(0, i).split('\n').length;

const hits = [];
for (let m, re = /કરવાં/g; (m = re.exec(src));) hits.push('index.html:' + lineOf(m.index));
assert.deepEqual(hits, [], 'Gujarati text writes "કરવાં" where "કરવા" belongs (before "કંઈ"): ' + hits.join(', '));

console.log('Round 8176: no Gujarati string in the app writes "કરવાં"');
