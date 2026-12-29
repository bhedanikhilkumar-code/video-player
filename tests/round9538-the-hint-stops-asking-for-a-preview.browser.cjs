// Round 9538 (w2): the split card stops telling the person to preview once they have previewed.
//
// Its description was one fixed sentence ending "Preview first.", so after a preview had run - applied, refused, or
// waiting to be applied - the card was still telling the person to do the thing they had just done. Measured before
// this: preview a split that applies, and the description still read "Preview first."; preview one that the card
// refuses (a split at the cue's own start), and it still read "Preview first.".
//
// The instruction is now dropped while a preview is pending or its answer is on the card, and comes back when a choice
// changes and clears them, because then there is something to preview again.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');

const DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'round9538-'));
fs.writeFileSync(path.join(DIR, 'a.vtt'), fs.readFileSync(path.join(__dirname, 'cues9527.vtt'), 'utf8'));

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.evaluate(() => {
    document.querySelectorAll('.sec-collapsed').forEach((s) => { const t = s.querySelector('.sec-toggle'); if (t) t.click(); });
    ['transcriptCard261', 'structure263'].forEach((id) => { const c = document.getElementById(id); if (c) c.open = true; });
  });
  await p.waitForTimeout(700);
  await p.locator('#trFile261').setInputFiles(path.join(DIR, 'a.vtt'));
  await p.waitForTimeout(1200);

  const desc = () => p.evaluate(() => { const d = document.querySelector('#structure263 .r239-desc'); return d ? (d.textContent || '').replace(/\s+/g, ' ').trim() : ''; });

  const before = await desc();
  assert.ok(/Preview first\./.test(before), 'a fresh card asks for a preview ("' + before + '")');

  // A preview that the card refuses: splitting at the cue's own start would leave an empty half.
  await p.evaluate(() => {
    const line = document.getElementById('csLine263'); line.value = '0'; line.dispatchEvent(new Event('change', { bubbles: true }));
    const time = document.getElementById('csTime263'); time.value = '0.2'; time.dispatchEvent(new Event('input', { bubbles: true }));
    const prev = document.getElementById('csPreview263'); if (prev) prev.click();
  });
  await p.waitForTimeout(600);
  const afterRefusal = await desc();
  assert.ok(!/Preview first\./.test(afterRefusal), 'a refused preview is still a preview ("' + afterRefusal + '")');

  // Changing a choice clears the answer, so the instruction comes back.
  await p.evaluate(() => { const time = document.getElementById('csTime263'); time.value = '0.35'; time.dispatchEvent(new Event('input', { bubbles: true })); });
  await p.waitForTimeout(400);
  assert.ok(/Preview first\./.test(await desc()), 'and it comes back when there is something new to preview');

  // A preview that applies takes it away too.
  await p.evaluate(() => { const prev = document.getElementById('csPreview263'); if (prev) prev.click(); });
  await p.waitForTimeout(600);
  assert.ok(!/Preview first\./.test(await desc()), 'a preview that applies does not leave the instruction behind');

  assert.deepEqual(errors, []);
  console.log('PASS the split card stops asking for a preview once one has run, and asks again when a choice changes');
}).catch((e) => { console.error(e); process.exitCode = 1; });
