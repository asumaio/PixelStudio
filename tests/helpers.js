const {chromium}=require('playwright'),http=require('http'),fs=require('fs'),path=require('path');
const ROOT=path.join(__dirname,'..');
const TYPES={html:'text/html',js:'text/javascript',css:'text/css',svg:'image/svg+xml',woff2:'font/woff2',png:'image/png'};
// CHROME=/path/to/chrome uses an installed browser instead of the Playwright one
const launch=()=>chromium.launch(process.env.CHROME?{executablePath:process.env.CHROME}:{});
const serve=()=>new Promise(ok=>{
  const s=http.createServer((q,r)=>{
    let u=decodeURIComponent(q.url.split('?')[0]);if(u==='/')u='/index.html';
    try{const d=fs.readFileSync(path.join(ROOT,'site',path.normalize(u)));r.setHeader('content-type',(TYPES[u.split('.').pop()]||'text/plain')+'; charset=utf-8');r.end(d);}
    catch{r.statusCode=404;r.end();}
  }).listen(0,()=>ok({url:'http://localhost:'+s.address().port,close:()=>s.close()}));
});
async function open(browser,url,errs){
  const p=await browser.newPage({viewport:{width:1440,height:860}});
  p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>m.type()==='error'&&errs.push(m.text()));
  p.on('dialog',d=>d.accept(d.type()==='prompt'?'test':undefined));
  await p.goto(url);return p;
}
// wait for the conversion to finish
async function done(p){await p.waitForTimeout(700);await p.waitForSelector('#export:not([disabled])',{timeout:240000});await p.waitForTimeout(300);}
module.exports={ROOT,launch,serve,open,done};
