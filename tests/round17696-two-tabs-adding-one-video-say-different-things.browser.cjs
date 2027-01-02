/* Round 17696 (w3-storage): two tabs adding the same video at the same moment must not both claim they added it. The row
   carries a write token (round 16625) and each tab re-reads the store 120 ms after its own write, so exactly one says
   "Added 1 video to the queue." and the other says "Already in the queue - nothing new was added.", over one row.
   Measured at 390x844 on the tip with both presses in the same tick, three times over: the pair was always one Added and
   one Already, and the queue held exactly one row each time. This pins that pair, because a change to the write could put
   two "Added" lines over one row. */
const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright');
const root=process.cwd();
(async()=>{
  const srv=http.createServer((q,r)=>{try{const f=path.join(root,new URL(q.url,'http://l').pathname.replace(/^\//,'')||'index.html');r.setHeader('Content-Type',f.endsWith('.html')?'text/html':'application/octet-stream');r.end(fs.readFileSync(f));}catch(e){r.writeHead(404);r.end();}});
  const origin=await new Promise((res,rej)=>{srv.once('error',rej);srv.listen(0,'127.0.0.1',()=>res('http://127.0.0.1:'+srv.address().port));});
  const br=await chromium.launch({executablePath:'/usr/bin/google-chrome',headless:true,args:['--no-sandbox','--disable-gpu']});
  const ctx=await br.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});
  await ctx.route('**/*',(r)=>(r.request().url().startsWith(origin)?r.continue():r.abort()));
  const open=async(first)=>{const p=await ctx.newPage();p.setDefaultTimeout(25000);
    await p.goto(origin+'/',{waitUntil:'domcontentloaded'});
    await p.waitForFunction(()=>window.__vpMainOk325,null,{timeout:60000});
    if(first){await p.evaluate(()=>{localStorage.clear();localStorage.setItem('vp-tour.v1','1');
      localStorage.setItem('vp-prefs.v1',JSON.stringify({lang:'en',langPick360:true,lowFxHinted:true}));
      localStorage.setItem('vp-library.v1',JSON.stringify({queue:[],favs:[{id:'vid00000002',title:'Fav One',t:2}],later:[],hist:[],pls:[]}));});
      await p.reload({waitUntil:'load'});await p.waitForFunction(()=>window.__vpMainOk325,null,{timeout:60000});}
    await p.waitForTimeout(900);
    await p.evaluate(()=>{const b=document.getElementById('lhFavs');if(b)b.click();});
    await p.waitForTimeout(700);
    return p;};
  const toast=(p)=>p.evaluate(()=>{const s=document.querySelector('.vp-toast-text3391');const h=document.getElementById('vpToast');return s&&h&&(h.offsetWidth||h.offsetHeight)?String(s.textContent||'').trim():'';});
  const queue=(p)=>p.evaluate(()=>(JSON.parse(localStorage.getItem('vp-library.v1')||'{}').queue||[]).map((r)=>r&&r.title));
  const press=(p)=>p.evaluate(()=>{const b=Array.from(document.querySelectorAll('button')).find((x)=>/^Add to queue: Fav One/i.test(x.getAttribute('aria-label')||''));if(!b)return 'none';b.click();return 'ok';});
  const resetQueue=async(A,B)=>{await A.evaluate(()=>{const l=JSON.parse(localStorage.getItem('vp-library.v1')||'{}');l.queue=[];localStorage.setItem('vp-library.v1',JSON.stringify(l));});
    await A.reload({waitUntil:'load'});await A.waitForFunction(()=>window.__vpMainOk325,null,{timeout:60000});
    await B.reload({waitUntil:'load'});await B.waitForFunction(()=>window.__vpMainOk325,null,{timeout:60000});
    await A.waitForTimeout(700);await B.waitForTimeout(700);
    await A.evaluate(()=>{const b=document.getElementById('lhFavs');if(b)b.click();});
    await B.evaluate(()=>{const b=document.getElementById('lhFavs');if(b)b.click();});
    await A.waitForTimeout(600);};
  const pollPair=async(A,B)=>{const seen={A:'',B:''};const end=Date.now()+3500;
    while(Date.now()<end){const a=await toast(A);const b=await toast(B);if(a)seen.A=a;if(b)seen.B=b;
      if(/Added 1 video|Already in the queue/.test(seen.A)&&/Added 1 video|Already in the queue/.test(seen.B))break;await A.waitForTimeout(150);}return seen;};
  let fail=0;
  const check=(n,c,d)=>{if(c)console.log('PASS '+n);else{console.log('FAIL '+n+' :: '+d);fail++;}};
  try{
    const A=await open(true), B=await open(false);
    for(let round=1;round<=3;round++){
      if(round>1) await resetQueue(A,B);
      const presses=await Promise.all([press(A),press(B)]);
      check('round '+round+': both tabs pressed the button',presses.every((x)=>x==='ok'),JSON.stringify(presses));
      const t=await pollPair(A,B);
      const added=(/Added 1 video to the queue/.test(t.A)?1:0)+(/Added 1 video to the queue/.test(t.B)?1:0);
      const already=(/Already in the queue/.test(t.A)?1:0)+(/Already in the queue/.test(t.B)?1:0);
      check('round '+round+': exactly one tab says it added the video',added===1,JSON.stringify(t));
      check('round '+round+': the other tab says it was already there',already===1,JSON.stringify(t));
      const q=await queue(A);
      check('round '+round+': the queue holds exactly one row',q.length===1,JSON.stringify(q));
    }
  } finally { await br.close(); srv.close(); }
  if(fail){console.log('FAILED '+fail);process.exit(1);}
  console.log('all cases pass');
})().catch(e=>{console.error('FAIL '+(e&&e.message));process.exit(1);});
