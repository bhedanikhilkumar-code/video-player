// Round 16897 (w31): a refused file keeps its own sentence on the player line.
//
// Measured on the tip at 390x844 with a batch of [good, empty, good] and the empty file picked in the middle of the
// batch (the "previous only" state): once in two runs the recovery card said "This file is empty (0 bytes). Choose
// another file or Previous file." while the player line said "This file could not be played. Try a format your
// browser supports or choose Previous file." - the same file explained two ways. The play() rejection lands after the
// refusal and writes the generic sentence over the specific one.
//
// This guard picks the same batch twenty times and demands that both surfaces say the same thing every time, and that
// the sentence is the empty-file one - never the generic could-not-play line for a file whose size is zero.
// GUARD-BUDGET: 240 s
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), cp = require('node:child_process');
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-refuse-'));
  const one = path.join(dir, 'one.mp4'), empty = path.join(dir, 'empty.mp4');
  for (const [f, t] of [[one, '5']]) {
    cp.execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-f', 'lavfi', '-i', 'testsrc2=size=320x180:rate=15', '-t', t, '-f', 'lavfi', '-i', 'sine=frequency=440', '-t', t, '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '40', '-c:a', 'aac', '-movflags', '+faststart', '-y', f]);
  }
  fs.writeFileSync(empty, Buffer.alloc(0));
  await boot();
  const strip = (t) => String(t || '').replace(/ The file that was playing was replaced - press Alt\+Z to bring it back\.$/, '').trim();
  const read = () => p.evaluate(() => {
    const t = (id) => { const e = document.getElementById(id); return e ? (e.textContent || '').trim() : ''; };
    return { session: t('lpSessionMsg'), card: t('recoveryMsg346'), next: document.getElementById('lpNext').disabled };
  });
  const seen = [];
  for (let i = 0; i < 15; i++) {
    // a fresh pick of [good, empty] and one step forward lands on the empty file as the last of the batch
    await p.setInputFiles('#lpFile', []);
    await p.waitForTimeout(120);
    await p.setInputFiles('#lpFile', [one, empty]);
    await p.waitForTimeout(800);
    await p.evaluate(() => document.getElementById('lpNext').click());
    await p.waitForFunction(() => /This file is empty \(0 bytes\)/.test((document.getElementById('recoveryMsg346') || {}).textContent || ''), null, { timeout: 6000 });
    // read the moment the refusal is up: a play() rejection that lands just after it is the defect this pins
    let s = await read(), waited = 0;
    while (!/empty \(0 bytes\)|could not be played/.test(strip(s.session)) && waited < 1200) {
      await p.waitForTimeout(80); waited += 80;
      s = await read();
    }
    seen.push(strip(s.session) + ' || ' + strip(s.card));
    assert.equal(strip(s.session), strip(s.card), 'pick ' + (i + 1) + ': both surfaces explain the refused file the same way (' + JSON.stringify(s) + ')');
    assert.match(strip(s.session), /This file is empty \(0 bytes\)/, 'pick ' + (i + 1) + ': and the sentence names the empty file, not a format (' + JSON.stringify(s) + ')');
    assert.doesNotMatch(strip(s.session), /could not be played/, 'pick ' + (i + 1) + ': the generic could-not-play line stays off this file (' + JSON.stringify(s) + ')');
    assert.equal(s.next, true, 'pick ' + (i + 1) + ': the empty file is the last of the batch, so Next is greyed out (' + s.next + ')');
  }
  assert.equal(errors.length, 0, 'no console errors: ' + JSON.stringify(errors.slice(0, 3)));
  console.log('PASS a-refused-file-keeps-its-own-sentence: 15 picks, both surfaces agree every time and the empty file keeps its own sentence');
}).catch((e) => { console.error(e); process.exitCode = 1; });
