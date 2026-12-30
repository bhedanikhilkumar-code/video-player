const assert=require('node:assert/strict');
// Round 9791 (worker 5): the shortcut sheet is a promise, and nobody had checked the promises.
//
// The sheet (#scHelpOverlay, built by cloning #scBox ul) documents 36+ rows. Every row a page with no
// media can answer was driven and matches its sentence: ? opens and closes the list, / lands in the
// library search, Ctrl+K opens the finder, D moves data-theme light<->dark and writes prefs.theme.
// This test drives the rows that need something loaded, and pins each sentence to the behaviour so the
// list cannot drift away from the app without a red test.
//
// It runs on a 200-second source on purpose. A 30-second clip cannot tell "+30 seconds" apart from
// "jump to the end": at 15s both land on the duration, which is how a wrong row would pass a careless
// check. Measured before this was written (chrome, one page, nothing else running): ] +30, [ -30,
// PageDown +60, PageUp -60, Right +10, Left -10, L +10, J -10, 0/2/5/9 -> 0/20/50/90%, Home -> 0,
// End -> the end, Space and K toggle play/pause, Up/Down and =/- move the volume by 0.05, M toggles mute.
//
// Two things this test has to do that a sweep usually forgets, both learned the hard way:
//   - blur before every key press. A sweep that presses / first leaves focus in the library search box,
//     and the app then correctly ignores every letter key after it, which reads exactly like a dead key.
//     (D was reported dead that way before it was measured properly.)
//   - assert the premise before the effect: a source really is loaded, the sheet really did open.
//
// The ? row is the one with a priority rule, and the list documents it in a neighbouring row (sc45:
// "? with a file open: next sound preset"). This test pins that too: with no file, ? opens the list;
// with a file open and paused, ? moves the preset and the list stays closed.
require('./round538-harness.cjs')(async({p,errors})=>{
const sheetOpen=()=>p.evaluate(()=>{const o=document.getElementById('scHelpOverlay');return !!(o&&o.getClientRects().length);});
const blur=()=>p.evaluate(()=>{if(document.activeElement&&document.activeElement.blur)document.activeElement.blur();});

// --- no file open: ? opens the list, and the list is the one this test checks the rest of the rows against
await blur();
await p.keyboard.press('Shift+Slash');
await p.waitForFunction(()=>{const o=document.getElementById('scHelpOverlay');return !!(o&&o.getClientRects().length);},null,{timeout:15000});
const rows=await p.evaluate(()=>Array.from(document.querySelectorAll('#scHelpOverlay .sc-help-list li')).map(n=>n.textContent.replace(/\s+/g,' ').trim()));
assert.ok(rows.length>=30,'premise: the sheet opened with its rows ('+rows.length+')');
const documented=(needle)=>rows.some(r=>r.toLowerCase().includes(needle.toLowerCase()));
for(const needle of ['show or hide this list','next sound preset','back / forward 10 seconds','back / forward 30 seconds','back / forward 1 minute','volume up / down','mute','Home / End: jump to the start']){
  assert.ok(documented(needle),'premise: the sheet documents "'+needle+'"');
}
await blur();
await p.keyboard.press('Shift+Slash');
await p.waitForTimeout(500);
assert.equal(await sheetOpen(),false,'with no file open, a second ? closes the list');

// --- the source the rest of the rows need: 200 seconds of silence, built here so the test needs no fixture file
const RATE=8000,SECONDS=200;
const data=Buffer.alloc(RATE*SECONDS,128);
const head=Buffer.alloc(44);
head.write('RIFF',0);head.writeUInt32LE(36+data.length,4);head.write('WAVE',8);head.write('fmt ',12);
head.writeUInt32LE(16,16);head.writeUInt16LE(1,20);head.writeUInt16LE(1,22);head.writeUInt32LE(RATE,24);
head.writeUInt32LE(RATE,28);head.writeUInt16LE(1,32);head.writeUInt16LE(8,34);head.write('data',36);
head.writeUInt32LE(data.length,40);
await p.locator('#lpFile').setInputFiles({name:'documented-shortcuts-200s.wav',mimeType:'audio/wav',buffer:Buffer.concat([head,data])});
await p.waitForFunction(()=>window.lpVideo&&lpVideo.readyState>=2&&lpVideo.duration>190,null,{timeout:60000});
const DUR=await p.evaluate(()=>lpVideo.duration);
assert.ok(DUR>190,'premise: a long source is loaded, so +30 and +60 can be told apart from the ends');

// --- ? with a file open is the player's key, as the list says in its own row, and the list stays shut
await p.evaluate(()=>lpVideo.pause());
await blur();
await p.keyboard.press('Shift+Slash');
await p.waitForTimeout(800);
const presetToast=await p.evaluate(()=>{const t=document.getElementById('vpToast');return t?t.textContent.trim():'';});
assert.ok(/Flat|Bass boost|Vocal|Treble boost/.test(presetToast),'with a file open, ? moves the sound preset as sc45 says; the toast said "'+presetToast+'"');
assert.equal(await sheetOpen(),false,'and it does not cover the screen with the list at the same time');

const state=()=>p.evaluate(()=>({t:+lpVideo.currentTime.toFixed(2),paused:lpVideo.paused,vol:+lpVideo.volume.toFixed(3),muted:lpVideo.muted,dur:lpVideo.duration}));
const seek=async t=>{await p.evaluate(t=>{if(document.activeElement&&document.activeElement.blur)document.activeElement.blur();lpVideo.pause();lpVideo.currentTime=t;},t);await p.waitForTimeout(250);};
const press=async(k,ms)=>{await blur();await p.keyboard.press(k);await p.waitForTimeout(ms||350);};

// --- the seek rows, each from 100s so a clamp to either end cannot imitate the documented step
const seeks=[['BracketRight',30,']'],['BracketLeft',-30,'['],['PageDown',60,'PageDown'],['PageUp',-60,'PageUp'],['KeyL',10,'L'],['KeyJ',-10,'J']];
for(const [key,delta,label] of seeks){
  await seek(100);
  const before=(await state()).t;
  await press(key);
  const after=(await state()).t;
  assert.ok(Math.abs((after-before)-delta)<0.6,'the sheet says '+label+' moves '+delta+'s; measured '+(after-before).toFixed(2)+'s from '+before+'s');
}

// --- Left and Right follow "your seek step", which the list names as 5, 10, 15 or 30 seconds, so the
// row is checked as "the two keys move by the same step, and that step is one the list allows", not as
// a hardcoded 10 - the step is a setting a person can change.
await seek(100);
const stepBefore=(await state()).t;
await press('ArrowRight');
const stepRight=+((await state()).t-stepBefore).toFixed(2);
await seek(100);
const leftFrom=(await state()).t;
await press('ArrowLeft');
const stepLeft=+((await state()).t-leftFrom).toFixed(2);
assert.ok([5,10,15,30].includes(Math.round(Math.abs(stepRight))),'Right moves by the seek step, which the list names as 5, 10, 15 or 30 seconds; measured '+stepRight);
assert.equal(Math.abs(Math.round(stepLeft)),Math.abs(Math.round(stepRight)),'Left moves back by the same step Right moves forward ('+stepLeft+' vs '+stepRight+')');

// --- Shift + Left / Right: 1 second
await seek(100);await press('Shift+ArrowRight');
const oneFwd=+((await state()).t-100).toFixed(2);
assert.ok(Math.abs(oneFwd-1)<0.35,'Shift+Right should move 1 second; measured '+oneFwd);
await seek(100);await press('Shift+ArrowLeft');
const oneBack=+((await state()).t-100).toFixed(2);
assert.ok(Math.abs(oneBack+1)<0.35,'Shift+Left should move back 1 second; measured '+oneBack);

// --- the digits jump to a fraction of the source
for(const [key,pct] of [['Digit0',0],['Digit2',20],['Digit5',50],['Digit9',90]]){
  await seek(3);
  await press(key,500);
  const t=(await state()).t;
  assert.ok(Math.abs(t-DUR*pct/100)<DUR*0.02,key+' should land at '+pct+'% ('+(DUR*pct/100).toFixed(1)+'s); measured '+t+'s');
}

// --- Home and End
await seek(150);await press('Home',500);
const homeT=(await state()).t;
assert.ok(homeT<1,'Home goes to the start; measured '+homeT);
await seek(150);await press('End',800);
const endT=(await state()).t;
assert.ok(endT>DUR-2&&endT<=DUR,'End goes to a second before the end; measured '+endT+' of '+DUR);

// --- play and pause, from both documented keys
for(const [key,label] of [['Space','Space'],['KeyK','K']]){
  await seek(5);
  assert.equal((await state()).paused,true,'premise: paused before '+label);
  await press(key,600);
  assert.equal((await state()).paused,false,label+' should start playback');
  await press(key,600);
  assert.equal((await state()).paused,true,label+' should stop it again');
}

// --- volume, both documented pairs, from a known level
for(const [key,delta,label] of [['ArrowUp',0.05,'Up'],['ArrowDown',-0.05,'Down'],['Equal',0.05,'='],['Minus',-0.05,'-']]){
  await p.evaluate(()=>{if(document.activeElement&&document.activeElement.blur)document.activeElement.blur();lpVideo.muted=false;lpVideo.volume=0.5;});
  await p.waitForTimeout(150);
  await press(key);
  const v=(await state()).vol;
  assert.ok(Math.abs(v-(0.5+delta))<0.02,label+' should move the volume by '+delta+'; measured '+(v-0.5).toFixed(3));
}

// --- mute
await p.evaluate(()=>{lpVideo.muted=false;});
await press('KeyM');
assert.equal((await state()).muted,true,'M should mute');
await press('KeyM');
assert.equal((await state()).muted,false,'M should unmute');

console.log('PASS round 9791: the sheet documents '+rows.length+' rows; the seek rows (] [ PageUp/PageDown Right/Left J/L), the digit rows, Home/End, Space/K, Up/Down/=/-, M and the ? priority rule all match their sentences on a 200s source');
});
