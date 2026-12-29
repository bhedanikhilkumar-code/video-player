// Round 9485 (w2): one size shape on the storage card.
//
// The card's total line ("App data on this device: ...") and its size column rounded differently: the total to whole
// KB with a floor of 1, the entries to one decimal under 10 KB. So the same card could read "1.5 KB" beside a total of
// "2 KB", and a total of nothing would have read "1 KB". One shape now, defined once and asked for by name.
//
// The check pulls both formatters out of index.html, runs the same byte counts through each, and requires the same
// string. It also pins what a size may not do: a zero shows as zero, not as the smallest unit.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const file = process.argv[2] || null;
const src = file ? fs.readFileSync(file, 'utf8') : require('./page-source.cjs')();

function source(name) {
  const m = new RegExp('function\\s+' + name + '\\s*\\([^)]*\\)\\s*\\{').exec(src);
  assert.ok(m, name + ' is still in the page');
  let i = src.indexOf('{', m.index), depth = 0;
  for (; i < src.length; i++) { if (src[i] === '{') depth++; else if (src[i] === '}') { depth--; if (!depth) break; } }
  return src.slice(m.index, i + 1);
}

const VALUES = [0, 512, 1023, 1024, 1536, 10240, 102400, 1048576, 5242880];

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  const out = await p.evaluate(({ a, b, vals }) => {
    const f1 = new Function('return (' + a + ')')();
    const f2 = new Function('return (' + b + ')')();
    return { one: vals.map((v) => f1(v)), two: vals.map((v) => f2(v)), shared: typeof window.__vpSize9485 === 'function' };
  }, { a: source('fmt8127'), b: source('fmtB298'), vals: VALUES });

  assert.deepEqual(out.one, out.two, 'the total line and the size column print a size the same way');
  assert.ok(out.shared, 'one size shape is defined once and asked for by name');
  assert.equal(out.one[0], '0.0 KB', 'nothing shows as nothing, not as the smallest unit (' + out.one[0] + ')');
  assert.equal(out.one[4], '1.5 KB', 'a value under 10 KB keeps one decimal (' + out.one[4] + ')');
  assert.equal(out.one[5], '10 KB', 'a value of 10 KB and up is whole (' + out.one[5] + ')');
  assert.equal(out.one[7], '1.0 MB', 'a megabyte keeps its decimal (' + out.one[7] + ')');

  assert.deepEqual(errors, []);
  console.log('PASS the storage card prints a size one way, from zero to megabytes');
}).catch((e) => { console.error(e); process.exitCode = 1; });
