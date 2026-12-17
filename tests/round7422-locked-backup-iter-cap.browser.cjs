// Round 7422: unlocking a locked backup trusted the file's own KDF cost. The card invites
// a file from anywhere ("Unlock a locked file" - a friend's, a downloaded one), and
// vpUnlockText322 fed w.iter straight into PBKDF2 with no bound, so a hand-made or corrupt
// locked file with a huge iteration count froze the tab for minutes with the button
// disabled and "Unlocking..." on screen. A real locked file writes 250000, so anything
// outside a sane range is not one of ours: it is now refused at once, like a file that is
// not locked at all. The round trip on a real file still unlocks.
const assert = require('node:assert/strict');
const { webcrypto } = require('node:crypto');
const ENC = new TextEncoder();
function b64(buf) { return Buffer.from(buf instanceof Uint8Array ? buf : new Uint8Array(buf)).toString('base64'); }
async function makeLocked(pass, text, iter) {
  const salt = webcrypto.getRandomValues(new Uint8Array(16)), iv = webcrypto.getRandomValues(new Uint8Array(12));
  const k = await webcrypto.subtle.importKey('raw', ENC.encode(pass), 'PBKDF2', false, ['deriveKey']);
  const dk = await webcrypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: iter, hash: 'SHA-256' }, k, { name: 'AES-GCM', length: 256 }, false, ['encrypt']);
  const ct = await webcrypto.subtle.encrypt({ name: 'AES-GCM', iv }, dk, ENC.encode(text));
  return JSON.stringify({ vpLocked322: 1, kdf: 'PBKDF2-SHA256', iter, salt: b64(salt), iv: b64(iv), data: b64(ct) }, null, 2);
}
require('/downloads/vp/tests/round538-harness.cjs')(async ({ p }) => {
  const backup = JSON.stringify({ queue: [{ id: 'aaaaaaaaaaa', title: 'A' }], favourites: [], playlists: [], settings: {} });
  const feed = (sel, text) => p.evaluate(([sel, text]) => {
    const i = document.querySelector(sel);
    const dt = new DataTransfer();
    dt.items.add(new File([text], 'backup.locked.json', { type: 'application/json' }));
    i.files = dt.files;
    i.dispatchEvent(new Event('change'));
  }, [sel, text]);
  const msg = () => p.evaluate(() => document.getElementById('lockMsg322').textContent);
  const waitMsg = async (want, ms) => {
    const t0 = Date.now();
    while (Date.now() - t0 < ms) { if ((await msg()) === want) return true; await p.waitForTimeout(100); }
    return false;
  };
  await p.evaluate(() => { document.getElementById('lockPass322').value = 'pw7422'; });

  // 1. A locked file whose iteration count is far outside anything this app writes is
  //    refused at once, instead of running the file's KDF cost to completion.
  await feed('#unlockFile322', await makeLocked('pw7422', backup, 20000000));
  const refused = await waitMsg('That file is not a locked backup from this app.', 5000);
  const now = await msg();
  assert.equal(now, 'That file is not a locked backup from this app.',
    'a locked file with an unbounded iteration count must be refused at once; the card still said "' + now + '"');
  assert.equal(refused, true);
  assert.equal(await p.evaluate(() => document.getElementById('unlockGo322').disabled), false,
    'the Unlock button must be usable again after a refused file');

  // 2. A real locked file still unlocks with its passphrase.
  await feed('#unlockFile322', await makeLocked('pw7422', backup, 250000));
  const ok = await p.evaluate(() => new Promise(res => {
    const t0 = Date.now();
    (function poll() {
      const t = document.getElementById('lockMsg322').textContent;
      if (/^Backup unlocked and saved/.test(t)) return res(t);
      if (Date.now() - t0 > 15000) return res(t);
      setTimeout(poll, 100);
    })();
  }));
  assert.match(ok, /^Backup unlocked and saved/, 'a real locked file must still unlock; the card said "' + ok + '"');
});
