// GUARD-BUDGET: 60 s - one boot, three picks on the same page, no reloads.
// Round 16941 (w5): a junk file picked in a batch is named and refused on the player line, not promised controls.
//
// kit69 (round 16932) made every surface wait for the byte sniff before blaming a format, and its guard covers stepping
// onto a junk file inside a batch. The fresh-pick path was left behind: pick [good, junk] together and the junk file
// opens as "File 2 of 2: junk.mp4. Media controls available where your browser allows them." - a promise of controls for
// a file whose bytes are not media at all, while the card beside it says the truth. This guard pins the fresh pick: the
// position stays, the refusal joins it, and nothing promises media controls for a file the sniff refused.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
require('./round538-harness.cjs')(async ({ p, origin }) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'freshline-'));
  const good = path.join(dir, 'good.mp4'), junk = path.join(dir, 'junk.mp4');
  fs.copyFileSync(path.join(__dirname, 'round9218-thirty-seconds.mp4'), good);
  fs.writeFileSync(junk, Buffer.alloc(40000, 3));

  await p.setViewportSize({ width: 390, height: 844 });
  await p.goto(origin + '/?cb=freshline', { waitUntil: 'domcontentloaded', timeout: 90000 });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 90000 });
  await p.waitForTimeout(1200);
  await p.evaluate(() => { const x = document.getElementById('lp360'); if (x) { const b = x.querySelector('button'); if (b) b.click(); } });
  await p.waitForTimeout(500);

  const read = () => p.evaluate(() => ({
    line: (document.getElementById('lpSessionMsg') || {}).textContent || '',
    card: (document.getElementById('lpFileErr') || {}).textContent || '',
    body: (document.body.textContent || '').slice(0, 4000),
  }));
  const settle = async () => {
    let last = null;
    for (let i = 0; i < 40; i++) {
      const now = await read();
      if (now.line && now.line === last) return now;
      last = now.line;
      await p.waitForTimeout(250);
    }
    return read();
  };

  const cases = [
    ['junk second in a batch', [good, junk], 'File 2 of 2', true],
    ['junk first in a batch', [junk, good], 'File 1 of 2', false],
    ['junk on its own', [junk], null, false],
  ];
  for (const [label, files, position, step] of cases) {
    await p.setInputFiles('#lpFile', []);
    await p.waitForTimeout(200);
    await p.setInputFiles('#lpFile', files);
    await p.waitForTimeout(2500);
    await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return !!v && !!v.currentSrc; }, null, { timeout: 30000 });
    if (step) { await p.evaluate(() => document.getElementById('lpNext').click()); await p.waitForTimeout(3000); }
    const st = await settle();
    assert.doesNotMatch(st.line, /Media controls available where your browser allows them/,
      '(' + label + ') the player line does not promise media controls for a refused file: ' + JSON.stringify(st.line));
    assert.match(st.line, /not a video or audio file/,
      '(' + label + ') the player line carries the refusal: ' + JSON.stringify(st.line));
    if (position) {
      assert.match(st.line, new RegExp(position.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')),
        '(' + label + ') and keeps the batch position: ' + JSON.stringify(st.line));
    }
    assert.match(st.card, /not a video or audio file/,
      '(' + label + ') the card carries the refusal too: ' + JSON.stringify(st.card));
  }
  console.log('PASS a-junk-file-in-a-batch-is-refused-on-the-player-line: fresh picks keep the position and carry the refusal');
}).catch((e) => { console.error(e && e.stack || e); process.exit(1); });
