// Run with: node tests/round12797-lane13-the-documented-keys-do-what-the-list-says.test.cjs
//
// Round 12797 (lane 13): the keyboard shortcut list is a promise in three languages, and the app has to keep it. This drives a
// representative set of the documented keys for real - eight on a loaded link, four on a loaded file - and checks what each
// one did: the command the app sent the player, the class it set, the line the A-B loop prints, the toast it raised and the
// control it pressed. A key that stops working fails here instead of in a person's hands.
//
// The file side builds its own one-second WAV in the test: a guard that needed an encoder or a checked-in media file would
// pass here and fail on the next machine.
const assert = require('node:assert/strict');
process.chdir(require('node:path').join(__dirname, '..'));

const fake = require('./fake-player-iframe.cjs');

// 1 s of 16-bit mono silence at 8 kHz, built here so the guard carries its own fixture.
// Stereo on purpose: the mono toggle folds two channels into one, so a mono file is the wrong fixture for it.
function wav() {
  const rate = 8000, frames = rate, bytes = frames * 4;
  const b = Buffer.alloc(44 + bytes);
  b.write('RIFF', 0); b.writeUInt32LE(36 + bytes, 4); b.write('WAVE', 8);
  b.write('fmt ', 12); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(2, 22);
  b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * 4, 28); b.writeUInt16LE(4, 32); b.writeUInt16LE(16, 34);
  b.write('data', 36); b.writeUInt32LE(bytes, 40);
  return b.toString('base64');
}

require('./round538-harness.cjs')(async ({ p, boot }) => {
  const thrown = [];
  p.on('pageerror', (e) => thrown.push(String(e.message).split('\n')[0].slice(0, 160)));
  await p.setViewportSize({ width: 1280, height: 900 });
  await boot();
  await p.waitForTimeout(1200);

  // Every key starts from the page, not from a text box: G and / focus an input, and the app goes quiet while you type.
  const fresh = async () => { await p.evaluate(() => { const a = document.activeElement; if (a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA')) a.blur(); document.body.click(); }); await p.waitForTimeout(120); };
  const toast = () => p.evaluate(() => { const t = document.querySelector('.vp-toast-text3391'); return t && t.getBoundingClientRect().height > 0 ? (t.innerText || '').replace(/\s+/g, ' ').trim() : ''; });
  // The note queue holds a new line behind the one on screen, so a key's own answer can arrive a second or two later.
  const waitToast = async (re, ms) => { const until = Date.now() + (ms || 4000); let seen = ''; while (Date.now() < until) { seen = await toast(); if (re.test(seen)) return seen; await p.waitForTimeout(150); } return seen; };
  const sent = async (key) => { const n = (await fake.commands(p)).length; await fresh(); await p.keyboard.press(key); await p.waitForTimeout(420); return (await fake.commands(p)).slice(n).map((c) => c.func + '(' + JSON.stringify(c.args || []).slice(0, 16) + ')'); };

  // --- the link side: a video loaded, driven through the fake player, read from what the app sends it.
  await fake.install(p);
  await p.evaluate(() => { const i = document.querySelector('#url, #linkInput, input[type="url"]'); i.value = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ'; i.dispatchEvent(new Event('input', { bubbles: true })); });
  await p.locator('#loadBtn, #load, button:has-text("Load video")').first().click();
  await fake.waitForCommand(p, 'setVolume', 20000);
  await p.waitForTimeout(1200);

  const k = await sent('k');
  assert.ok(k.some((c) => c.startsWith('pauseVideo')), 'K pauses the video: the list says play / pause. sent ' + JSON.stringify(k));
  const right = await sent('ArrowRight');
  assert.ok(right.some((c) => /^seekTo\(\[[\d.]+/.test(c)), 'Right seeks forward: sent ' + JSON.stringify(right));
  const back = await sent('j');
  assert.ok(back.some((c) => /^seekTo\(\[/.test(c)), 'J seeks back ten seconds: sent ' + JSON.stringify(back));
  const home = await sent('Home');
  assert.ok(home.includes('seekTo([0,true])'), 'Home jumps to the start: sent ' + JSON.stringify(home));
  const end = await sent('End');
  assert.ok(end.some((c) => /^seekTo\(\[5[0-9]/.test(c)), 'End jumps a second before the end: sent ' + JSON.stringify(end));
  const cc = await sent('c');
  assert.ok(cc.some((c) => c.startsWith('loadModule')), 'C turns subtitles on: sent ' + JSON.stringify(cc));
  const abLine = () => p.evaluate(() => (document.getElementById('abLabel') || {}).textContent || '');
  await fresh(); await p.keyboard.press('a'); await p.waitForTimeout(400);
  const aSet = await abLine();
  assert.ok(/A \d/.test(aSet), 'A sets the loop start: ' + aSet);
  // B has to land after A, so move the playhead forward first - the video is paused at the start when A is set.
  await fresh(); await p.keyboard.press('l'); await p.waitForTimeout(400);
  await fresh(); await p.keyboard.press('b'); await p.waitForTimeout(400);
  const bSet = await abLine();
  assert.ok(/Repeating/.test(bSet), 'and B closes the loop: ' + bSet);
  await fresh(); await p.keyboard.press('t'); await p.waitForTimeout(400);
  assert.equal(await p.evaluate(() => document.documentElement.classList.contains('cinema-on')), true, 'T turns cinema mode on');

  // --- the file side: a file opened the way a person opens one, read from the toast and the control it pressed.
  await p.reload({ waitUntil: 'load' });
  await p.waitForTimeout(1200);
  const b64 = wav();
  await p.evaluate(async (b64) => {
    const bin = atob(b64), u8 = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
    const dt = new DataTransfer(); dt.items.add(new File([u8], 'probe.wav', { type: 'audio/wav' }));
    const inp = document.getElementById('lpFile'); inp.files = dt.files; inp.dispatchEvent(new Event('change', { bubbles: true }));
  }, b64);
  await p.waitForTimeout(2000);
  assert.equal(await p.evaluate(() => !document.getElementById('lpCtl').hidden), true, 'premise: the file player opened for the file');

  await fresh(); await p.keyboard.press(';');
  assert.match(await waitToast(/Skip silence: on/), /Skip silence: on/, 'semicolon turns skip silence on, which is what the list says');
  assert.equal(await p.evaluate(() => (document.getElementById('lpSilBtn') || {}).getAttribute('aria-pressed')), 'true', 'and the control it stands for says so too');
  // V is mono and W is night sound on a file; S is the shuffle of the picked files, which is a different row.
  await fresh(); await p.keyboard.press('v');
  assert.match(await waitToast(/Mono sound: on/), /Mono sound: on/, 'V turns mono sound on');
  await fresh(); await p.keyboard.press('w');
  assert.match(await waitToast(/Night sound on/), /Night sound on/, 'W turns night sound on');

  assert.deepEqual(thrown, [], 'the page threw nothing through any of this: ' + thrown.join(' | '));
  console.log('PASS the documented keys do what the list says, on a link and on a file.');
}).catch((e) => { console.error(e); process.exitCode = 1; });
