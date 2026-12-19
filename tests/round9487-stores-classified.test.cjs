// Round 9487 (w2): every store the app writes is either in the backup or listed as device-only, with a reason.
//
// The backup has grown one store at a time - rounds 282, 296, 6083, 7383, 8248 and 8854 each closed a store that
// rode no backup, and each was found by a person losing their setup on a new phone. This test asks the question of
// every store at once: read the keys the source writes, read the keys the backup carries, and fail on a key that is
// in neither place.
//
// A key that is deliberately left out is listed here with the reason, and the list is checked the other way too: an
// entry that is now carried by the backup fails, so the list cannot rot.
// Round 9601: only the file name moved. This script loads no browser and no harness, so it belongs in the
// Node job, which runs *.test.cjs; named plain .cjs it ran in no job at all. Not one line of the test itself
// changed. It is renamed now because it is green: it was red on 'vp-dl-req.v1' until the storage lane
// classified that store as device-only, and a red test renamed into the Node job turns that job red.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

// Stores read from the source that the backup does not carry by their own name.
const DEVICE_ONLY = {
  'vp-sleep-end.v1': 'the countdown armed right now, measured against this device\'s clock',
  'vp-sleep-clock.v1': 'the clock face of the countdown armed right now',
  'vp-dlim-grant.v1': 'today\'s daily-limit grant, which is about this day on this device',
  'vp-backup-last.v1': 'when this device last made a backup',
  'vp-lastrestore.v1': 'the record of the last restore on this device, and the sentence a reload after an import shows once - carried to another device it would name a restore that happened elsewhere',
  'vp-clear-restore.v1': 'the restore point for the last bulk clear - a transient undo, not data to carry to another device',
  'vp-errlog.v1': 'diagnostics from this device\'s sessions',
  'vp-dl-url': 'the last download link, offered as a shortcut on this device',
  'vp-greet296.v1': 'whether today\'s greeting has been shown',
  'vp-later-nudge.v1': 'whether the Watch later nudge has been shown',
  'vp-goal-cheer.v1': 'whether this goal\'s cheer has been shown',
  'vp-import-restore435': 'a snapshot of the last import, and it lives in sessionStorage',
  'vp-remindsnd519.v1': 'a device choice: this device\'s chime',
  'vp-remindntf521.v1': 'a device choice: this device\'s notification permission',
  'vp-dl-req.v1': 'which server address the last copy of a download request was saved under, so a re-download can start where it was left - the address is the free server\'s and stops working after fifteen minutes, so it means nothing on another device or after a restore',
  'vp-dl-queue.v1': 'the download queue this device was still working through, kept so a reload can put the rows back as waiting - the tasks behind them belong to this device\'s session and expire in fifteen minutes, so another device or a restore would only get rows it cannot run',
  // Round 12754 (w3-storage): both are about a sitting on this device, the way vp-sleep-end.v1 is.
  'vp-breakwatch.v1': 'the watching counted since the last break in this sitting - the app itself drops it after ten minutes away, and it means nothing on another device',
  'vp-break301.v1': 'the end time of a break running right now, measured against this device\'s clock',
  // Round 12781 (w3-storage): the eye-rest reminder's counter is the break reminder's shape exactly - a sitting on
  // this device, dropped after ten minutes away, meaning nothing on another one.
  'vp-eyewatch.v1': 'the watching counted since the last eye-rest prompt in this sitting - dropped after ten minutes away, and it means nothing on another device'
};

// Stores the backup carries under a field of its own rather than under the storage key.
const CARRIED_AS = {
  'vp-prefs.v1': 'settings.prefs',
  'vp-queue-modes.v1': 'settings.queueModes',
  // A copy of a store that could not be read, written by rounds 9388-9405 as vp-corrupt-<store>. Device-only on
  // purpose: it is the bytes that broke, kept so a person can look at them or recover rows by hand, and restoring one
  // onto another device would put the damaged value back over good data.
  'vp-corrupt-': 'a copy of a store that could not be read, kept on this device for recovery and never restored',
  'vp-library.v1': 'queue, favourites, later and history',
  'vp-playlists.v1': 'playlists',
  'vp-notes.v1': 'notes',
  'vp-stats.v1': 'stats',
  'vp-marks.v1': 'moments',
  'vp-chans.v1': 'channels and the per-channel maps',
  'vp-bin.v1': 'bin',
  'vp-rate.v1': 'ratings'
};

const file = process.argv[2] || null;
const src = file ? fs.readFileSync(file, 'utf8') : require('./page-source.cjs')();

// Keys the source writes, resolving `var KEY = "vp-..."` names.
const vars = {};
src.replace(/(?:var|let|const)\s+([A-Za-z_$][\w$]*)\s*=\s*["']([\w.\-]{3,60})["']/g, (m, n, v) => { if (!vars[n]) vars[n] = v; });
const written = new Set();
src.replace(/localStorage\.setItem\(\s*["']([\w.\-]+)["']/g, (m, k) => { written.add(k); });
src.replace(/vpSafeSet475\(\s*["']([\w.\-]+)["']/g, (m, k) => { written.add(k); });
src.replace(/localStorage\.setItem\(\s*([A-Za-z_$][\w$]*)\s*,/g, (m, n) => { if (vars[n]) written.add(vars[n]); });

// Keys the backup carries by name: the settings list, the explicit settings[...] lines, the raw-key table, and the
// names inside VP_RAW_KEYS[...] assignments.
const carried = new Set(['vp-prefs.v1']);
const listStart = src.indexOf('["vp-lp.v1", "vp-lp-pos.v1"');
assert.ok(listStart > 0, 'the backup\'s settings list is still in the page');
const listEnd = src.indexOf(']', listStart);
src.slice(listStart, listEnd).replace(/"(vp-[^"]+)"/g, (m, k) => { carried.add(k); });
const rawStart = src.indexOf('var VP_RAW_KEYS = {');
assert.ok(rawStart > 0, 'the raw-key table is still in the page');
src.slice(rawStart, src.indexOf('};', rawStart)).replace(/"(vp-[^"]+)"/g, (m, k) => { carried.add(k); });
src.replace(/VP_RAW_KEYS\[\s*"([^"]+)"\s*\]/g, (m, k) => { carried.add(k); });
src.replace(/data\.settings\[\s*"([^"]+)"\s*\]/g, (m, k) => { carried.add(k); });

const vpWritten = [...written].filter((k) => k.indexOf('vp-') === 0).sort();
assert.ok(vpWritten.length > 40, 'the source writes a real set of stores (' + vpWritten.length + ')');

const unclassified = vpWritten.filter((k) => !carried.has(k) && !DEVICE_ONLY[k] && !CARRIED_AS[k]);
assert.deepEqual(unclassified, [], 'every store is either carried by the backup or listed as device-only');

const stale = Object.keys(DEVICE_ONLY).filter((k) => carried.has(k) || vpWritten.indexOf(k) < 0);
assert.deepEqual(stale, [], 'every device-only entry is a store the app still writes and the backup still leaves out');
const staleAlias = Object.keys(CARRIED_AS).filter((k) => vpWritten.indexOf(k) < 0);
assert.deepEqual(staleAlias, [], 'every carried-as entry is a store the app still writes');

console.log('PASS ' + vpWritten.length + ' stores written, ' + Object.keys(DEVICE_ONLY).length
  + ' device-only with a reason, the rest carried by the backup');
