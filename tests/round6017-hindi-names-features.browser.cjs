// Round 6017 fix (w2): four more translated strings named an English feature instead of the name
// the reader sees - "Pick for me", "Watch map", and the Gujarati side of the QR lines and the
// decode message. A Hindi or Gujarati reader was told to look for words that are not on the page.
const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
const T=(k)=>p.evaluate((x)=>window.T(x),k);
const LENGTHS='Lengths are not learned yet - play a saved video once, then Pick for me can fit it to your time.';
const WMAP='Watch map turns on too - it learns the seen parts.';
const QR1='Load a video first, then make its QR code.';
const QR2='QR code for this video at ';
const DEC='Your browser could not decode this video (HTML5 playback error). Reloading the page usually fixes it.';
await p.click('#langBtn');
await p.waitForFunction(()=>document.getElementById('langBtn').getAttribute('aria-busy')==='false',null,{timeout:8000});
await p.waitForTimeout(900);
assert.match(await T(LENGTHS),/मेरे लिए चुनो/,'the Hindi sentence names the chip as it is labelled, got: '+await T(LENGTHS));
assert.ok(!/Pick for me/.test(await T(LENGTHS)),'and no English name is left');
assert.match(await T(WMAP),/वॉच मैप/,'the Hindi watch map line uses the feature name, got: '+await T(WMAP));
await p.click('#langBtn');
await p.waitForFunction(()=>document.getElementById('langBtn').getAttribute('aria-busy')==='false',null,{timeout:8000});
await p.waitForTimeout(900);
assert.match(await T(LENGTHS),/મારા માટે પસંદ કરો/,'the Gujarati sentence too, got: '+await T(LENGTHS));
assert.match(await T(WMAP),/વૉચ મૅપ/,'and the Gujarati watch map line, got: '+await T(WMAP));
assert.match(await T(QR1),/QR કોડ/,'the Gujarati QR line says કોડ, got: '+await T(QR1));
assert.match(await T(QR2),/QR કોડ/,'and so does the second one, got: '+await T(QR2));
assert.match(await T(DEC),/પ્લેબેક ભૂલ/,'and the decode message is Gujarati, got: '+await T(DEC));
assert.deepEqual(errors,[]);console.log('PASS the feature names match what the reader sees');});
