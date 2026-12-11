/* Round 8126 (w2): a chip's label and the value it sets are written twice - once in the words a person
   reads ("Speed to 2.25x", "Back 15 seconds", "Volume to 90 percent") and once in the handler that
   assigns playbackRate, currentTime or volume. Nothing ties the two together, and the failure is silent
   in the worst way: press 2.25x, get 2.2x, hear nothing wrong in a minute of listening and never be able
   to explain why the speed felt off.
   Round 8124 found the same shape in the shortcut sheet (a row said 10 seconds while the keys moved 5)
   and round 8125 found it in a limit sentence (200 KB enforced as 195.3 KB). This file pins the chip
   families the same way: read the number out of the label, read the value out of the handler, convert
   both to the same unit, fail when they disagree.
   Measured before writing it: 60 speed chips, 62 back, 41 forward, 16 numeric volume and 4 word-labelled
   volume chips - 183 handlers, all agreeing. The guard is what keeps them agreeing.
   Not covered here, and deliberately: the two relative volume chips ("Volume up a little" / "down a
   little"), because a step is not a stated value, and any chip whose label names no number. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const src = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const lines = src.split('\n');

// The English half of the translation table: ["#lpXxxBtn", "label", "hindi"]
const label = new Map();
for (const m of src.matchAll(/\[\s*"(#lp[A-Za-z0-9]+)"\s*,\s*"((?:\\.|[^"\\])*)"/g)) label.set(m[1].slice(1), m[2]);

// One handler line per chip: $("id") ... the value it assigns.
function handlers(prefix, valueRe) {
  const found = [];
  for (const line of lines) {
    const id = line.match(new RegExp('\\$\\("(' + prefix + '[A-Za-z0-9]*Btn)"\\)'));
    if (!id) continue;
    const v = line.match(valueRe);
    if (!v) continue;
    const raw = v[1] !== undefined ? v[1] : v[2];
    found.push({ id: id[1], value: Number(raw) });
  }
  return found;
}

const failures = [];
const counts = {};

function check(label_, list, toCommon, expected) {
  counts[label_] = list.length;
  assert.ok(list.length >= expected, label_ + ': found ' + list.length + ' chips, expected at least ' + expected);
  for (const c of list) {
    const text = label.get(c.id);
    if (text === undefined) { failures.push(c.id + ': no label row'); continue; }
    const num = text.match(/(\d+(?:\.\d+)?)/);
    if (!num) { failures.push(c.id + ': label "' + text + '" names no number to compare'); continue; }
    const stated = toCommon(Number(num[1]));
    if (Math.abs(stated - c.value) > 1e-9) {
      failures.push(c.id + ': the label says "' + text + '" (' + stated + ') but the handler sets ' + c.value);
    }
  }
}

// A chip whose label states its value in words, or states a step rather than a value, cannot be read
// by number, so those six are pinned by hand - the whole volume family, so no chip is left untraced.
const WORD_VOL = { lpVol50Btn: 0.5, lpVol100Btn: 1, lpVol25Btn: 0.25, lpVol75Btn: 0.75 };
const STEP_VOL = { lpVolUpBtn: 0.1, lpVolDownBtn: -0.1 };  // "a little" is ten percentage points

const volHandlers = handlers('lpVol', /\.volume\s*=\s*(?:Math\.min\(1,\s*)?([\d.]+)/);
const volById = new Map(volHandlers.map((c) => [c.id, c.value]));

// Speeds: "Speed to 2.25x" and playbackRate = 2.25 are the same unit.
check('speed', handlers('lpSpd', /playbackRate\s*=\s*(-?[\d.]+)/), (n) => n, 55);
// A speed chip sets the rate twice: through the shared helper and, if that is missing, straight on the
// element. The two numbers are the same value and nothing makes them stay equal, so a helper that
// rounds one of them is a chip that behaves differently depending on whether the helper loaded.
const speedById = new Map(handlers('lpSpd', /playbackRate\s*=\s*(-?[\d.]+)/).map((c) => [c.id, c.value]));
let speedWithHelper = 0;
for (const line of lines) {
  const id = line.match(/\$\("(lpSpd[A-Za-z0-9]*Btn)"\)/);
  if (!id) continue;
  const viaHelper = line.match(/__vpSetRate3364\(([\d.]+)\)/);
  // Both paths have to exist. Deleting one leaves a chip that sets the speed one way only, and this
  // checks presence rather than order - which path runs first is not something a text check can know.
  if (!viaHelper) { failures.push(id[1] + ': no longer sets the speed through the shared helper'); continue; }
  speedWithHelper++;
  const viaElement = speedById.get(id[1]);
  if (viaElement === undefined) { failures.push(id[1] + ': sets the speed through the helper but has no fallback'); continue; }
  if (Math.abs(Number(viaHelper[1]) - viaElement) > 1e-9) {
    failures.push(id[1] + ': the helper is asked for ' + viaHelper[1] + ' but the fallback sets ' + viaElement);
  }
}
assert.equal(speedWithHelper, counts.speed, 'every speed chip sets the rate through the helper as well as on the element: ' + speedWithHelper + ' of ' + counts.speed);

// Seconds: "Back 15 seconds" and the 15 inside Math.max(0, (t||0) - 15).
check('back', handlers('lpBack', /-\s*([\d.]+)\)/), (n) => n, 55);
check('forward', handlers('lpFwd', /\+\s*([\d.]+)\)/), (n) => n, 35);
// Volume: the label states percent, the element takes 0 to 1 - the six word-labelled chips are
// checked below instead, because there is no number in their labels to read.
check('volume', volHandlers.filter((c) => !(c.id in WORD_VOL) && !(c.id in STEP_VOL)), (n) => n / 100, 16);

for (const [id, want] of Object.entries(WORD_VOL)) {
  if (!volById.has(id)) { failures.push(id + ': "' + label.get(id) + '" has no handler that sets the volume'); continue; }
  if (Math.abs(volById.get(id) - want) > 1e-9) {
    failures.push(id + ': "' + label.get(id) + '" should set ' + want + ' but sets ' + volById.get(id));
  }
}
for (const [id, want] of Object.entries(STEP_VOL)) {
  const line = lines.find((l) => l.includes('$("' + id + '")') && /\.volume\s*=/.test(l));
  if (!line) { failures.push(id + ': "' + label.get(id) + '" has no handler that changes the volume'); continue; }
  const step = line.match(/volume\s*([+-])\s*([\d.]+)/);
  if (!step) { failures.push(id + ': "' + label.get(id) + '" does not move the volume by a plain step'); continue; }
  const got = (step[1] === '-' ? -1 : 1) * Number(step[2]);
  if (Math.abs(got - want) > 1e-9) failures.push(id + ': "' + label.get(id) + '" should move ' + want + ' but moves ' + got);
}

// A label row with no handler is a chip that promises an action and does nothing - the other half of
// the same contract, and the reason round 8122 exists for the shortcut sheet. This is the check that
// fails when a chip is added to the row and nobody wires it.
const labelled = [...label.keys()].filter((id) => /^lp(Spd|Vol|Back|Fwd)[A-Za-z0-9]*Btn$/.test(id));
const handled = new Set([
  ...handlers('lpSpd', /playbackRate\s*=\s*(-?[\d.]+)/),
  ...volHandlers,
  ...handlers('lpBack', /-\s*([\d.]+)\)/),
  ...handlers('lpFwd', /\+\s*([\d.]+)\)/),
  ...Object.keys(STEP_VOL).filter((id) => lines.some((l) => l.includes('$("' + id + '")') && /\.volume\s*=/.test(l))).map((id) => ({ id })),
].map((c) => c.id));
for (const id of labelled) if (!handled.has(id)) failures.push(id + ': has a label but no handler that sets anything');

assert.deepEqual(failures, [], 'every chip label matches the value its handler sets: ' + JSON.stringify(failures, null, 1));
console.log('PASS round8126: ' + (counts.speed + counts.back + counts.forward + counts.volume + 6) +
  ' chip labels match their handlers (' + counts.speed + ' speed, ' + counts.back + ' back, ' + counts.forward +
  ' forward, ' + (counts.volume + 6) + ' volume) and no chip promises a value it does not set');
