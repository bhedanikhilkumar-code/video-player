// Round 6061 new (w2): the sheet lists every shortcut in a modal and the box that filters it sits in the
// Settings panel behind the sheet, where the modal keeps the focus out - so a reader in the sheet
// had to scan the whole list. The sheet has its own box now, and its list starts whole: opening it
// while the panel's box held a word used to copy that word's hidden rows into the sheet, leaving a
// one-row list with no way to widen it.
const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p,errors})=>{
const open=async()=>{await p.keyboard.press('?');await p.waitForSelector('#scHelpOverlay',{timeout:8000});await p.waitForTimeout(300);};
const close=async()=>{await p.evaluate(()=>{const i=document.getElementById('scSheetFind');if(i){i.value='';i.dispatchEvent(new Event('input',{bubbles:true}));}});await p.keyboard.press('Escape');await p.waitForTimeout(300);};
const rows=()=>p.evaluate(()=>{const l=[...document.querySelectorAll('#scHelpOverlay .sc-help-list li')];return {total:l.length,shown:l.filter(x=>!x.hidden).length,ids:l.filter(x=>!x.hidden).map(x=>(x.textContent.match(/^[^:]+/)||[''])[0].trim()).slice(0,6)};});
// a word in the panel's box first: the sheet must still open on the whole list
await p.evaluate(()=>{document.getElementById('help').classList.remove('sec-collapsed');const i=document.getElementById('scFind');i.value='mute';i.dispatchEvent(new Event('input',{bubbles:true}));});
await open();
const all=await rows();
// Round 3495 follow-up (worker 4): this counted a hard-coded 57 rows, so adding the Alt+Z row to the
// list turned it red on main. It counts the rows the list actually has, so a new shortcut row cannot
// fail a test about the sheet's own filter.
const listed=await p.evaluate(()=>document.querySelectorAll('#scBox ul li').length);
assert.equal(all.total,listed,'the sheet lists every row ('+all.total+' of '+listed+')');
assert.equal(all.shown,listed,'the sheet opens on the whole list, not the panel filter, got '+all.shown+' of '+listed);
assert.equal(await p.evaluate(()=>!!document.querySelector('#scHelpOverlay #scSheetFind')),true,'the sheet has its own find box');
// typing in the sheet's box narrows its list
await p.evaluate(()=>{const i=document.getElementById('scSheetFind');i.value='mute';i.dispatchEvent(new Event('input',{bubbles:true}));});
await p.waitForTimeout(200);
const f=await rows();
assert.ok(f.shown>0&&f.shown<10,'"mute" narrows the sheet to a few rows, got '+f.shown);
// Round 9093: round 9199 gave a single match its own sentence ("Showing one of 64 shortcuts."), so a
// one-row word no longer fits the digit form this line was written against. Both forms count the list.
assert.match(await p.evaluate(()=>document.getElementById('scSheetFindCount').textContent),new RegExp('^Showing (?:\\d+|one) of '+listed+' shortcuts\\.$'),'the count says how many of the '+listed+' are left');
assert.equal(await p.evaluate(()=>document.getElementById('scSheetFindNone').hidden),true,'no empty note while rows match');
// no match says so
await p.evaluate(()=>{const i=document.getElementById('scSheetFind');i.value='zzzz';i.dispatchEvent(new Event('input',{bubbles:true}));});
await p.waitForTimeout(200);
assert.equal((await rows()).shown,0,'no row matches zzzz');
assert.equal(await p.evaluate(()=>document.getElementById('scSheetFindNone').hidden),false,'the sheet says nothing matches');
// Escape clears the word first and leaves the sheet open, a second Escape closes it
await p.evaluate(()=>document.getElementById('scSheetFind').focus());
await p.keyboard.press('Escape');
await p.waitForTimeout(250);
assert.equal(await p.evaluate(()=>document.getElementById('scSheetFind').value),'','Escape clears the word');
assert.equal((await rows()).shown,listed,'and the whole list comes back');
assert.equal(await p.evaluate(()=>!!document.getElementById('scHelpOverlay')),true,'the sheet stays open');
await p.keyboard.press('Escape');
await p.waitForTimeout(250);
assert.equal(await p.evaluate(()=>!!document.getElementById('scHelpOverlay')),false,'an empty box lets Escape close the sheet');
// Tab keeps to the sheet: card -> find box -> Close -> back to the find box
await open();
await p.evaluate(()=>document.querySelector('#scHelpOverlay .sc-help-card').focus());
await p.keyboard.press('Tab');
assert.equal(await p.evaluate(()=>document.activeElement.id),'scSheetFind','Tab reaches the find box');
await p.keyboard.press('Tab');
assert.equal(await p.evaluate(()=>document.activeElement.id),'scHelpClose','Tab then reaches Close');
await p.keyboard.press('Tab');
assert.equal(await p.evaluate(()=>document.getElementById('scHelpOverlay').contains(document.activeElement)),true,'Tab wraps inside the sheet');
// the sheet's own keys still work: typing a letter into the box does not reach the player
await p.evaluate(()=>document.getElementById('scSheetFind').focus());
await p.keyboard.type('m');
await p.waitForTimeout(250);
assert.equal(await p.evaluate(()=>document.getElementById('scSheetFind').value),'m','typing lands in the sheet box');
assert.equal(await p.evaluate(()=>!!document.getElementById('scHelpOverlay')),true,'and the sheet is still open');
await close();
// the box reads in Hindi and in Gujarati
const lang=async()=>{await p.evaluate(()=>document.getElementById('langBtn').click());await p.waitForFunction(()=>document.getElementById('langBtn').getAttribute('aria-busy')==='false',null,{timeout:15000});await p.waitForTimeout(1200);};
await lang();
await open();
assert.equal(await p.evaluate(()=>document.getElementById('scSheetFind').getAttribute('placeholder')),'शॉर्टकट खोजें','the box reads in Hindi');
await p.evaluate(()=>{const i=document.getElementById('scSheetFind');i.value='सेकंड';i.dispatchEvent(new Event('input',{bubbles:true}));});
await p.waitForTimeout(200);
assert.ok((await rows()).shown>0,'a Hindi word finds Hindi rows');
assert.match(await p.evaluate(()=>document.getElementById('scSheetFindCount').textContent),/में से/,'the count reads in Hindi');
await p.evaluate(()=>{document.getElementById('scSheetFind').value='zzzz';document.getElementById('scSheetFind').dispatchEvent(new Event('input',{bubbles:true}));});
await p.waitForTimeout(200);
assert.match(await p.evaluate(()=>document.getElementById('scSheetFindNone').textContent),/कोई शॉर्टकट नहीं/,'the empty note reads in Hindi');
await close();
await lang();
await open();
assert.equal(await p.evaluate(()=>document.getElementById('scSheetFind').getAttribute('placeholder')),'શોર્ટકટ શોધો','the box reads in Gujarati');
assert.deepEqual(errors,[]);console.log('PASS the sheet has its own find box in all three languages and opens on the whole list');});
