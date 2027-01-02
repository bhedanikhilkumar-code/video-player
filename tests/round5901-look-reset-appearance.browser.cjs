// "Reset look and feel" promises theme, text size, contrast and every visual effect back to
// default, but three appearance settings added after its list was last revisited survived it:
// Dim watched rows, the idle screen dim and the big lyric line on the video.
const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,boot,errors})=>{
 const prefs=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('vp-prefs.v1')||'{}'));
 await p.evaluate(()=>{const o=JSON.parse(localStorage.getItem('vp-prefs.v1')||'{}');
  o.dimWatched481=true;o.autoDim285=true;o.lyricsBig=true;o.theme='dark';o.reduceMotion=true;
  localStorage.setItem('vp-prefs.v1',JSON.stringify(o));});
 await boot();await p.waitForTimeout(300);
 const before=await prefs();
 ['dimWatched481','autoDim285','lyricsBig','theme','reduceMotion'].forEach(k=>assert.equal(before[k],k==='theme'?'dark':true,'setup: '+k+' is set'));
 await p.evaluate(()=>document.getElementById('resetLookBtn').click());
 await p.waitForSelector('#vpAskBg');
 await p.evaluate(()=>{const b=document.querySelectorAll('#vpAskBg .vp-ask-row .chip');b[b.length-1].click();});
 await p.waitForTimeout(2500);
 await p.waitForFunction(()=>window.__vpMainOk325).catch((e) => { throw new Error('round5901: the page never finished booting after the look reset, so the preferences read below are from a page that had not loaded: ' + e.message); });
 await p.waitForTimeout(500);
 const after=await prefs();
 ['dimWatched481','autoDim285','lyricsBig','theme','reduceMotion'].forEach(k=>assert.equal(after[k],undefined,'the look reset clears '+k));
 assert.deepEqual(errors,[]);
 console.log('PASS reset look and feel clears the three late appearance settings too');
});
