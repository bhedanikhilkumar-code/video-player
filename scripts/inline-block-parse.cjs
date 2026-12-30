// Parses every inline <script> block of a page, once, in this process.
//
// Round 14858 (lane queue): the static suite proved each block with its own `node --check` child - a temp directory,
// a written file and a process spawn per block, 118 of them, about 2.5 s of an 8 s suite on an idle box and far more on a
// contended one, for work this process can do in about 40 ms. The proof is the same one V8 makes when the browser loads
// the page: a classic block is compiled by the engine through vm.Script, and a module block - which vm.Script cannot
// take - keeps the `node --check` child it always had.
const vm = require('node:vm');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

// Every <script> block in the page, in order, with the attributes that decide how it is parsed.
function blocks(html) {
  const out = [];
  const re = /<script\b([^>]*)>([\s\S]*?)<\/script>/gi;
  let m;
  while ((m = re.exec(html))) out.push({ attrs: m[1], source: m[2], module: /type\s*=\s*["']module["']/i.test(m[1]) });
  return out;
}

// Parses one block. Returns null when it parses, or the error's message when it does not.
function parseOne(block) {
  try {
    if (block.module) {
      const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-ci-syntax-'));
      try {
        const file = path.join(dir, 'script.mjs');
        fs.writeFileSync(file, block.source);
        execFileSync(process.execPath, ['--check', file], { stdio: 'pipe' });
      } finally { fs.rmSync(dir, { recursive: true, force: true }); }
      return null;
    }
    new vm.Script(block.source, { filename: 'inline-block' });
    return null;
  } catch (e) {
    return String((e && e.message) || e);
  }
}

// Every block, parsed once: [{n, module, error}] with n counting from 1 as the page reads.
function parseAll(html) {
  return blocks(html).map((b, i) => ({ n: i + 1, module: b.module, error: parseOne(b) }));
}

module.exports = { blocks, parseOne, parseAll };
