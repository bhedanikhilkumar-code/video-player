/* Round 17693 (w3-storage): "today" in the history means today. Rows are grouped under Today / Yesterday / their own date
   with a "Watched …" label, Clear today takes only today's rows, a page left open across midnight re-labels its rows
   without a reload, and the exact boundary is exact. Measured at 390x844 on the tip with the clock pinned: rows at 23:00,
   23:59:59 and 00:00:00 split Today / Yesterday / Yesterday; Clear today removed the midnight row only ("1 video removed");
   and a page opened at 23:50 with three rows under Today relabelled them all to Yesterday after the clock passed midnight,
   where Clear today then said "Nothing watched today yet." and the store was untouched. Nothing pinned it. */
const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright');
const root=process.cwd();
(async()=>{
  const srv=http.createServer((q,r)=>{try{const f=path.join(root,new URL(q.url,'http://l').pathname.replace(/^\//,'')||'index.html');r.setHeader('Content-Type',f.endsWith('.html')?'text/html':'application/octet-stream');r.end(fs.readFileSync(f));}catch(e){r.writeHead(404);r.end();}});
  const origin=await new Promise((res,rej)=>{srv.once('error',rej);srv.listen(0,'127.0.0.1',()=>res('http://127.0.0.1:'+srv.address().port));});
  const br=await chromium.launch({executablePath:'/usr/bin/google-chrome',headless:true,args:['--no-sandbox','--disable-gpu']});
  const mk=async(clockISO,rows)=>{
    const ctx=await br.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});
    await ctx.route('**/*',(r)=>(r.request().url().startsWith(origin)?r.continue():r.abort()));
    const p=await ctx.newPage();p.setDefaultTimeout(25000);
    await p.clock.install({time:new Date(clockISO)});
    await p.goto(origin+'/',{waitUntil:'commit'});
    await p.waitForFunction(()=>window.__vpMainOk325,null,{timeout:60000});
    await p.evaluate((rows)=>{localStorage.clear();localStorage.setItem('vp-tour.v1','1');
      localStorage.setItem('vp-prefs.v1',JSON.stringify({lang:'en',langPick360:true,lowFxHinted:true}));
      localStorage.setItem('vp-library.v1',JSON.stringify({queue:[],favs:[],later:[],hist:rows,pls:[]}));},rows);
    await p.reload({waitUntil:'load'});
    await p.waitForFunction(()=>window.__vpMainOk325,null,{timeout:60000});
    await p.clock.runFor(1500);
    return {ctx,p};
  };
  const openHist=async(p)=>{await p.evaluate(()=>{const b=document.getElementById('lhHist');if(b)b.click();});await p.clock.runFor(1200);};
  const rowsOf=(p)=>p.evaluate(()=>{const l=document.getElementById('histList');if(!l)return [];
    return Array.from(l.querySelectorAll('li')).map((li)=>String(li.textContent||'').replace(/\s+/g,' ').trim());});
  const store=(p)=>p.evaluate(()=>(JSON.parse(localStorage.getItem('vp-library.v1')||'{}').hist||[]).map((r)=>r.title));
  const toast=(p)=>p.evaluate(()=>String((document.querySelector('.vp-toast-text3391')||{}).textContent||'').trim());
  const clearToday=async(p)=>{const c=await p.evaluate(()=>{const b=Array.from(document.querySelectorAll('button')).find((x)=>/clear today/i.test(String(x.textContent||''))&&(x.offsetWidth||x.offsetHeight));if(!b)return 'none';b.click();return 'ok';});await p.clock.runFor(1500);return c;};
  let fail=0;
  const check=(n,c,d)=>{if(c)console.log('PASS '+n);else{console.log('FAIL '+n+' :: '+d);fail++;}};
  try{
    // exact boundary
    const A=await mk('2027-01-02T10:00:00+05:30',[
      {id:'aaaaaaaaaaa',title:'Midnight Row',ts:new Date('2027-01-02T00:00:00+05:30').getTime()},
      {id:'bbbbbbbbbbb',title:'Last Second Row',ts:new Date('2027-01-01T23:59:59+05:30').getTime()},
      {id:'ccccccccccc',title:'Just Before',ts:new Date('2027-01-01T23:00:00+05:30').getTime()}]);
    await openHist(A.p);
    const ra=await rowsOf(A.p);
    check('a row at midnight today is labelled today',ra.some((r)=>/Midnight Row/.test(r)&&/today/i.test(r)&&!/yesterday/i.test(r)),JSON.stringify(ra));
    check('a row one second before midnight is labelled yesterday',ra.some((r)=>/Last Second Row/.test(r)&&/yesterday/i.test(r)),JSON.stringify(ra));
    const c1=await clearToday(A.p);
    const sa=await store(A.p);
    check('Clear today is there to press',c1==='ok',String(c1));
    check('Clear today takes only the midnight row',JSON.stringify(sa)===JSON.stringify(['Last Second Row','Just Before']),JSON.stringify(sa));
    check('Clear today names the count it removed',/1 video removed/i.test(await toast(A.p)),await toast(A.p));
    await A.ctx.close();
    // a page open across midnight
    const B=await mk('2027-01-01T23:50:00+05:30',[
      {id:'aaaaaaaaaaa',title:'Late One',ts:new Date('2027-01-01T23:00:00+05:30').getTime()},
      {id:'bbbbbbbbbbb',title:'Late Two',ts:new Date('2027-01-01T22:40:00+05:30').getTime()}]);
    await openHist(B.p);
    const rb1=await rowsOf(B.p);
    check('before midnight both rows read today',rb1.filter((r)=>/Late (One|Two)/.test(r)&&/today/i.test(r)&&!/yesterday/i.test(r)).length===2,JSON.stringify(rb1));
    await B.p.clock.runFor(20*60*1000);
    await B.p.clock.runFor(2000);
    const rb2=await rowsOf(B.p);
    check('after midnight the same rows read yesterday without a reload',rb2.filter((r)=>/Late (One|Two)/.test(r)&&/yesterday/i.test(r)).length===2,JSON.stringify(rb2));
    const c2=await clearToday(B.p);
    const sb=await store(B.p);
    check('Clear today past midnight says nothing was watched today',/Nothing watched today yet/i.test(await toast(B.p)),await toast(B.p));
    check('Clear today past midnight leaves the store alone',JSON.stringify(sb)===JSON.stringify(['Late One','Late Two']),JSON.stringify(sb));
    check('Clear today was there past midnight',c2==='ok',String(c2));
    await B.ctx.close();
  } finally { await br.close(); srv.close(); }
  if(fail){console.log('FAILED '+fail);process.exit(1);}
  console.log('all cases pass');
})().catch(e=>{console.error('FAIL '+(e&&e.message));process.exit(1);});
