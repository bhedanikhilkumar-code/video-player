// Round 9534 (w2): a refused edit says which thing is wrong, not all three at once.
//
// The workbench refused a bad edit with one run-on sentence - "Use nonempty text and valid times: 0 or later, end after
// start, at most 48 hours." - so an edit that only had the end before the start was also told about the text box and the
// 48-hour ceiling. Measured on main: that one sentence, unchanged, for every failing case.
//
// Each case now names itself, from one function so the next case has somewhere to go: both times needed, a line to edit,
// a time that is not negative, the end after the start, the 48-hour ceiling, and text to apply.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');

const DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'round9534-'));
fs.writeFileSync(path.join(DIR, 'a.vtt'), fs.readFileSync(path.join(__dirname, 'cues9527.vtt'), 'utf8'));

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.evaluate(() => {
    document.querySelectorAll('.sec-collapsed').forEach((s) => { const t = s.querySelector('.sec-toggle'); if (t) t.click(); });
    const c = document.getElementById('transcriptCard261'); if (c) c.open = true;
    const e = document.getElementById('subtitleEdit262'); if (e) e.open = true;
  });
  await p.waitForTimeout(700);
  await p.locator('#trFile261').setInputFiles(path.join(DIR, 'a.vtt'));
  await p.waitForTimeout(1200);

  const toast = () => p.evaluate(() => { const t = document.getElementById('vpToast'); return t && t.classList.contains('show') ? (t.textContent || '').replace(/\s+/g, ' ').trim() : ''; });
  const apply = async (cue, start, end, text) => {
    await p.evaluate((v) => {
      const s = document.getElementById('edCue262'); s.value = String(v.cue); s.dispatchEvent(new Event('change', { bubbles: true }));
      const st = document.getElementById('edStart262'); st.value = v.start; st.dispatchEvent(new Event('input', { bubbles: true }));
      const en = document.getElementById('edEnd262'); en.value = v.end; en.dispatchEvent(new Event('input', { bubbles: true }));
      const t = document.getElementById('edText262'); t.value = v.text; t.dispatchEvent(new Event('input', { bubbles: true }));
      const b = document.getElementById('edApply262'); if (b) b.click();
    }, { cue: cue, start: start, end: end, text: text });
    await p.waitForTimeout(400);
    const said = await toast();
    await p.evaluate(() => { const t = document.getElementById('vpToast'); if (t) t.classList.remove('show'); });
    await p.waitForTimeout(200);
    return said;
  };

  const endBeforeStart = await apply(0, '1.0', '0.5', 'Some text');
  assert.equal(endBeforeStart, 'The end must come after the start.', 'the time order names itself ("' + endBeforeStart + '")');

  const negative = await apply(0, '-2', '0.5', 'Some text');
  assert.equal(negative, 'A time cannot be negative.', 'a negative start names itself ("' + negative + '")');

  const noText = await apply(1, '0.6', '1.0', '');
  assert.equal(noText, 'Type the line text before applying.', 'an empty line names itself ("' + noText + '")');

  const tooLong = await apply(1, '0.6', '200000', 'Some text');
  assert.equal(tooLong, 'The end can be at most 48 hours in.', 'the ceiling names itself ("' + tooLong + '")');

  // And each of them is one sentence, not the old three-condition run-on.
  for (const said of [endBeforeStart, negative, noText, tooLong]) {
    assert.ok(said.indexOf('nonempty') < 0 && said.indexOf('48 hours') < 0 || said === tooLong, 'no sentence carries the other conditions ("' + said + '")');
  }

  // On a Hindi page the sentence is Hindi, like the rest of the card.
  await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}'); s.lang = 'hi'; s.langPick360 = true; localStorage.setItem('vp-prefs.v1', JSON.stringify(s)); });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.evaluate(() => {
    document.querySelectorAll('.sec-collapsed').forEach((s) => { const t = s.querySelector('.sec-toggle'); if (t) t.click(); });
    const c = document.getElementById('transcriptCard261'); if (c) c.open = true;
    const e = document.getElementById('subtitleEdit262'); if (e) e.open = true;
  });
  await p.waitForTimeout(700);
  await p.locator('#trFile261').setInputFiles(path.join(DIR, 'a.vtt'));
  await p.waitForTimeout(1200);
  const hiSaid = await apply(0, '1.0', '0.5', 'कुछ पाठ');
  assert.ok(/[\u0900-\u097F]/.test(hiSaid), 'on a Hindi page the refusal is in Hindi ("' + hiSaid + '")');

  assert.deepEqual(errors, []);
  console.log('PASS a refused edit names the one condition that failed, in the page\'s language');
}).catch((e) => { console.error(e); process.exitCode = 1; });
