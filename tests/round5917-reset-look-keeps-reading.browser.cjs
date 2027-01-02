// "Reset look and feel" promised "every visual effect" back to default, which read as a promise to
// undo the reading and control preferences the chip deliberately keeps. The dialog now names what
// resets and what stays, and the settings it says stay really do stay through the reset.
const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,boot,errors})=>{
 await p.evaluate(()=>{
   // reading and control preferences: subtitle size and position, the cursor, Simple mode, left-handed layout
   var P=window.__vpPrefs;
   P.subSize329=2; P.subTop329=true; P.hideCur286=false; P.simpleMode=true; P.leftHand303=true;
   // appearance: these are what the chip is for
   P.bigText=true; P.theme='light'; P.accent='blue'; P.lowFx=true; P.easyRead=true;
   window.__vpSavePrefs();
 });
 await p.evaluate(()=>document.getElementById('resetLookBtn').click());
 await p.waitForSelector('#vpAskMessage');
 const copy=await p.evaluate(()=>document.getElementById('vpAskMessage').textContent.trim());
 assert.match(copy,/the app's text size/,"the dialog names the app text size it resets");
 assert.match(copy,/Subtitle size and position/,'and names the caption settings it keeps');
 assert.match(copy,/left-handed layout/,'and the control preferences it keeps');
 assert.ok(!/every visual effect/i.test(copy),'and no longer promises every visual effect');
 await p.evaluate(()=>{window.__preReset=1;});
 await p.evaluate(()=>{const b=document.querySelectorAll('#vpAskBg .vp-ask-row button');b[b.length-1].click();});
 await p.waitForFunction(()=>typeof window.__preReset==='undefined', null,{timeout:20000});
 await p.waitForTimeout(600);
 const after=await p.evaluate(()=>{var P=window.__vpPrefs;return {subSize329:P.subSize329,subTop329:P.subTop329,hideCur286:P.hideCur286,simpleMode:P.simpleMode,leftHand303:P.leftHand303,bigText:P.bigText,theme:P.theme,accent:P.accent,lowFx:P.lowFx,easyRead:P.easyRead};});
 assert.equal(after.subSize329,2,'subtitle size stays');
 assert.equal(after.subTop329,true,'subtitles at the top stays');
 assert.equal(after.hideCur286,false,'the cursor choice stays');
 assert.equal(after.simpleMode,true,'Simple mode stays');
 assert.equal(after.leftHand303,true,'left-handed layout stays');
 assert.notEqual(after.bigText,true,'bigger text goes back to default');
 assert.equal(after.theme,'auto','the theme goes back to default');
 assert.equal(after.accent,'default','the accent goes back to default');
 assert.notEqual(after.lowFx,true,'low effects goes back to default');
 assert.notEqual(after.easyRead,true,'easier reading goes back to default');
 assert.deepEqual(errors,[]);
 console.log('PASS Reset look and feel names what it resets and keeps reading and control preferences');
});
