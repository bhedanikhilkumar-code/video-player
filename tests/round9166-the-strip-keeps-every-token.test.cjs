// Run with: node tests/round9166-the-strip-keeps-every-token.test.cjs
//
// The strip in scripts/strip-script.mjs deletes comments and indentation from what the browser downloads. A minifier
// that mangles this app would be catastrophic and silent, so the cases below are the ones a regular expression gets
// wrong: a comment marker inside a string, inside a regex, inside a template literal, an indentation that is content
// inside a template, a division that looks like a regex, and a comment at the end of a file with no newline.
//
// Each case is proved two ways: the stripped source parses, and it produces the same value as the original when both
// run in a fresh VM. A file that cannot be parsed must throw rather than ship.
const assert = require('node:assert/strict');
const vm = require('node:vm');
const path = require('node:path');
const fs = require('node:fs');

// Round 12792 (w16): the strip imports acorn from node_modules, and a lane without devDependencies has none - the guard
// then dies on the import and reads as a defect on main, which is what happened to round11146 this morning. A guard that
// cannot run says so with the reason.
try { require.resolve('acorn', { paths: [path.join(__dirname, '..')] }); }
catch (e) {
  console.log('SKIP this lane has no acorn in node_modules, so the strip cannot be run here');
  process.exit(0);
}

const MODULE = path.join(__dirname, '..', 'scripts', 'strip-script.mjs');
const rows = [];

function runInVm(code) {
  const sandbox = { out: null, console };
  vm.runInNewContext(code + '\nout = (typeof result !== "undefined") ? result : null;', sandbox, { timeout: 5000 });
  return sandbox.out;
}

const CASES = [
  {
    name: 'a comment marker inside a string',
    code: 'var a = "http://example.com/*not a comment*/"; var b = "// neither is this"; result = a + "|" + b;\n'
  },
  {
    name: 'a comment marker inside a regular expression',
    code: 'var re = /\\/\\*[^*]*\\*\\//; var re2 = /https?:\\/\\//; result = re.test("/*x*/") + "|" + re2.test("https://x");\n'
  },
  {
    name: 'indentation inside a template literal is content',
    code: 'var t = `\n    keep me\n\tand me\n`; result = JSON.stringify(t);\n'
  },
  {
    name: 'a template literal that contains comment markers',
    code: 'var t = `// not a comment\n/* not a comment */`; result = t.length;\n'
  },
  {
    name: 'division is not a regex, and a regex after it is still a regex',
    code: 'var a = 8 / 2 / 2; var b = /x/.test("x") ? 1 : 0; result = a + "|" + b;\n'
  },
  {
    name: 'a block comment holding a quote, and a string holding a comment terminator',
    code: '/* a " quote inside a comment */ var a = 1; var s = "*/"; result = a + s;\n'
  },
  {
    name: 'a comment at the end of a file with no trailing newline',
    code: 'var a = 2; result = a; // the end'
  },
  {
    name: 'Hindi and Gujarati strings survive unchanged',
    code: 'var s = "असर मापने के लिए"; var g = "અસર માપવા"; result = s.length + "|" + g.length + "|" + s;\n'
  },
  {
    name: 'a hashbang line is not eaten',
    code: '#!/usr/bin/env node\nvar a = 3; result = a;\n'
  },
  {
    name: 'an indented line inside a multi-line string continuation',
    code: 'var s = "one \\\n    two"; result = s;\n'
  }
];

(async () => {
  const strip = await import(MODULE);

  for (const c of CASES) {
    const original = runInVm(c.code);
    const stripped = strip.stripJs(c.code, c.name);
    assert.doesNotThrow(() => new vm.Script(stripped.code, { filename: c.name }), 'stripped code parses: ' + c.name);
    assert.equal(runInVm(stripped.code), original, 'same result as the original: ' + c.name);
    assert.ok(!/^\s*\/\//m.test(stripped.code.split('\n').filter(l => !/^\s*$/.test(l)).join('\n').replace(/"(?:[^"\\]|\\.)*"/g, '""').replace(/'[^']*'/g, "''") || ''),
      'no line comment survived outside a string: ' + c.name);
    rows.push(c.name);
  }

  // A file that does not parse must stop the build, not ship a broken file.
  assert.throws(() => strip.stripJs('var a = ;\n', 'broken.js'), /does not parse/, 'an unparseable file throws');
  rows.push('an unparseable file throws instead of shipping');

  // The line map points each stripped line at the line of the original it came from.
  const mapped = strip.stripJs('var a = 1;\n/* two\n   lines */\nvar b = 2;\n', 'mapped.js');
  const strippedLines = mapped.code.split('\n');
  assert.equal(strippedLines[2], 'var b = 2;', 'the statement after the comment is line 2 of the stripped file');
  assert.equal(mapped.lineMap[2], 3, 'and it maps back to line 3 of the original, where it really is');
  const map = JSON.parse(strip.sourceMap('mapped.js', 'mapped.js', mapped.lineMap));
  assert.equal(map.version, 3, 'the map is source map v3');
  assert.deepEqual(map.sources, ['mapped.js'], 'the map names the original file');
  assert.equal(map.mappings.split(';').length, mapped.lineMap.length, 'one segment per stripped line');
  rows.push('the source map maps stripped lines back to original lines');

  // CSS: a comment inside a string is content, a real comment is removed, an unterminated one throws.
  const css = strip.stripCss('.a { content: "/* keep */"; }\n/* gone */\n.b { color: red; }\n', 'style.css');
  assert.ok(css.code.includes('"/* keep */"'), 'a CSS string keeps its comment markers');
  assert.ok(!css.code.includes('gone'), 'a real CSS comment is removed');
  assert.throws(() => strip.stripCss('.a { } /* unterminated', 'style.css'), /unterminated/, 'an unterminated CSS comment throws');
  rows.push('CSS comments are removed, CSS strings are not, an unterminated comment throws');

  // The real files: every one parses after stripping, and the shipped page keeps its line count so a stack trace in
  // index.html still lands on the same line.
  const root = path.join(__dirname, '..');
  // Round 8745 (w6): the page is read as a browser assembles it - index.html with the script the page loads inlined
  // where it loads it - so this check still measures the shipped page once the script moves out of index.html.
  const html = require('./page-source.cjs')();
  const strippedHtml = strip.stripHtml(html, 'index.html');
  assert.equal(strippedHtml.code.split('\n').length, html.split('\n').length, 'index.html keeps its line count');
  assert.ok(strippedHtml.code.length < html.length, 'index.html loses bytes');
  new vm.Script(strippedHtml.code.match(/<script\b(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/)[1], { filename: 'inline' });
  for (const file of fs.readdirSync(root).filter(f => /^app-.*\.js$/.test(f))) {
    const src = fs.readFileSync(path.join(root, file), 'utf8');
    const out = strip.stripJs(src, file);
    assert.doesNotThrow(() => new vm.Script(out.code, { filename: file }), 'stripped ' + file + ' parses');
    assert.ok(out.code.length < src.length, file + ' loses bytes');
  }
  rows.push('index.html and every app file strip, parse, and index.html keeps its line count');

  console.log('PASS the strip keeps every token: ' + rows.length + ' checks\n  ' + rows.join('\n  '));
})().catch(e => { console.error(e); process.exitCode = 1; });
