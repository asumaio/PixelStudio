// Builds the README images:  npm run images
const {launch,serve,open,done,ROOT}=require('../tests/helpers');
const fs=require('fs');
const ex=f=>ROOT+'/docs/examples/'+f,out=f=>ROOT+'/docs/img/'+f;
const CASES=[['mascot.svg',96,'mascot'],['sunset.svg',256,'sunset'],['flag-portugal.svg',440,'flag','flat']]; // file, width, name, style

(async()=>{
  const b=await launch(),srv=await serve(),errs=[];
  const p=await open(b,srv.url,errs);
  for(const[f,w,name,style]of CASES){
    await p.setInputFiles('#file',ex(f));await done(p);
    await p.fill('#w',String(w));await p.press('#w','Tab');await done(p);
    if(style){await p.click(`.card[data-id=${style}]`);await done(p);}
    const png=await p.evaluate(()=>{
      // the two usual alternatives: nearest colour and Floyd-Steinberg, with the same palette
      const src=document.createElement('canvas');src.width=W;src.height=H;
      const sx=src.getContext('2d');sx.imageSmoothingQuality='high';sx.drawImage(img,0,0,W,H);
      const d=sx.getImageData(0,0,W,H).data,map=active();
      const near=new Int16Array(W*H),fs_=new Int16Array(W*H),err=new Float32Array(W*H*3);
      for(let i=0;i<W*H;i++){
        const x=i%W;near[i]=closest([d[i*4],d[i*4+1],d[i*4+2]],map);
        const c=[0,1,2].map(q=>Math.max(0,Math.min(255,d[i*4+q]+err[i*3+q]))),k=closest(c,map);fs_[i]=k;
        for(const[dx,dy,f]of DIFF.floyd){const j=i+dy*W+dx;if(x+dx<0||x+dx>=W||j>=W*H)continue;for(let q=0;q<3;q++)err[j*3+q]+=(c[q]-RGB[k][q])*f;}
      }
      const panel=(t,source,smooth)=>[t,source,smooth];
      const canvasOf=idx=>{const c=document.createElement('canvas');c.width=W;c.height=H;c.getContext('2d').putImageData(toImage(idx,W,H),0,0);return c;};
      const list=[panel('Original',img,true),panel('Nearest colour',canvasOf(near)),panel('Floyd-Steinberg',canvasOf(fs_)),panel('Pixel Studio',artCanvas(1))];
      const PW=440,PH=Math.round(PW*H/W),G=12,o=document.createElement('canvas');
      o.width=PW*4+G*5;o.height=PH+56+G;
      const x=o.getContext('2d');x.fillStyle='#14121f';x.fillRect(0,0,o.width,o.height);
      x.font='600 24px PX';x.textAlign='center';x.textBaseline='middle';
      list.forEach(([t,c,smooth],n)=>{
        const X=G+n*(PW+G);x.fillStyle=n===3?'#4cf0b0':'#f4f0ff';x.fillText(t,X+PW/2,28);
        x.imageSmoothingEnabled=!!smooth;x.imageSmoothingQuality='high';x.drawImage(c,X,56,PW,PH);
      });
      return o.toDataURL();
    });
    fs.writeFileSync(out(name+'.png'),Buffer.from(png.split(',')[1],'base64'));
    console.log(name);
  }
  // interface screenshot
  await p.setViewportSize({width:1440,height:880});
  await p.setInputFiles('#file',ex('sunset.svg'));await done(p);
  await p.fill('#w','256');await p.press('#w','Tab');await done(p);
  await p.waitForTimeout(6000);
  await p.screenshot({path:out('studio.png')});
  console.log('errors',errs);await b.close();srv.close();
})();
