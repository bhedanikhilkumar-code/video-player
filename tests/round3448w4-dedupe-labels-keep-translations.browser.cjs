const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
// Round 3448: three translation keys had been merged twice - "More actions", "Total watched" and
// "Activity calendar" - and the Activity calendar pair even disagreed. The repeats are gone; this
// pins the wording each language still gets, so a future cleanup cannot quietly drop a translation.
await p.setViewportSize({width:390,height:844});
await p.waitForTimeout(900);
const read=()=>p.evaluate(()=>{const T=window.T||function(x){return x;};
 return {more:T('More actions'),ac:T('Activity calendar'),tw:T('Total watched')};});
const expect={en:{more:'More actions',ac:'Activity calendar',tw:'Total watched'},
 hi:{more:'और एक्शन',ac:'गतिविधि कैलेंडर',tw:'कुल देखा'},
 gu:{more:'વધુ એક્શન',ac:'પ્રવૃત્તિ કેલેન્ડર',tw:'કુલ જોયું'}};
for (const lang of ['hi','gu','en']) {
  await p.evaluate(l=>window.__vpSetLangOnce(l),lang);
  await p.waitForTimeout(800);
  const got=await read();
  for (const k of ['more','ac','tw']) {
    assert.equal(got[k],expect[lang][k],lang+': '+k+' still reads "'+expect[lang][k]+'" after the dedupe (got "'+got[k]+'")');
  }
}
assert.equal(errors.length,0,'no console errors: '+errors.join(' | '));
console.log('PASS More actions, Activity calendar and Total watched keep their English, Hindi and Gujarati wording');
process.exit(0);});
