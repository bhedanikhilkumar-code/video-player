// GUARD-BUDGET: 90 s - one boot: a device song in Music mode with Vinyl on, Vinyl off, then a song with an id in front.
// Round 14086 (lane 13): in Music mode a file from the device says why it has no record, and a song still gets one.
//
// Measured on the tip: music mode on, Vinyl on, a local song playing - the chip said "Vinyl look on", the wrap was hidden and the
// line under it still promised the record, so the press answered with a setting that showed nothing and named no reason. The
// record needs a YouTube id for the picture in its middle; the fix keeps the wrap up in Music mode, hides the disc, and says why.
// Both directions are asserted, so a fix that only adds a sentence cannot pass: a song with an id in front must still show the disc
// and the promise line.
const assert = require('node:assert/strict');
const path = require('node:path');

const REASON = 'Vinyl look shows on YouTube videos - this file from your device has no record.';
const PROMISE = 'Vinyl look - the record spins while your song plays';

// A one-second silent WAV, built here so the guard carries no new fixture into the tree.
function wav(seconds) {
  const rate = 8000, n = rate * seconds, buf = Buffer.alloc(44 + n);
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + n, 4); buf.write('WAVE', 8);
  buf.write('fmt ', 12); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(rate, 24); buf.writeUInt32LE(rate, 28); buf.writeUInt16LE(1, 32); buf.writeUInt16LE(8, 34);
  buf.write('data', 36); buf.writeUInt32LE(n, 40);
  buf.fill(128, 44);
  return buf;
}

require('./round538-harness.cjs')(async ({ p, errors }) => {
  const read = () => p.evaluate(() => {
    const w = document.getElementById('vinylWrap'), disc = w ? w.querySelector('.vinyl-disc') : null;
    const hint = document.getElementById('vinylHint'), toast = document.getElementById('vpToast');
    const seen = (el) => { if (!el) return null; const cs = getComputedStyle(el); const r = el.getBoundingClientRect(); return el.offsetParent !== null && cs.visibility !== 'hidden' && Number(cs.opacity) > 0.01 && r.width > 0; };
    return { music: document.body.classList.contains('music-mode'), wrap: w ? seen(w) : 'absent', disc: disc ? seen(disc) : 'absent',
      hint: hint ? hint.textContent.trim() : 'absent', toast: toast ? toast.textContent.trim() : '',
      iframe: !!document.querySelector('#frameBox iframe'),
      chip: (document.getElementById('vinylBtn') || {}).getAttribute('aria-pressed') };
  });

  await p.setInputFiles('#lpFile', { name: 'device-song.wav', mimeType: 'audio/wav', buffer: wav(1) });
  await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.readyState > 0; },null,  { timeout: 20000 });
  await p.waitForTimeout(900);
  await p.evaluate(async () => { const v = document.getElementById('lpVideo'); try { await v.play(); } catch (e) {} });
  await p.waitForTimeout(900);
  await p.click('#musicModeBtn');
  await p.waitForTimeout(700);
  const before = await read();

  await p.click('#vinylBtn');
  await p.waitForTimeout(800);
  const local = await read();

  await p.click('#vinylBtn');
  await p.waitForTimeout(700);
  const off = await read();

  await p.click('#vinylBtn');
  await p.waitForTimeout(600);
  await p.fill('#linkInput', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ');
  await p.click('#loadBtn');
  await p.waitForTimeout(3500);
  const song = await read();

  console.log('before ' + JSON.stringify(before) + '\nlocal ' + JSON.stringify(local) + '\noff ' + JSON.stringify(off) + '\nsong ' + JSON.stringify(song));

  assert.equal(before.music, true, 'music mode is on before the press: ' + JSON.stringify(before));
  assert.equal(before.wrap, false, 'and nothing of the vinyl shows before it is turned on: ' + JSON.stringify(before));

  // A file from the device: the wrap stays up and says what it needs; the disc is the part that needs a song.
  assert.equal(local.wrap, true, 'a device song in Music mode shows the vinyl line rather than nothing: ' + JSON.stringify(local));
  assert.equal(local.disc, false, 'and no disc, because a device file has no record: ' + JSON.stringify(local));
  assert.equal(local.hint, REASON, 'and the line names what it needs: ' + JSON.stringify(local.hint));
  assert.equal(local.toast, REASON, 'and the press says the same thing: ' + JSON.stringify(local.toast));

  // Off: nothing of it shows.
  // The toast line is one queue, so only the press that was fresh is asserted by its words; the others are asserted by the wrap.
  assert.equal(off.wrap, false, 'turning it off hides the whole wrap: ' + JSON.stringify(off));

  // A song with an id in front: the record is back and the promise line is the true one.
  assert.equal(song.iframe, true, 'a link is in front for the second direction: ' + JSON.stringify(song));
  assert.equal(song.wrap, true, 'a song in Music mode shows the vinyl: ' + JSON.stringify(song));
  assert.equal(song.disc, true, 'with its record: ' + JSON.stringify(song));
  assert.equal(song.hint, PROMISE, 'and the promise line, which is true for a song: ' + JSON.stringify(song.hint));
  assert.deepEqual(errors, []);
}).catch((e) => { console.error('GUARD FAILED: ' + (e && e.message)); process.exit(1); });
