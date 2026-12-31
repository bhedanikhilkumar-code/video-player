// Embedded lyrics in LRC form: with [offset:2000] a line stamped 00:01.00 lands before the start of the media.
//
// Round 16907 (w2): this test used to pin the panel dropping that line, to match the cue list and the caption path.
// Round 14751 changed the caption converter the other way - a three-line .lrc loaded as "(2 lines)" because the pushed
// line vanished, so the line is kept at the start - and the panel was left on the old answer. Measured on the base with
// [offset:2000] and lines at 0:01, 0:05, 0:09: the panel's lrc() returned two rows (CUE TWO at 3 s, CUE FOUR at 7 s)
// while the caption converter returned three cues, the first at 00:00:00.000. The same file got two answers and the
// person's first line was missing from the panel. Both paths now keep it at the start.
const fs = require("fs"), assert = require("assert");
const src = require('./page-source.cjs')();
const a = src.indexOf("  function lrc(text) {\n    var out = [], any = false, offMs = 0;"), b = src.indexOf("function paintLyrics", a);
assert.ok(a > 0 && b > a, "lrc function not found");
const lrc = new Function(src.slice(a, b) + "; return lrc;")();
const r = lrc("[offset:2000]\n[00:01.00]early\n[00:05.00]later");
assert.deepStrictEqual(r.rows.map(x => x.x), ["early", "later"], "a line shifted before 0 is kept at the start: " + JSON.stringify(r));
assert.strictEqual(r.rows[0].t, 0, "the pushed line sits at 00:00");
assert.strictEqual(r.rows[1].t, 3, "later line keeps its shifted time");
console.log("ok round3305");
