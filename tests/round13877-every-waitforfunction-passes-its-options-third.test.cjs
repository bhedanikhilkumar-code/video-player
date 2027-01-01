// Round 13877 (w9-notes): every waitForFunction in the tests passes its options third, where they apply.
//
// page.waitForFunction(fn, arg, options). The second argument is the value the function receives, not its options, so a
// guard written as waitForFunction(() => ..., null, { timeout: 9000 }) waits the 30 s default and hands the function an object
// it never reads. Measured on 2026-12-24: 994 calls in 926 test files did exactly that, so none of those numbers ever
// applied. A guard whose timeout is a lie still passes when its condition is true, which is why nothing reported it: the
// cost is only paid on the reds, where a guard that meant to give up in five seconds hung for thirty.
//
// This is the inventory: it reads every test file and fails, by file and line, on any waitForFunction whose second
// argument is an object carrying a timeout. The fix is one mechanical edit - a null in the arg slot - so a red here is
// always the same mistake and never a matter of taste.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const CALL = 'waitForFunction(';

function scan(s, i) {
  let depth = 0, q = null, cur = '', args = [];
  while (i < s.length) {
    const c = s[i];
    if (q) {
      cur += c;
      if (c === '\\') { cur += s[i + 1]; i += 2; continue; }
      if (c === q) q = null;
      i += 1; continue;
    }
    if (c === '"' || c === "'" || c === '`') { q = c; cur += c; i += 1; continue; }
    if (c === '(' || c === '[' || c === '{') { depth += 1; cur += c; i += 1; continue; }
    if (c === ')' || c === ']' || c === '}') {
      if (depth === 0) { args.push(cur); return args; }
      depth -= 1; cur += c; i += 1; continue;
    }
    if (c === ',' && depth === 0) { args.push(cur); cur = ''; i += 1; continue; }
    cur += c; i += 1;
  }
  args.push(cur);
  return args;
}

const dir = __dirname;
const findings = [];
let calls = 0;
for (const name of fs.readdirSync(dir).sort()) {
  if (!name.endsWith('.cjs')) continue;
  if (name === path.basename(__filename)) continue;
  const file = path.join(dir, name);
  const s = fs.readFileSync(file, 'utf8');
  let idx = 0;
  while (true) {
    const j = s.indexOf(CALL, idx);
    if (j < 0) break;
    idx = j + 1;
    calls += 1;
    const args = scan(s, j + CALL.length);
    if (args.length === 2 && args[1].trim().startsWith('{') && args[1].includes('timeout')) {
      const line = s.slice(0, j).split('\n').length;
      findings.push(name + ':' + line);
    }
  }
}

assert.ok(calls > 500, 'premise: the tests do call waitForFunction (found ' + calls + ')');
assert.deepEqual(findings, [], 'every waitForFunction passes its options third; these pass them as the arg: ' + findings.slice(0, 12).join(', ') + (findings.length > 12 ? ' (+' + (findings.length - 12) + ' more)' : ''));
console.log('PASS all ' + calls + ' waitForFunction calls in the tests pass their options third');
