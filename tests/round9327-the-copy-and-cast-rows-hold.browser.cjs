// Round 9327: the copy-list row really copies, and the cast row's "(where available)" is the truth it claims.
//
// Two rows of the sheet that name a key with a side effect rather than a visible state:
//   sc32 "# with files picked: save the file list as a text file" - the copy cannot be seen on screen, so the
//        clipboard is stubbed and the text read back: a copy is proved, not assumed.
//   sc40 "` with a file open: cast to a screen (where available)" - the only row of the two that says where it
//        works. The cast button is only shown when HTMLMediaElement.remote exists, so on a browser without it the
//        button stays hidden and the key is silent. That is the model the speaker row now follows (round 9326).
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.addInitScript(() => {
    // A clipboard that records what it was given, and a browser with no cast API.
    window.__copied = null;
    try {
      Object.defineProperty(navigator, 'clipboard', {
        value: { writeText: (t) => { window.__copied = String(t); return Promise.resolve(); } },
        configurable: true,
      });
    } catch (e) {}
    const exec = document.execCommand && document.execCommand.bind(document);
    document.execCommand = function (c) {
      if (c === 'copy') {
        const a = document.activeElement;
        window.__copied = a && 'value' in a ? a.value : (window.getSelection() || '').toString();
        return true;
      }
      return exec ? exec.apply(document, arguments) : false;
    };
    try { delete HTMLMediaElement.prototype.remote; } catch (e) { HTMLMediaElement.prototype.remote = undefined; }
  });
  await boot();
  await p.setViewportSize({ width: 390, height: 844 });
  await boot();
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vp9327-'));
  const A = path.join(dir, 'alpha.mp4');
  const B = path.join(dir, 'beta.mp4');
  fs.copyFileSync(path.join(__dirname, 'round9218-thirty-seconds.mp4'), A);
  fs.copyFileSync(path.join(__dirname, 'round9218-thirty-seconds.mp4'), B);
  await p.setInputFiles('#lpFile', [A, B]);
  await p.waitForFunction(() => document.getElementById('lpVideo').readyState >= 2, null, { timeout: 20000 });
  await p.waitForTimeout(400);

  const press = async (k) => {
    await p.evaluate(() => { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); });
    await p.keyboard.press(k);
    await p.waitForTimeout(600);
  };

  // sc32 "# with files picked: save the file list as a text file"
  const copyBtn = await p.evaluate(() => {
    const b = document.getElementById('lpCopyBtn');
    return b ? { hidden: b.hidden, shown: !!b.offsetParent } : null;
  });
  assert.equal(copyBtn && copyBtn.shown, true, 'the copy button is there with files picked');
  await press('Shift+Digit3');
  const copied = await p.evaluate(() => ({
    text: window.__copied,
    note: (() => { const t = document.getElementById('vpToast'); return t && !t.hidden ? t.textContent.trim() : ''; })(),
  }));
  assert.ok(copied.text, '# copied something to the clipboard (got ' + JSON.stringify(copied.text) + ')');
  assert.match(copied.text, /1\. alpha\.mp4/, 'the copied list names the first file (' + JSON.stringify(copied.text) + ')');
  assert.match(copied.text, /2\. beta\.mp4/, 'and the second, in order');
  assert.match(copied.note, /copied/i, 'and the app says so ("' + copied.note + '")');

  // sc40 "` with a file open: cast to a screen (where available)"
  const cast = await p.evaluate(() => ({
    remote: typeof document.getElementById('lpVideo').remote,
    btnHidden: document.getElementById('lpCastBtn').hidden,
    row: document.getElementById('sc40').textContent.replace(/\s+/g, ' ').trim(),
  }));
  assert.equal(cast.remote, 'undefined', 'this run is a browser with no cast API');
  assert.equal(cast.btnHidden, true, 'so the cast button is hidden and has nothing to press');
  await press('Backquote');
  const afterCast = await p.evaluate(() => ({
    active: document.activeElement ? (document.activeElement.id || document.activeElement.tagName) : 'none',
    note: (() => { const t = document.getElementById('vpToast'); return t && !t.hidden ? t.textContent.trim() : ''; })(),
  }));
  assert.equal(afterCast.active, 'BODY', 'the cast key moved nothing (' + afterCast.active + ')');
  assert.match(cast.row, /where available/i, 'and the row says so: ' + cast.row);

  console.log('Round 9327: # copied "' + copied.text.replace(/\n/g, ' | ') + '" with "' + copied.note + '", and ` is silent without the cast API exactly as the row says: "' + cast.row + '"');
  process.exit(0);
});
