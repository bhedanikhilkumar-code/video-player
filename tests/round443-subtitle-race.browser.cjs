const __vpListenAuto=(srv,port)=>new Promise((res,rej)=>{const bad=e=>{if(e&&e.code==='EADDRINUSE'){srv.removeListener('error',bad);srv.listen(0,'127.0.0.1',res);}else rej(e);};srv.once('error',bad);srv.listen(port,'127.0.0.1',()=>{srv.removeListener('error',bad);res();});});
const {chromium}=require('playwright'),http=require('http'),fs=require('fs'),path=require('path'),assert=require('node:assert/strict');
let origin=process.env.VP_TEST_ORIGIN||'';
const root=path.resolve(__dirname,'..'),wav=Buffer.alloc(44+8000*24);wav.write('RIFF');wav.writeUInt32LE(wav.length-8,4);wav.write('WAVEfmt ',8);wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22);wav.writeUInt32LE(8000,24);wav.writeUInt32LE(16000,28);wav.writeUInt16LE(2,32);wav.writeUInt16LE(16,34);wav.write('data',36);wav.writeUInt32LE(wav.length-44,40);
const files=['First.wav','Second.wav'].map(name=>({name,mimeType:'audio/wav',buffer:wav}));
const s=http.createServer((q,r)=>{try{const f=path.join(root,new URL(q.url,'http://local').pathname.replace(/^\//,'')||'index.html');r.setHeader('Content-Type',f.endsWith('.html')?'text/html':f.endsWith('.js')?'application/javascript':'application/octet-stream');r.end(fs.readFileSync(f));}catch{r.writeHead(404);r.end();}});
(async()=>{await __vpListenAuto(s,8443);origin=origin||('http://localhost:'+s.address().port);const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',headless:true,args:['--no-sandbox']});try{const c=await b.newContext({serviceWorkers:'block'}),p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));await c.route('**/*',r=>r.request().url().startsWith(origin)?r.continue():r.abort());p.setDefaultTimeout(7000);await c.addInitScript(()=>{localStorage.setItem('vp-tour.v1','1');localStorage.setItem('vp-prefs.v1',JSON.stringify({lang:'en',langPick360:true,lowFxHinted:true}));window._subReads443=[];window.FileReader=class {constructor(){this.readyState=0;}readAsArrayBuffer(f){this.readyState=1;this.name=f.name;window._subReads443.push(this);}abort(){this.readyState=2;}};window._handlers443={};navigator.mediaSession.setActionHandler=(n,f)=>window._handlers443[n]=f;});await p.goto(origin+'/?cb=443-regression');await p.waitForFunction(()=>window.__vpMainOk325);await p.locator('#lpFile').setInputFiles(files);await p.waitForFunction(()=>document.querySelector('#lpVideo').readyState>=2);await p.locator('#lpVideo').evaluate(async v=>{await v.play();v.pause();});

const pick=async name=>{await p.locator('#lpSubFile').setInputFiles({name,mimeType:'text/plain',buffer:Buffer.from('1\n00:00:00,000 --> 00:00:10,000\nCaption\n')});};
const finish=async(name,error=false)=>p.evaluate(({name,error})=>{const r=window._subReads443.find(x=>x.name===name);r.readyState=2;if(error){r.onerror();return;}r.result=new TextEncoder().encode('1\n00:00:00,000 --> 00:00:10,000\nCaption\n').buffer;r.onload();},{name,error});
await pick('Slow.srt');await pick('Newest.srt');await finish('Newest.srt');assert.match(await p.locator('#lpSubMsg').textContent(),/Newest/);await finish('Slow.srt');console.log('Caption after stale read:',await p.locator('#lpSubMsg').textContent());assert.match(await p.locator('#lpSubMsg').textContent(),/Newest/);
// Round 5957: "Subtitles off" is a toggle now, not a discard. It hides the loaded track and the same
// chip reads "Subtitles on"; the file stays loaded, so nobody has to pick it again. A read that is
// still pending cannot be cancelled from the chip any more (it is hidden until a track exists); a
// second pick or closing the player still discards it, which the two checks below cover.
await pick('Toggle.srt');await finish('Toggle.srt');assert.equal(await p.locator('#lpVideo track').count(),1);
await p.locator('#lpSubOff').click();assert.equal(await p.locator('#lpVideo track').count(),1,'the loaded file stays after Subtitles off');
assert.equal(await p.evaluate(()=>document.querySelector('#lpVideo track').track.mode),'hidden','the track is hidden, not removed');
assert.equal((await p.locator('#lpSubOff').textContent()).trim(),'Subtitles: off','the chip names the state it is now in');
// Round ROUNDNUM (w22): the note under the chip is copy, and copy moves. Round 5957 made "Subtitles off" a toggle that keeps the
// file loaded, and the note now says the captions are off and names the way back ("Captions are off. The Subtitles chip turns
// them back on."). The word "turned off" went out with the discard this guard was written against. What this check is for is
// that the note speaks about the OFF state after the chip is pressed, so it is asserted on the state it names and on the file
// that stayed loaded, not on the sentence that carries them.
const offNote=await p.locator('#lpSubMsg').textContent();
assert.match(offNote,/Toggle/,'the note still names the file that stayed loaded');
assert.match(offNote,/\boff\b/i,'and it says the captions are off, not that a track just loaded');
await p.locator('#lpSubOff').click();assert.equal(await p.evaluate(()=>document.querySelector('#lpVideo track').track.mode),'showing','the second tap brings the same file back');
assert.equal((await p.locator('#lpSubOff').textContent()).trim(),'Subtitles: on');
// Both stale success and stale failure are ignored after selecting a different file. The note is not empty in either case
// any more - a source with no subtitles carries the standing hint, and the closed player clears the line - so the check is the
// one it was always making: the discarded file is not spoken about.
await pick('Old-source.srt');await p.locator('#lpFile').setInputFiles(files.slice(1));await finish('Old-source.srt',true);
const afterSwitch=await p.locator('#lpSubMsg').textContent();assert.ok(!afterSwitch.includes('Old-source'),'the stale failure is not reported: '+afterSwitch);
await pick('Before-close.srt');await p.locator('#lpClose').click();await finish('Before-close.srt');assert.equal(await p.locator('#lpVideo track').count(),0);
const afterClose=await p.locator('#lpSubMsg').textContent();assert.ok(!afterClose.includes('Before-close'),'the stale success after Close is not reported: '+afterClose);assert.deepEqual(errors,[]);console.log('PASS: latest local subtitle pick wins, Off toggles the loaded track, and source-switch/Close discard stale success and failure callbacks.');
}finally{await b.close();s.close();}})().catch(e=>{console.error(e);s.close();process.exitCode=1;});
