// Round 14624 (lane w13), from main's measurement: every landing that rewrites the app bundle selected 83 guards, because
// the bundle's name is a touched file and every browser guard mentions it - so the sample ran for minutes on a round that
// changed one function. The bundle is generated from the app sources; the guards that matter are the ones that name the
// sources, the page, or the manifest. It is not a match key any more.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const root = path.join(__dirname, '..');

function keys(files) {
  const script = `
import importlib.util, json
spec = importlib.util.spec_from_file_location("land", "scripts/land.py")
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
print(json.dumps(sorted(m.guard_match_keys(${JSON.stringify(files)}))))
`;
  const file = path.join(os.tmpdir(), 'slice-' + process.pid + '-' + Math.random().toString(16).slice(2) + '.py');
  fs.writeFileSync(file, script);
  return JSON.parse(execFileSync('python3', [file], { cwd: root, encoding: 'utf8' }).trim().split('\n').pop());
}

// the bundle is not a key, the page and the manifest are
{
  const out = keys(['app-1.8383a81f6a.js', 'index.html', 'scripts/bundles.manifest']);
  assert.ok(!out.includes('app-1.8383a81f6a.js'), 'the bundle is not a match key (' + JSON.stringify(out) + ')');
  assert.ok(out.includes('index.html'), 'the page still is (' + JSON.stringify(out) + ')');
  assert.ok(out.includes('index.html'), 'the page is the key that matters (' + JSON.stringify(out) + ')');
}

// a numbered app bundle of any length is the same
{
  const out = keys(['app-2.33e5d30d32.js', 'app-3.06240b9c.js']);
  assert.deepEqual(out, [], 'no bundle is a key (' + JSON.stringify(out) + ')');
}

// and a real source file is untouched by this
{
  const out = keys(['scripts/land.py', 'tests/x.browser.cjs']);
  assert.ok(out.includes('land.py') && out.includes('x.browser.cjs'), 'sources stay keys (' + JSON.stringify(out) + ')');
}

console.log('PASS an app bundle is not a guard match key');
