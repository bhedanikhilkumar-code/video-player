// Round 16932 (w31): the card waits for the byte sniff before it blames the format.
//
// Measured on the tip at 390x844 with junk.mp4 (40 KB of 0x03) picked in a batch: for 150-300 ms the player line said
// "This file could not be played. Try a format your browser supports or choose Previous file." while the recovery card
// said "This source or format is not supported here." - the card blaming the format while the sniff was still deciding.
// Only after the sniff answered did both settle on "This file is not a video or audio file. Choose a media file or
// Previous file."
//
// This guard watches every value the three surfaces take from the moment the junk file is stepped onto, and demands that
// none of them ever says "could not be played" or "not supported" for a picked junk file - the only sentences allowed are
// the not-a-media one (or a neutral line while the sniff is still deciding).
// GUARD-BUDGET: 240 s
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), cp = require('node:child_process');
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-sniff-'));
  const one = path.join(dir, 'one.mp4'), two = path.join(dir, 'two.mp4'), junk = path.join(dir, 'junk.mp4');
  for (const [f, t] of [[one, '5'], [two, '7']]) {
    cp.execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-f', 'lavfi', '-i', 'testsrc2=size=320x180:rate=15', '-t', t, '-f', 'lavfi', '-i', 'sine=frequency=440', '-t', t, '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '40', '-c:a', 'aac', '-movflags', '+faststart', '-y', f]);
  }
  fs.writeFileSync(junk, Buffer.alloc(40000, 3));
  await boot();
  const startWatch = () => p.evaluate(() => {
    window.__seen = [];
    const ids = ['lpSessionMsg', 'recoveryMsg346', 'lpFileErr'];
    const note = () => ids.forEach((id) => {
      const el = document.getElementById(id);
      const t = el ? (el.textContent || '').trim() : '';
      if (t && window.__seen.indexOf(t) < 0) window.__seen.push(t);
    });
    note();
    window.__obs = new MutationObserver(note);
    ids.forEach((id) => { const el = document.getElementById(id); if (el) window.__obs.observe(el, { childList: true, characterData: true, subtree: true }); });
  });
  const stopWatch = () => p.evaluate(() => { try { window.__obs.disconnect(); } catch (e) {} return window.__seen.slice(); });
  const finalState = () => p.evaluate(() => {
    const t = (id) => { const e = document.getElementById(id); return e ? (e.textContent || '').trim() : ''; };
    return { session: t('lpSessionMsg'), card: t('recoveryMsg346'), err: t('lpFileErr') };
  });

  // junk in the middle of a batch, and junk as the last of a batch: both step onto it from a good file
  for (const [label, list, clicks] of [['middle of a batch', [one, junk, two], ['lpNext']], ['last of a batch', [one, junk], ['lpNext']]]) {
    await p.setInputFiles('#lpFile', []);
    await p.waitForTimeout(150);
    await p.setInputFiles('#lpFile', list);
    await p.waitForTimeout(900);
    await startWatch();
    for (const id of clicks) { await p.evaluate((x) => document.getElementById(x).click(), id); }
    await p.waitForTimeout(3000);
    const seen = await stopWatch();
    const said = seen.join(' | ');
    assert.doesNotMatch(said, /could not be played/, '(' + label + ') no surface ever blames playback for a picked junk file: ' + said);
    assert.doesNotMatch(said, /not supported/, '(' + label + ') and none blames the format or the host: ' + said);
    const st = await finalState();
    assert.match(st.session, /This file is not a video or audio file/, '(' + label + ') the player line settles on the not-a-media sentence: ' + JSON.stringify(st));
    assert.match(st.card, /This file is not a video or audio file/, '(' + label + ') and so does the card: ' + JSON.stringify(st));
  }
  assert.equal(errors.length, 0, 'no console errors: ' + JSON.stringify(errors.slice(0, 3)));
  console.log('PASS nothing-blames-the-format-before-the-bytes-are-read: no surface ever blames the format or playback for a picked junk file');
}).catch((e) => { console.error(e); process.exitCode = 1; });
