const assert=require('node:assert/strict');
// Round 9060: the Speaker chip treated the picker's two refusals as one. NotFoundError is the person dismissing the
// picker or having no output device at all - a sentence there would scold them for changing their mind, so it stays
// silent. NotAllowedError is the browser blocking what the button promised, and the fix is in the browser's own
// settings, so it now says where to look instead of saying nothing.
// The picker is stubbed to reject with a chosen error name, because that is the state under test: the app's own catch,
// not the browser's picker. The chip needs setSinkId and mediaDevices to exist for the module to build at all, so the
// stub supplies setSinkId where headless Chrome lacks it.
// The sentence names the browser settings rather than the per-site settings on purpose (round 9060, reviewed):
// it is true, and it tells the person the fix is outside the app, which is the whole job. Adding the per-site clause
// would mean new words in both languages for a submenu; add it only if someone is actually led wrong by this.
require('./round538-harness.cjs')(async({p,boot,errors})=>{
  await p.addInitScript(()=>{
    const AC=window.AudioContext||window.webkitAudioContext;
    if(AC&&typeof AC.prototype.setSinkId!=='function')AC.prototype.setSinkId=function(){return Promise.resolve();};
    if(navigator.mediaDevices){
      const reject=function(){return Promise.reject(new DOMException('blocked by test',window.__pick9060||'NotAllowedError'));};
      try{navigator.mediaDevices.selectAudioOutput=reject;}catch(e){try{Object.defineProperty(navigator.mediaDevices,'selectAudioOutput',{value:reject,configurable:true});}catch(e2){}}
    }
  });
  await boot();
  const chip=()=>p.evaluate(()=>{const b=document.getElementById('lpSinkBtn');return b?{hidden:!!b.hidden,text:(b.textContent||'').trim()}:null;});
  const toastText=()=>p.evaluate(()=>(document.getElementById('vpToast')||{}).textContent||'');
  const c=await chip();
  assert.ok(c,'the speaker chip exists');
  assert.equal(c.hidden,false,'the chip is on screen where the picker is available ('+JSON.stringify(c)+')');
  // 1: the browser blocks the picker - the person is told where the fix is.
  await p.evaluate(()=>{window.__pick9060='NotAllowedError';});
  await p.evaluate(()=>document.getElementById('lpSinkBtn').click());
  await p.waitForTimeout(1500);
  const blocked=await toastText();
  assert.match(blocked,/Allow it in the browser settings/,'a blocked picker says where the fix is ('+blocked+')');
  assert.match(blocked,/This tab's sound could not be moved there\./,'and still says what did not happen ('+blocked+')');
  // the same block in Hindi: the row this round added has to reach the screen too.
  const hiRow='इस टैब की आवाज़ वहां नहीं भेजी जा सकी. इसे ब्राउज़र सेटिंग्स में अनुमति दें.';
  await p.locator('#langBtn').click();
  await p.waitForFunction(()=>document.documentElement.lang==='hi'&&document.querySelector('#langBtn').getAttribute('aria-busy')==='false',null,{timeout:15000});
  await p.evaluate(()=>{const t=document.getElementById('vpToast');if(t)t.textContent='';});
  await p.evaluate(()=>document.getElementById('lpSinkBtn').click());
  await p.waitForTimeout(1500);
  const hiToast=await toastText();
  assert.equal(hiToast,hiRow,'in Hindi the blocked picker shows its own row ('+hiToast+')');
  // 2: the person dismissed the picker - nothing is said.
  await p.evaluate(()=>{window.__pick9060='NotFoundError';const t=document.getElementById('vpToast');if(t)t.textContent='';});
  await p.evaluate(()=>document.getElementById('lpSinkBtn').click());
  await p.waitForTimeout(1500);
  const dismissed=await toastText();
  assert.equal(dismissed,'','a dismissed picker or no device says nothing at all ('+dismissed+')');
  console.log('round 9060 ok, console errors:',errors.length);
});
