// Walks through the studio end to end:  npm test
const assert=require('assert'),os=require('os'),path=require('path');
const {launch,serve,open,done,ROOT}=require('./helpers');
const ex=f=>ROOT+'/docs/examples/'+f,tmp=f=>path.join(os.tmpdir(),'ps-test-'+f);

(async()=>{
  const b=await launch(),srv=await serve(),errs=[];
  const p=await open(b,srv.url,errs),ev=f=>p.evaluate(f),ok=t=>console.log('ok -',t);
  await p.setInputFiles('#file',ex('mascot.svg'));await done(p);
  await p.fill('#w','128');await p.press('#w','Tab');await done(p);
  assert.deepStrictEqual(await ev(()=>[W,H]),[128,128]);
  assert(await ev(()=>performance.getEntriesByType('resource').some(e=>e.name.endsWith('/worker.js'))),'the Worker did not start');
  assert((await ev(async()=>(await document.fonts.load('14px PX')).length))>0,'the font did not load');
  ok('converts in the Worker');

  // the rest uses a PNG: an SVG is redrawn as vector and, reopened from a project, may change a few pixels
  const png=await ev(()=>{const c=document.createElement('canvas');c.width=c.height=600;c.getContext('2d',{willReadFrequently:true}).drawImage(img,0,0,600,600);return c.toDataURL().split(',')[1];});
  await p.setInputFiles('#file',{name:'mascot.png',mimeType:'image/png',buffer:Buffer.from(png,'base64')});await done(p);
  await p.fill('#w','128');await p.press('#w','Tab');await done(p);
  const art=()=>ev(()=>artCanvas(1).toDataURL());
  const before=await art();
  const box=await p.locator('#view').boundingBox(),x=box.x+box.width/2,y=box.y+box.height/2;
  const drag=async()=>{await p.mouse.move(x-40,y-40);await p.mouse.down();await p.mouse.move(x+40,y+30,{steps:4});await p.mouse.up();};
  for(const t of['pen','erase','line','rect','oval','fill','wand']){await p.click(`[data-t=${t}]`);await drag();}
  await p.click('[data-t=text]');await p.click('#tApply');
  assert.notStrictEqual(await art(),before);
  for(let i=0;i<20;i++)await p.click('#undo');
  assert.strictEqual(await art(),before);
  ok('tools and undo');

  await p.click('[data-t=crop]');await drag();await done(p);
  assert.notStrictEqual(await art(),before);
  await p.click('#undo');await done(p);
  assert.strictEqual(await art(),before);
  ok('crop and undo');

  await p.click('#export');
  for(const id of['xPng','xGuide','xCsv']){const[dl]=await Promise.all([p.waitForEvent('download'),p.click('#'+id)]);await dl.saveAs(tmp(id));}
  await p.keyboard.press('Escape');
  ok('export PNG, guide and CSV');

  const[pj]=await Promise.all([p.waitForEvent('download'),p.click('#saveP')]);
  assert.strictEqual(pj.suggestedFilename(),'pixelstudio-project.json');await pj.saveAs(tmp('project.json'));
  await p.click('#saveStyle');assert.deepStrictEqual(await p.locator('#mine em').allTextContents(),['test']);
  for(const g of['ppEarth','ppMoon','pixelcanvas','wplace']){await p.selectOption('#game',g);await done(p);}
  await p.setInputFiles('#pfile',tmp('project.json'));await done(p);
  assert.strictEqual(await art(),before);
  ok('project, styles and games');

  await p.waitForTimeout(3500);await p.reload();await p.click('#resume');await done(p);
  assert.strictEqual(await art(),before);
  ok('autosave');

  // opened straight from disk there is no Worker: it converts in the page
  const d=await open(b,'file://'+ROOT+'/site/index.html',[]);
  await d.setInputFiles('#file',ex('mascot.svg'));await done(d);
  ok('works without a server');

  assert.deepStrictEqual(errs,[]);
  await b.close();srv.close();console.log('all good');
})().catch(e=>{console.error(e);process.exit(1);});
