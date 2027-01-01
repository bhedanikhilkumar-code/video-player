const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');const h=require('./page-source.cjs')();
let yt=0,local=0,reference=0,covered=false;const frame={},v={src:'blob:a',currentSrc:'blob:a',hidden:false,paused:true,ended:false,play(){local++;return Promise.resolve();}};
const ref={src:'blob:reference',currentSrc:'blob:reference',hidden:false,paused:true,ended:false,play(){reference++;return Promise.resolve();}},card={open:true};
const c=vm.createContext({window:{},$:id=>id==='lpVideo'?v:id==='lcVideo445'?ref:id==='localCompare445'?card:null,referenceResumeGeneration446:0,iframe:frame,curId:'a',playing:true,ready:true,playbackCovered345:()=>covered,send:()=>yt++,sleepPaused:false});
let i=h.indexOf('  window.__vpCapturePlayback346 ='),end=h.indexOf('  TR_MSG["Focus resumes',i);vm.runInContext(h.slice(i,end),c);
let snapshot=c.window.__vpCapturePlayback346();assert.equal(snapshot.local,null);c.window.__vpResumePlayback346(snapshot);assert.equal(yt,1);assert.equal(local,0);
// Round NUMBER: the fragment reads sleepPaused, one of the IIFE's own locals, so the context supplies it - and with it supplied
// the exclusion the line above describes is covered for the first time: a video the sleep timer stopped is not resumed by a
// focus return. Without the local the slice threw before reaching any of this.
c.sleepPaused=true;c.window.__vpResumePlayback346(snapshot);assert.equal(yt,1,'a sleep-stopped source is not resumed');c.sleepPaused=false;
c.playing=false;v.paused=false;snapshot=c.window.__vpCapturePlayback346();v.paused=true;c.window.__vpResumePlayback346(snapshot);assert.equal(local,1);assert.equal(yt,1);
v.currentSrc='blob:replacement';c.window.__vpResumePlayback346(snapshot);assert.equal(local,1);v.currentSrc='blob:a';covered=true;c.window.__vpResumePlayback346(snapshot);assert.equal(local,1);covered=false;
c.playing=true;snapshot=c.window.__vpCapturePlayback346();c.iframe={};c.window.__vpResumePlayback346(snapshot);assert.equal(yt,1);
c.playing=false;v.paused=true;ref.paused=false;snapshot=c.window.__vpCapturePlayback346();ref.paused=true;c.window.__vpResumePlayback346(snapshot);assert.equal(reference,1);assert.equal(local,1);
c.referenceResumeGeneration446++;c.window.__vpResumePlayback346(snapshot);assert.equal(reference,1);c.referenceResumeGeneration446--;ref.currentSrc='blob:new-reference';c.window.__vpResumePlayback346(snapshot);assert.equal(reference,1);ref.currentSrc='blob:reference';card.open=false;c.window.__vpResumePlayback346(snapshot);assert.equal(reference,1);
console.log('Round 346 resume identity, originally-paused exclusion and privacy-cover checks passed, including reference source/generation/card guards.');
