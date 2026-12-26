// Round 8269: a scan, not a one-off - every store Reset all settings clears must be one the backup
// carries.
//
// The app keeps four hand-written lists for a saved store: the backup's export keys, the restore's
// accept list, the storage panel's names and the Reset all settings list. Round 8156 found a store
// missing from all four; round 8212 found seven sort memories missing from the reset list only. Both
// were found by hand, one round at a time. This is the cheap standing check for the direction that
// loses data: a store the reset dialog calls a setting, and a new phone never gets back.
//
// Scope: reset against the export. The restore reads the same structures the export writes, so a
// store in the export has a way home; whether the import reads a field it is given is a different
// check (round 7383's class). The storage panel's names and the reset list's completeness are not
// covered here either - 8212 is the pin for the second.
//
// The exemption corpus is the point of the file: a store exported under another name (settings.prefs,
// chanSpeeds) or a transient value cleared on purpose has to say so here, with its reason, and the
// test fails if an exemption goes stale.
//
// The export side is the union of the arrays the backup and the restore share, which is the point:
// a store carried by any of them has a way home, and only a store in none of them is lost. Dropping
// a key from one array while another still names it is not a failure here by design.
// Mutation check: add a key to the reset list that no export names (vp-notexported8269.v1) and this
// goes red on that key - run on this tree before the push.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const src = require('./page-source.cjs')();

function resetList() {
  let found = new Set();
  const re = /(?:var|const|let)\s+KEYS\s*=\s*\[/g;
  let m;
  while ((m = re.exec(src))) {
    const end = src.indexOf('];', m.index + m[0].length);
    const body = src.slice(m.index + m[0].length, end);
    const keys = new Set((body.match(/"(vp-[A-Za-z0-9._-]+)"/g) || []).map((s) => s.slice(1, -1)));
    if (keys.has('vp-prefs.v1') && keys.has('vp-favsort.v1')) found = keys;
  }
  return found;
}

function exportKeys() {
  const out = new Set();
  const re = /\["vp-lp\.v1"/g;
  let m;
  while ((m = re.exec(src))) {
    const end = src.indexOf(']', m.index);
    const body = src.slice(m.index, end);
    const keys = (body.match(/"(vp-[A-Za-z0-9._-]+)"/g) || []).map((s) => s.slice(1, -1));
    if (keys.length > 20) keys.forEach((k) => out.add(k));
  }
  // Round 13090: a store the backup carries under its own name inside settings instead of in one of the shared
  // arrays - data.settings["vp-hot288.v1"] = ... on the way out, and the restore reads settings back by the same key.
  // It went unseen here because the shared arrays were the only place this looked.
  const re2 = /\.settings\[\s*"(vp-[A-Za-z0-9._-]+)"\s*\]\s*=/g;
  let m2;
  while ((m2 = re2.exec(src))) out.add(m2[1]);
  return out;
}

function rawKeys() {
  const out = new Set();
  // the object literal: "vp-x": /^...$/
  (src.match(/"(vp-[A-Za-z0-9._-]+)"\s*:\s*\/\^/g) || []).forEach((s) => out.add(s.slice(1, s.indexOf('"', 1))));
  // and the stores added to it afterwards: VP_RAW_KEYS["vp-x"] = /^...$/
  const re = /VP_RAW_KEYS\[\s*"(vp-[A-Za-z0-9._-]+)"\s*\]\s*=/g;
  let m;
  while ((m = re.exec(src))) out.add(m[1]);
  return out;
}

// Stores the export carries under a name of their own, or values the reset clears on purpose.
const EXPORTED_ELSEWHERE = {
  'vp-prefs.v1': 'exported whole as settings.prefs (vpBuildBackup282)',
  'vp-queue-modes.v1': 'exported as settings.queueModes',
  'vp-vmem.v1': 'exported as settings.vmem',
  'vp-chanspeed.v1': 'exported as chanSpeeds',
  'vp-chanqual.v1': 'exported as chanQuals',
  'vp-chanvol.v1': 'exported as chanVols',
  'vp-chancc.v1': 'exported as chanCcs',
  'vp-sleep-end.v1': 'a running sleep timer\'s end time, cleared on reset and deliberately not restored',
  'vp-dl-url': 'the last download link, cleared on reset and deliberately not restored',
  'vp-breakwatch.v1': 'the watching counted since the last break in this sitting, cleared on reset and deliberately not restored - it is a count for this device, not data to carry',
  'vp-dl-caps': 'whether the download cap is on for this device, cleared on reset and deliberately not restored - a per-device switch, the same way vp-dl-url is',
  'vp-dl-task.v1': 'the download task in flight, cleared on reset and deliberately not restored - work in progress is not a setting and has nothing to restore',
  // Round 14545 (w3-storage): the daily pick (round 14491) is stamped with the day it was chosen on, so a copy inside a backup
  // from another day would restore a pick that no longer applies - cleared on reset and deliberately not restored.
  'vp-dp.v1': 'the daily pick\'s offset for today, stamped with the day it was chosen on - a restored copy from another day says nothing',
};

const reset = resetList();
const exported = new Set([...exportKeys(), ...rawKeys()]);
assert.ok(reset.size > 60, 'the reset list was found (' + reset.size + ' keys)');
assert.ok(exported.size > 60, 'the export lists were found (' + exported.size + ' keys)');

const lost = [...reset].filter((k) => !exported.has(k) && !(k in EXPORTED_ELSEWHERE)).sort();
assert.deepEqual(lost, [], 'Reset all settings clears stores a restore cannot bring back: ' + lost.join(', '));

const stale = Object.keys(EXPORTED_ELSEWHERE).filter((k) => !reset.has(k) || exported.has(k)).sort();
assert.deepEqual(stale, [], 'exemptions that no longer apply (drop them from EXPORTED_ELSEWHERE): ' + stale.join(', '));

console.log('PASS all ' + reset.size + ' stores Reset all settings clears are carried by the backup (' +
  Object.keys(EXPORTED_ELSEWHERE).length + ' by another name, each with its reason)');
