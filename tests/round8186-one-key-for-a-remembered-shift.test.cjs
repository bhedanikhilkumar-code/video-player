/* Round 8186 (w2): a remembered subtitle timing is filed under name + size + last-modified, and that is the
   one key rule in both stores - the <track> store (vp-suboff.v1) and the local-file store (vp-suboff314.v1).
   Until now the track store also accepted a single entry with the same name and size when the exact key
   missed (round 6075), so a copy whose timestamp moved kept its correction - and, the other way, two genuinely
   different files that share a name and a size shared one correction. That second failure is silent: a timing
   shift appears on a subtitle nobody corrected, and nothing on screen says why. The decision is to take the
   visible failure instead (the shift is gone and is set again), so the fallback is removed and both stores
   key alike.
   This check is a source check, and its scope is stated because a source check is easy to over-trust: it proves
   that neither loader has a name-and-size fallback and that both key builders build name + size + last-modified.
   It says nothing about behaviour - round 6075 and round 8153 drive that, one store each - and it cannot see a
   fallback written in a third way. If a third store for this ever appears, it belongs in this check too. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const file = process.env.VP_T_SCAN_FILE || null;
const src = file ? fs.readFileSync(file, 'utf8') : require('./page-source.cjs')();

// 1. Both key builders build the same three parts, in the same order.
const TRACK_KEY = 'return nm + "|" + (vid.dataset.fileSize5575 || "0") + "|" + (vid.dataset.fileModified7544 || "0");';
const LOCAL_KEY = 'return id ? id.name + "|" + (id.size || 0) + "|" + (id.lastModified || 0) : "";';
assert.ok(src.includes(TRACK_KEY), 'the track store keys a file by name, size and last-modified');
assert.ok(src.includes(LOCAL_KEY), 'the local store keys a file by name, size and last-modified');

// 2. Neither loader falls back to a name-and-size entry. The shape of that fallback is a key prefix built from
// the bare name and the size, followed by a lookup over the store's keys.
const fallback = /var\s+\w+\s*=\s*[A-Za-z]*[Bb]are[A-Za-z0-9]*\s*\+\s*"\|"\s*\+\s*\(vid\.dataset\.fileSize5575[\s\S]{0,200}?Object\.keys\(/;
assert.ok(!fallback.test(src), 'no loader falls back to a single entry with the same name and size - that fallback lets two different files share a correction');

// 3. And no save prunes by name and size either: pruning there would delete another file's correction.
const prune = /Object\.keys\(o\)\.forEach\(function \(k\) \{ if \(k !== nm && k\.indexOf\(pre[\s\S]{0,80}?delete o\[k\]/;
assert.ok(!prune.test(src), 'no save deletes entries by name and size, which would remove another file\'s correction');

console.log('Round 8186: one key rule (name + size + last-modified) in both stores, with no name-and-size fallback or pruning');
