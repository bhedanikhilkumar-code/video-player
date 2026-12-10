const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const { runInNewContext } = require('node:vm');
const html = fs.readFileSync(process.env.VP_TEST_HTML || path.join(__dirname, '../index.html'), 'utf8');
const start = html.indexOf('    function ccFold5590('), end = html.indexOf('    function ccMatches501()', start);
assert.ok(start >= 0 && end > start, 'pure caption matching helper exists');
const pieces = runInNewContext(html.slice(start, end) + '\nccMarkPieces5590');
function check(text, query, expected) {
  const result = pieces(text, query);
  assert.deepEqual(Array.from(result.filter(p => p.match), p => p.text), expected);
  assert.equal(Array.from(result, p => p.text).join(''), text);
}
check('Start, then end.', 'start', ['Start']);
check('x'.repeat(100) + ' NEedle; then needle!', ' needle ', ['NEedle', 'needle']);
check('Try (A+B).', '(a+b)', ['(A+B)']);
check('Cafe\u0301, ﬁsh and الدنيا.', 'CAFÉ', ['Cafe\u0301']);
check('Cafe\u0301, ﬁsh and الدنيا.', 'fish', ['ﬁsh']);
check('oﬃce', 'f', ['ﬃ']);
check('Nothing matches', 'absent', []);
check('Nothing matches', '  ', []);
console.log('PASS caption match pieces preserve original text, case, punctuation and Unicode');
