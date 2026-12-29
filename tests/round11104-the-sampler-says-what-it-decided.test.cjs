// Round 11104, from main: the guard sampler made a decision - sample nothing, run all 1,677 - and said nothing, so a
// landing that was running the whole tree looked like a landing that was slow. And the decision itself was wrong: a
// word from the guard-file convention ("round") is in every guard's name, so the name-match filled the sample and left
// the sha1 sample empty.
//
// The two that must NOT match are the point: a guard named round1234-anything does not watch round9999-other just
// because both are round tests, while round9-page-source still watches page-source.cjs.
const {execFileSync} = require('child_process');
const root = process.cwd();

const py = [
  "import importlib.util, json",
  "spec = importlib.util.spec_from_file_location('land', 'scripts/land.py')",
  "m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)",
  "cands = [('tests/round%d-x.test.cjs' % i, 'tests/round%d-x.test.cjs' % i, 'src') for i in range(1, 7)]",
  "a1, _, _, _ = m.sample_guards(cands, (), limit=3, seed='alpha')",
  "a2, _, _, _ = m.sample_guards(cands, (), limit=3, seed='alpha')",
  "b1, _, _, _ = m.sample_guards(cands, (), limit=3, seed='beta')",
  "ran_all = m.sample_sentence({'named': 1677, 'matched': 1677, 'sampled': 0, 'left': 0,",
  "                             'ran': ['tests/round%d-x.test.cjs' % i for i in range(1677)]})",
  "some = m.sample_sentence({'named': 1677, 'matched': 2, 'sampled': 22, 'left': 1653,",
  "                          'ran': ['tests/round%d-x.test.cjs' % i for i in range(24)]})",
  "print(json.dumps({",
  "  'reject': m.names_the_file('tests/round1234-anything.test.cjs', 'round9999-other.test.cjs'),",
  "  'accept': m.names_the_file('tests/round9-page-source.test.cjs', 'tests/page-source.cjs'),",
  "  'deterministic': [c[1] for c in a1] == [c[1] for c in a2],",
  "  'rotates': [c[1] for c in a1] != [c[1] for c in b1],",
  "  'ran_all_line': ran_all,",
  "  'sample_line': some,",
  "}))",
].join("\n");
const got = JSON.parse(execFileSync('python3', ['-c', py], {cwd: root, encoding: 'utf8'}));
const fails = [];
if (got.reject !== false) fails.push('a round guard was taken as watching a different round test - the word "round" is in every guard name');
if (got.accept !== true) fails.push('round9-page-source was not taken as watching page-source.cjs - the name match that matters stopped working');
if (got.deterministic !== true) fails.push('the same seed brought a different sample, so a re-run proves a different thing');
if (got.rotates !== true) fails.push('a different change brought the same sample, so a helper used by 1,677 guards only ever tests the same few');
if (typeof got.ran_all_line !== 'string' || got.ran_all_line.indexOf('1677') < 0) {
  fails.push('the sampler ran every guard and printed no line saying so: ' + JSON.stringify(got.ran_all_line));
}
if (typeof got.sample_line !== 'string' || got.sample_line.indexOf('24') < 0) {
  fails.push('the sampler sampled and printed no line naming what ran: ' + JSON.stringify(got.sample_line));
}
if (fails.length) {
  console.error('FAIL round11104');
  for (const f of fails) console.error('  - ' + f);
  process.exit(1);
}
console.log('OK round11104: the sampler names its decision, and a convention word is not a name match');
