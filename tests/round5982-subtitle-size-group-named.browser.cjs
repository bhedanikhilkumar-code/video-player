// Round 5982 fix (w2): the three subtitle size chips sat in a plain row with the words "Subtitle size"
// above them, so a screen reader read "Small", "Medium", "Large" with nothing saying what they size.
// The row is a named group now, and the name is the label above it - which is already translated, so
// the name follows the language without a second string.
const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
await p.evaluate(()=>{document.getElementById('controls').hidden=false;});
const group=()=>p.evaluate(()=>{const g=document.getElementById('lpSubSizes');const id=g.getAttribute('aria-labelledby');const l=id?document.getElementById(id):null;return {role:g.getAttribute('role'),labelledby:id,name:l?l.textContent.trim():null,chips:g.children.length};});
const en=await group();
assert.equal(en.role,'group','the size chips are a group, got: '+JSON.stringify(en));
assert.equal(en.labelledby,'lpSubSizeLab','the group is named by the Subtitle size label');
assert.equal(en.name,'Subtitle size','the name reads "Subtitle size", got: '+en.name);
assert.equal(en.chips,3,'all three size chips are in the group');
await p.click('#langBtn');
await p.waitForFunction(()=>document.getElementById('langBtn').getAttribute('aria-busy')==='false',null,{timeout:20000});
await p.waitForTimeout(900);
const hi=await group();
assert.match(String(hi.name),/सबटाइटल का आकार/,'the group name is translated with the label, got: '+hi.name);
assert.equal(hi.role,'group','the group survives a language switch');
assert.deepEqual(errors,[]);console.log('PASS the subtitle size chips are a named group in both languages');});
