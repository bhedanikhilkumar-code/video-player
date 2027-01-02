// Round 8593 (worker 4, from w9). A recording needs a microphone, and the harness launched Chrome without one, so the whole voice-note
// path was unmeasurable: a guard that asked for a microphone got a prompt nobody answers and timed out as a slow test. Chrome's fake
// device gives the run a microphone and answers the prompt itself.
//
// It is opt in, and that is the measurement talking: with the flags on for every run, round9573 went from passing to failing on the
// same tree - its "the chip answers honestly" assertion got an empty string - because the page behaves differently once a device
// exists. So a guard asks with VP_TEST_MEDIA=fake and every other run gets exactly the browser it had before.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const root = path.join(__dirname, '..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'media8593-'));
const probe = path.join(tmp, 'probe.cjs');
const harness = JSON.stringify(path.join(root, 'tests', 'round538-harness.cjs'));
fs.writeFileSync(probe, 'require(' + harness + ')(async ({ p }) => {\n'
  + '  const out = await p.evaluate(async () => {\n'
  + '    const race = (pr) => Promise.race([\n'
  + '      pr.then((v) => ({ state: "resolved", v })).catch((e) => ({ state: "rejected", e: String(e.name) })),\n'
  + '      new Promise((r) => setTimeout(() => r({ state: "hung" }), 4000))]);\n'
  + '    return await race(navigator.mediaDevices.getUserMedia({ audio: true }).then((s) => ({\n'
  + '      tracks: s.getAudioTracks().length, label: ((s.getAudioTracks()[0] || {}).label || "") })));\n'
  + '  });\n'
  + '  console.log("MEDIA " + JSON.stringify(out));\n'
  + '});\n');
const run = (env) => {
  const r = spawnSync('node', [probe], { cwd: root, encoding: 'utf8', timeout: 90000,
    env: Object.assign({}, process.env, { VP_TEST_ROOT: root }, env) });
  const line = ((r.stdout || '') + (r.stderr || '')).split('\n').find((l) => l.startsWith('MEDIA '));
  return line ? JSON.parse(line.slice(6)) : { state: 'no line' };
};
const withFake = run({ VP_TEST_MEDIA: 'fake' });
assert.equal(withFake.state, 'resolved', 'asking for the fake device gets one: ' + JSON.stringify(withFake));
assert.equal(withFake.v.tracks, 1, 'with an audio track: ' + JSON.stringify(withFake));
assert.match(withFake.v.label, /Fake/, 'and it says it is the fake one: ' + JSON.stringify(withFake));
const withoutIt = run({});
assert.notEqual(withoutIt.state, 'resolved', 'and without asking there is no device: ' + JSON.stringify(withoutIt));
const page = fs.readFileSync(path.join(root, 'docs', 'guard-discipline.md'), 'utf8');
assert.match(page, /A test that needs a microphone or a camera asks for the fake device/, 'the page says how to ask');
assert.match(page, /VP_TEST_MEDIA=fake/, 'with the variable named');
assert.match(page, /round9573 went from passing to failing on the same tree/, 'and why it is opt in, with the case that proved it');
fs.rmSync(tmp, { recursive: true, force: true });
console.log('round8593: a guard that needs a microphone asks for the fake device, and the default browser is unchanged');
