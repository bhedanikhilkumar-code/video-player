// Round 9539 (w2): the split and merge refusals name the one thing that is wrong.
//
// Both printed every condition at once. Measured on main: merging the last caption said "There is no next caption, or
// the merged text exceeds 2000 characters.", merging two long ones said the same sentence, and a split refused for any
// reason said "Split needs at least two words, a boundary between them, time inside the cue, and room under the
// 2000-line limit." - four conditions for one fault.
//
// Each case now names itself from one place per operation, the way the workbench's Apply has since round 9534.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');

const DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'round9539-'));
fs.writeFileSync(path.join(DIR, 'a.vtt'), fs.readFileSync(path.join(__dirname, 'cues9527.vtt'), 'utf8'));
fs.writeFileSync(path.join(DIR, 'long.vtt'), 'WEBVTT\n\n00:00:00.000 --> 00:00:01.000\n' + 'word '.repeat(400) + '\n\n00:00:01.000 --> 00:00:02.000\n' + 'more '.repeat(400) + '\n');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.evaluate(() => {
    document.querySelectorAll('.sec-collapsed').forEach((s) => { const t = s.querySelector('.sec-toggle'); if (t) t.click(); });
    ['transcriptCard261', 'structure263'].forEach((id) => { const c = document.getElementById(id); if (c) c.open = true; });
  });
  await p.waitForTimeout(700);
  const msg = () => p.evaluate(() => ((document.getElementById('csMsg263') || {}).textContent || '').replace(/\s+/g, ' ').trim());
  const preview = async (line, op, time) => {
    await p.evaluate((v) => {
      const l = document.getElementById('csLine263'); l.value = String(v.line); l.dispatchEvent(new Event('change', { bubbles: true }));
      const o = document.getElementById('csOp263'); o.value = v.op; o.dispatchEvent(new Event('change', { bubbles: true }));
      if (v.time !== null) { const t = document.getElementById('csTime263'); t.value = String(v.time); t.dispatchEvent(new Event('input', { bubbles: true })); }
      const b = document.getElementById('csPreview263'); if (b) b.click();
    }, { line: line, op: op, time: time });
    await p.waitForTimeout(500);
    return msg();
  };

  await p.locator('#trFile261').setInputFiles(path.join(DIR, 'a.vtt'));
  await p.waitForTimeout(1200);
  assert.equal(await preview(3, 'merge', null), 'There is no next caption to merge with.', 'merging the last caption names that');

  await p.locator('#trFile261').setInputFiles(path.join(DIR, 'long.vtt'));
  await p.waitForTimeout(1500);
  assert.equal(await preview(0, 'merge', null), 'The two lines together are longer than 2000 characters.', 'two long lines name their own reason');

  await p.locator('#trFile261').setInputFiles(path.join(DIR, 'a.vtt'));
  await p.waitForTimeout(1200);
  assert.equal(await preview(0, 'split', 0.2), 'The split time has to be inside the line.', 'a split time at the cue start names the time, not the word boundary');

  const outside = await preview(0, 'split', 9);
  assert.equal(outside, 'The split time has to be inside the line.', 'a split time past the end names the time too');

  // The sentence is in the page's language, like the rest of the card.
  await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}'); s.lang = 'hi'; s.langPick360 = true; localStorage.setItem('vp-prefs.v1', JSON.stringify(s)); });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.evaluate(() => {
    document.querySelectorAll('.sec-collapsed').forEach((s) => { const t = s.querySelector('.sec-toggle'); if (t) t.click(); });
    ['transcriptCard261', 'structure263'].forEach((id) => { const c = document.getElementById(id); if (c) c.open = true; });
  });
  await p.waitForTimeout(700);
  await p.locator('#trFile261').setInputFiles(path.join(DIR, 'a.vtt'));
  await p.waitForTimeout(1200);
  const hi = await preview(3, 'merge', null);
  assert.ok(/[\u0900-\u097F]/.test(hi), 'on a Hindi page the refusal is in Hindi ("' + hi + '")');

  assert.deepEqual(errors, []);
  console.log('PASS split and merge each name the one condition that failed, in the page\'s language');
}).catch((e) => { console.error(e); process.exitCode = 1; });
