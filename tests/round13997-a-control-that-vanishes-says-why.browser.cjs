// Round 13997 (queue lane): three controls on the local player lied - the subtitles toggle vanished and left an empty row, the
// quality card stayed where none of its choices can work, and the speaker row vanished where the browser has no per-tab
// output. Each is checked in both directions.
const assert = require('node:assert/strict');
require('./local-fixture.cjs')();  // round 14641: the /tmp fixture this guard names, written if missing
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.addInitScript(() => {
    try { window.__realAC = window.AudioContext || window.webkitAudioContext; } catch (e) {}
    try { Object.defineProperty(window, 'AudioContext', { value: undefined, configurable: true }); } catch (e) {}
    try { Object.defineProperty(window, 'webkitAudioContext', { value: undefined, configurable: true }); } catch (e) {}
  });
  await p.evaluate(() => { localStorage.clear(); localStorage.setItem('vp-tour.v1', '1'); });

  const read = () => p.evaluate(() => {
    const vis = (el) => !!(el && !el.hidden && getComputedStyle(el).display !== 'none' && el.offsetParent !== null);
    const subMsg = document.getElementById('lpSubMsg');
    const card = document.getElementById('ctl-quality');
    const note = document.getElementById('qlLocalNote');
    const chip = document.getElementById('lpSinkBtn');
    const hint = document.getElementById('lpSinkHint');
    return {
      subMsg: subMsg ? (subMsg.innerText || '').trim() : '(missing)',
      cardShown: vis(card), noteShown: vis(note), noteText: note ? (note.innerText || '').trim() : '',
      chipShown: vis(chip), hintShown: vis(hint), hintText: hint ? (hint.innerText || '').trim() : ''
    };
  });
  const loadFile = async () => {
    await p.setInputFiles('#lpFile', '/tmp/fixture-one-audio.mp4');
    await p.evaluate(() => { const el = document.getElementById('lpFile'); if (el) el.dispatchEvent(new Event('change', { bubbles: true })); });
    await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.currentSrc && v.currentSrc.length > 0; }, null, { timeout: 20000 });
    await p.waitForTimeout(1500);
  };

  // A: a browser with no per-tab output API (Safari, Firefox), with a real one-audio-track file and no subtitles in it.
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
  await p.waitForTimeout(1200);
  const none = await read();
  console.log('0 no file yet: ' + JSON.stringify(none));
  assert.equal(none.subMsg, '', 'with no file loaded the subtitle row says nothing: ' + JSON.stringify(none.subMsg));
  assert.equal(none.noteShown, false, 'and the quality line is not on screen before a local file: ' + JSON.stringify(none.noteShown));
  await loadFile();
  const a = await read();
  console.log('A no per-tab output: ' + JSON.stringify(a));
  assert.match(a.subMsg, /This file has no subtitles\. Load a subtitle file with the button below\./, 'the empty subtitle row says why and how: ' + JSON.stringify(a.subMsg));
  assert.equal(a.cardShown, false, 'the quality card steps aside for a local file');
  assert.equal(a.noteShown, true, 'and its line takes the place');
  assert.match(a.noteText, /Quality choices are only for YouTube videos\./, 'the line says where they do apply');
  assert.equal(a.chipShown, false, 'this browser cannot move a tab\'s sound, so the chip is not offered');
  assert.equal(a.hintShown, true, 'the row still says why');
  assert.match(a.hintText, /cannot send this tab's sound to another speaker/, 'and names the reason: ' + JSON.stringify(a.hintText));

  // B: the same page with the API put back - the chip is offered again, and the row stops claiming it cannot.
  await p.addInitScript(() => {
    try { if (window.__realAC) Object.defineProperty(window, 'AudioContext', { value: window.__realAC, configurable: true }); } catch (e) {}
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
  await p.waitForTimeout(1200);
  await loadFile();
  const b = await read();
  console.log('B with per-tab output: ' + JSON.stringify(b));
  assert.equal(b.chipShown, true, 'where the browser can move a tab\'s sound the chip is offered');
  assert.doesNotMatch(b.hintText, /cannot send this tab's sound to another speaker/, 'and the row does not claim it cannot: ' + JSON.stringify(b.hintText));
  assert.match(b.subMsg, /This file has no subtitles/, 'the subtitle line is there in both browsers');

  assert.deepEqual(errors, []);
});
