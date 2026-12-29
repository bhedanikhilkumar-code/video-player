const {chromium}=require('playwright'),http=require('http'),fs=require('fs'),path=require('path'),os=require('os'),cp=require('child_process');
module.exports=async function run(test){
 let origin=process.env.VP_TEST_ORIGIN||'http://localhost:8443';const root=path.resolve(__dirname,'..'),dir=fs.mkdtempSync(path.join(os.tmpdir(),'vp445-')),demo=path.join(dir,'demo.mp4');
 cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=640x360:rate=12','-f','lavfi','-i','sine=frequency=440','-t','35','-c:v','libx264','-preset','ultrafast','-crf','36','-c:a','aac','-y',demo]);
 const bytes=fs.readFileSync(demo),files=['Opening.mp4','Middle.mp4','Finale.mp4','Encore.mp4'].map(name=>({name,mimeType:'video/mp4',buffer:bytes}));
 const s=http.createServer((q,r)=>{try{let f=path.join(root,new URL(q.url,'http://local').pathname.replace(/^\//,'')||'index.html');r.setHeader('Content-Type',f.endsWith('.html')?'text/html':f.endsWith('.js')?'application/javascript':'application/octet-stream');r.end(fs.readFileSync(f));}catch{r.writeHead(404);r.end();}});
 await new Promise(function(res,rej){function bad(e){if(e&&e.code==='EADDRINUSE'){s.removeListener('error',bad);s.listen(0,res);}else{rej(e);}}s.once('error',bad);s.listen(8443,function(){s.removeListener('error',bad);res();});});origin='http://localhost:'+s.address().port;let b;
 let shared=false;
 const getBrowser=async()=>{
  // Round 14956 (worker 8): one browser per run, shared by the guards of that run - a guard spends 1.16 s of its
  // 12 s floor launching its own chrome. Every test still gets its own context below, so the page and the storage are
  // as fresh as they were; only the process is shared. Closing a connected browser disconnects it and leaves the
  // shared server running, so the finally below still closes b - not closing it kept this process alive. If the broker cannot be reached the guard launches its own
  // browser exactly as it did before, so this can never turn a guard red on its own account.
  const state=process.env.VP_HARNESS_BROKER||path.join(os.tmpdir(),'vp-harness-broker-'+(process.getuid?process.getuid():'u')+'.json');
  const connect=async()=>{try{const j=JSON.parse(fs.readFileSync(state,'utf8'));if(!j||!j.wsEndpoint)return null;
    const bb=await chromium.connect(j.wsEndpoint);shared=true;try{fs.utimesSync(state,new Date(),new Date());}catch(e){}return bb;}catch(e){return null;}};
  const already=await connect();if(already)return already;
  try{const cp=require('child_process');
    cp.spawn(process.execPath,[path.join(__dirname,'harness-browser-broker.cjs')],{detached:true,stdio:'ignore',env:process.env}).unref();
  }catch(e){}
  for(let i=0;i<100;i++){const bb=await connect();if(bb)return bb;await new Promise(r=>setTimeout(r,100));}
  return chromium.launch({executablePath:'/usr/bin/google-chrome',headless:true,args:['--no-sandbox']});
 };
 try{b=await getBrowser();let c=await b.newContext({serviceWorkers:'block'}),p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(10000);
 // Navigation gets its own budget: three browsers at once push a first paint past the ten-second default above, and a
 // guard that cannot reach the page is not a guard that found anything. Actions keep the tight default.
 const nav=p.goto.bind(p),rel=p.reload.bind(p);
 p.goto=(u,o)=>nav(u,{waitUntil:'domcontentloaded',timeout:60000,...(o||{})}).catch(e=>{throw new Error('the page did not load within its own budget: '+String((e&&e.message)||e).split('\n')[0]);});
 p.reload=(o)=>rel({waitUntil:'domcontentloaded',timeout:60000,...(o||{})}).catch(e=>{throw new Error('the page did not reload within its own budget: '+String((e&&e.message)||e).split('\n')[0]);});
 await c.route('**/*',r=>r.request().url().includes('youtube-nocookie.com/embed/')?r.fulfill({contentType:'text/html',body:'<!doctype html><title>Component video frame</title>'}):r.request().url().startsWith(origin)?r.continue():r.abort());
 await c.addInitScript(()=>{if(!['localhost','vp-player.pages.dev'].includes(location.hostname))return;localStorage.setItem('vp-tour.v1','1');if(!localStorage.getItem('vp-prefs.v1'))localStorage.setItem('vp-prefs.v1',JSON.stringify({lang:'en',langPick360:true,lowFxHinted:true}));});
 const boot=async()=>{await p.goto(origin+'/?cb=445-test');await p.waitForFunction(()=>window.__vpMainOk325&&window.__vpLocalQueue443);await p.waitForTimeout(400);};
 const pick=async(items=files)=>{await p.locator('#lpFile').setInputFiles(items);await p.waitForFunction(()=>document.querySelector('#lpVideo').readyState>=2);};
 await boot();await test({p,c,b,files,bytes,boot,pick,errors,origin});require('node:assert/strict').deepEqual(errors,[]);
 }finally{if(b)await b.close();s.close();fs.rmSync(dir,{recursive:true,force:true});}
};
