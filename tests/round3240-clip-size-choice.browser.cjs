// Clip size choice: a smaller size (720/480/360/240p) records the clip through a
// downscaling canvas so the saved file really is that size, for sharing where
// source-size clips are too heavy. Original stays the default.
const assert = require('node:assert/strict');
const fs = require('fs'), cp = require('child_process');
require('./round445-harness.cjs')(async ({ p, pick }) => {
  await pick();
  await p.evaluate(() => { lpVideo.muted = true; });
  const set = (id, val) => p.evaluate(([i, x]) => {
    const e = document.getElementById(i); e.value = x; e.dispatchEvent(new Event('change', { bubbles: true }));
  }, [id, val]);
  const record = async (res, out) => {
    await set('clipAT277', '0:02'); await set('clipBT277', '0:04');
    await set('clipRes587', res);
    await p.evaluate(() => document.getElementById('clipSave277').hidden = true);
    await p.evaluate(() => document.getElementById('clipGo277').click());
    await p.waitForFunction(() => !document.getElementById('clipSave277').hidden, null, { timeout: 20000 });
    const b64 = await p.evaluate(async () => {
      const u = new Uint8Array(await (await fetch(document.getElementById('clipSave277').href)).arrayBuffer());
      let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode.apply(null, u.subarray(i, i + 8192));
      return btoa(s);
    });
    fs.writeFileSync(out, Buffer.from(b64, 'base64'));
    const probe = cp.execFileSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', out], { encoding: 'utf8' }).trim();
    return probe.split(',').map(Number);
  };
  const small = await record('240', '/tmp/vp587-small.webm');
  assert.deepEqual(small, [426, 240], '240p choice records a 426x240 clip from the 640x360 source');
  const orig = await record('0', '/tmp/vp587-orig.webm');
  assert.deepEqual(orig, [640, 360], 'Original keeps the source size');
  console.log('PASS clip size choice: 240p records 426x240, Original keeps 640x360');
}).catch(e => { console.error(e); process.exitCode = 1; });
