// ---------- open ----------
// prepare an SVG: ensure the namespace and a large size
function prepareSVG(text){
  if(!/xmlns\s*=/.test(text))text=text.replace(/<svg\b/,'<svg xmlns="http://www.w3.org/2000/svg"');
  if(/xlink:/.test(text)&&!/xmlns:xlink/.test(text))text=text.replace(/<svg\b/,'<svg xmlns:xlink="http://www.w3.org/1999/xlink"');
  const doc=new DOMParser().parseFromString(text,"image/svg+xml"),svg=doc.documentElement;
  if(svg.localName!=="svg"||doc.getElementsByTagName("parsererror").length)throw new Error("The SVG file is incomplete or broken.");
  const box=(svg.getAttribute("viewBox")||"").trim().split(/[\s,]+/).map(Number);
  const size=n=>{const v=svg.getAttribute(n)||"";return v.includes("%")?0:parseFloat(v)||0;};
  const has=box.length===4&&box[2]>0&&box[3]>0;
  const vw=has?box[2]:size("width")||300,vh=has?box[3]:size("height")||150,k=2000/Math.max(vw,vh);
  if(!has)svg.setAttribute("viewBox",`0 0 ${vw} ${vh}`);
  svg.setAttribute("width",Math.round(vw*k));svg.setAttribute("height",Math.round(vh*k));
  return new XMLSerializer().serializeToString(doc);
}
const readImage=url=>new Promise((ok,no)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=no;i.src=url;});
function looksFlat(i){
  const c=document.createElement("canvas"),k=Math.min(1,500/Math.max(i.width,i.height));
  c.width=Math.max(1,i.width*k|0);c.height=Math.max(1,i.height*k|0);
  const x=c.getContext("2d",{willReadFrequently:true});x.imageSmoothingEnabled=false;x.drawImage(i,0,0,c.width,c.height);
  const d=x.getImageData(0,0,c.width,c.height).data,bins=new Map();
  for(let p=0;p<d.length;p+=4){const k=(d[p]>>4)<<8|(d[p+1]>>4)<<4|d[p+2]>>4;bins.set(k,(bins.get(k)||0)+1);}
  const top=[...bins.values()].sort((a,b)=>b-a).slice(0,8).reduce((a,b)=>a+b,0);
  // flags repeat the exact same colour; a dark drawing or a calm photo always varies a little
  let same=0,m=0;const fine=new Map();
  for(let p=0;p<d.length;p+=4){
    const k=(d[p]>>2)<<12|(d[p+1]>>2)<<6|d[p+2]>>2;fine.set(k,(fine.get(k)||0)+1);
    if((p/4+1)%c.width){m++;if(Math.max(Math.abs(d[p]-d[p+4]),Math.abs(d[p+1]-d[p+5]),Math.abs(d[p+2]-d[p+6]))<2)same++;}
  }
  const pure=[...fine.values()].sort((a,b)=>b-a).slice(0,8).reduce((a,b)=>a+b,0)/(d.length/4);
  if(pure<.985&&(pure<.93||same<m*.87))return false;
  return top/(d.length/4)>.9&&[...bins.values()].filter(n=>n>d.length/4*.003).length<=9;
}

let loaded=null;
// photos have many scattered colours; drawings concentrate in a few
function looksPhoto(i){
  const c=document.createElement("canvas"),k=Math.min(1,400/Math.max(i.width,i.height));
  c.width=Math.max(1,i.width*k|0);c.height=Math.max(1,i.height*k|0);
  const x=c.getContext("2d",{willReadFrequently:true});x.drawImage(i,0,0,c.width,c.height);
  const d=x.getImageData(0,0,c.width,c.height).data,bins=new Map(),w=c.width,h=c.height;let calm=0,n=0,edge=0;
  for(let p=0;p<d.length;p+=4){if(d[p+3]<128)continue;const k=(d[p]>>4)<<8|(d[p+1]>>4)<<4|d[p+2]>>4;bins.set(k,(bins.get(k)||0)+1);}
  for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){
    const p=(y*w+x)*4;if(d[p+3]<128)continue;
    let m=0;for(const q of[p+4,p-4,p+w*4,p-w*4])m=Math.max(m,Math.abs(d[p]-d[q])+Math.abs(d[p+1]-d[q+1])+Math.abs(d[p+2]-d[q+2]));
    n++;if(m<10)calm++;if(m>150)edge++;
  }
  const top=[...bins.values()].sort((a,b)=>b-a).slice(0,8).reduce((a,b)=>a+b,0)/n;
  const all=[...bins.values()].sort((a,b)=>b-a),rest=n-all[0]-(all[1]||0);
  const top2=all.slice(2,10).reduce((a,b)=>a+b,0)/Math.max(1,rest);
  window.PF_STAT=[top,calm/n,edge/n,top2,rest/n,all.filter(v=>v>n*.0005).length].map(v=>+v.toFixed(3));
  // drawing = strong outlines and calm areas; photos fail one of the two
  const e=edge/n,q=calm/n;
  return!(e>=.075&&q>=.25||e>.14&&q>.1&&q+e<.9&&top<.6||top>.8&&q>.85&&e>.02);
}
function darkScene(Y){let n=0;for(const v of Y)if(v<62)n++;return n>Y.length*.42;}
function tooBusy(i){ // dark or heavily textured scenes: the older engine keeps detail better
  const c=document.createElement("canvas"),k=Math.min(1,450/Math.max(i.width,i.height)),w=c.width=Math.max(1,i.width*k|0),h=c.height=Math.max(1,i.height*k|0),x=c.getContext("2d");x.imageSmoothingQuality="high";x.fillStyle="#fff";x.fillRect(0,0,w,h);x.drawImage(i,0,0,w,h);const d=x.getImageData(0,0,w,h).data;const Y=Array.from({length:w*h},(_,p)=>.3*d[p*4]+.59*d[p*4+1]+.11*d[p*4+2]),L=[];for(let y=1;y<h-1;y++)for(let q=1;q<w-1;q++){const p=y*w+q;L.push(Math.abs(4*Y[p]-Y[p-1]-Y[p+1]-Y[p-w]-Y[p+w]));}L.sort((a,b)=>a-b);return darkScene(Y)||L[L.length*.75|0]>20;}
function looksSmooth(i){
  const c=document.createElement("canvas"),k=Math.min(1,450/Math.max(i.width,i.height)),w=c.width=Math.max(1,i.width*k|0),h=c.height=Math.max(1,i.height*k|0),x=c.getContext("2d",{willReadFrequently:true});
  x.imageSmoothingQuality="high";x.drawImage(i,0,0,w,h);const d=x.getImageData(0,0,w,h).data,Y=new Float32Array(w*h),L=[];
  for(let p=0;p<w*h;p++)Y[p]=.3*d[p*4]+.59*d[p*4+1]+.11*d[p*4+2];
  for(let y=1;y<h-1;y++)for(let q=1;q<w-1;q++){const p=y*w+q;L.push(Math.abs(4*Y[p]-Y[p-1]-Y[p+1]-Y[p-w]-Y[p+w]));}
  L.sort((a,b)=>a-b);return L.length>0&&!darkScene(Y)&&L[L.length*.75|0]<4.5&&L.filter(v=>v<2.5).length/L.length>.55;
}
function pixelGrid(i){
  const w=i.width,h=i.height;if(w*h>16e6||w<8||h<8)return null;
  const c=document.createElement("canvas");c.width=w;c.height=h;const x=c.getContext("2d",{willReadFrequently:true});x.drawImage(i,0,0);
  const d=x.getImageData(0,0,w,h).data,ex=new Float64Array(w),ey=new Float64Array(h),df=(p,q)=>Math.abs(d[p]-d[q])+Math.abs(d[p+1]-d[q+1])+Math.abs(d[p+2]-d[q+2])+Math.abs(d[p+3]-d[q+3]);
  for(let y=0;y<h;y++)for(let q=0;q<w;q++){const p=(y*w+q)*4;if(q){const v=df(p,p-4);if(v>30)ex[q]+=v;}if(y){const v=df(p,p-w*4);if(v>30)ey[y]+=v;}}
  const all=ex.reduce((a,b)=>a+b,0)+ey.reduce((a,b)=>a+b,0);
  if(!all)return null;
  // the largest step where almost every colour change falls on grid lines; accepts crops (phase) and JPEG noise (1 pixel slack)
  const S=Math.max(w,h),line=(e,n,g,o,t)=>{let s=0;for(let k=0;;k++){const a=Math.round(o+k*g);if(a-t>=n)break;for(let q=Math.max(1,a-t);q<=Math.min(n-1,a+t);q++)s+=e[q];}return s;};
  let g=0,ox=0,oy=0,rough=false;const cand=[];for(let n=8;n<=S;n++){const s=S/n;if(s>=2&&s<=128&&s%1)cand.push(s);}for(let s=2;s<=Math.min(128,S/6|0);s++)cand.push(s);
  cand.sort((a,b)=>b-a);
  for(const t of[0,1]){
    for(const s of cand){
      if(t&&s<6)break;
      let bx=line(ex,w,s,0,t),by=line(ey,h,s,0,t),px=0,py=0;
      if(s%1===0)for(let o=1;o<s;o++){const u=line(ex,w,s,o,t),v=line(ey,h,s,o,t);if(u>bx){bx=u;px=o;}if(v>by){by=v;py=o;}}
      if((bx+by)/all>(t?.86:.94)){g=s;ox=px;oy=py;rough=t>0;break;}
    }
    if(g)break;
  }
  // squares cut at the edge only count if almost half remains
  if(ox&&ox>=g*.45)ox-=g;if(oy&&oy>=g*.45)oy-=g;
  const small=g?[Math.round((w-ox)/g),Math.round((h-oy)/g)]:[w,h];
  // already at true size: few exact colours, no gradients
  if(!g){if(w*h>300*300)return null;const set=new Set();for(let p=0;p<d.length;p+=4)set.add(d[p]<<16|d[p+1]<<8|d[p+2]);return set.size<=64?{w,h,g:1,c}:null;}
  if(small[0]<6||small[1]<6)return null;
  const o=document.createElement("canvas");o.width=small[0];o.height=small[1];const y=o.getContext("2d"),t=y.createImageData(...small);
  // colour of each square: the most common one in its centre
  for(let v=0;v<small[1];v++)for(let u=0;u<small[0];u++){
    const m=new Map();let b=0,bn=0;
    for(let j=.25;j<.8;j+=.125)for(let q=.25;q<.8;q+=.125){const p=(Math.max(0,Math.min(h-1,Math.floor(oy+(v+j)*g)))*w+Math.max(0,Math.min(w-1,Math.floor(ox+(u+q)*g))))*4,k=(d[p]>>3)<<15|(d[p+1]>>3)<<10|(d[p+2]>>3)<<5|d[p+3]>>3,n=(m.get(k)||0)+1;m.set(k,n);if(n>bn){bn=n;b=p;}}
    for(let q=0;q<4;q++)t.data[(v*small[0]+u)*4+q]=d[b+q];
  }
  if(rough){ // JPEG creates dozens of variations of the same colour: make them one again
    const T=t.data,m=new Map();for(let p=0;p<T.length;p+=4){const k=(T[p]>>2)<<12|(T[p+1]>>2)<<6|T[p+2]>>2;let e=m.get(k);if(!e)m.set(k,e={n:0,c:[T[p],T[p+1],T[p+2]],at:[]});e.n++;e.at.push(p);}
    const own=[];for(const e of[...m.values()].sort((a,b)=>b.n-a.n)){
      let f=null,fd=(e.n>2?14:24)**2;for(const q of own){const v=(q.c[0]-e.c[0])**2+(q.c[1]-e.c[1])**2+(q.c[2]-e.c[2])**2;if(v<fd){fd=v;f=q;}}
      if(!f)own.push(f=e);for(const p of e.at)for(let q=0;q<3;q++)T[p+q]=f.c[q];
    }
  }
  y.putImageData(t,0,0);return{w:small[0],h:small[1],g,c:o};
}
function setImage(i,keep,saved){
  i.pix??=pixelGrid(i);
  sel=selAdj=null;
  img=i;base=null;raw=null;mask=null;W=H=0;art.width=art.height=0;highlight=-1;edits.clear();undo=[];redo=[];
  $("w").value=Math.min(+$("w").value,keep?Math.max(8,i.width):4000)||256;
  $("drop").hidden=true;$("zoombar").hidden=false;
  autoId=i.pix?"draw":looksFlat(i)?"flat":looksPhoto(i)&&!looksSmooth(i)?"photo":"draw";
  autoDark=!i.pix&&autoId==="draw"&&tooBusy(i);
  if(saved){settings=saved;}
  if(!saved&&styleId==="auto")settings=withKept(styleOf("auto"));
  syncTune();setTool("pan");refresh();step_(2);
}
function problem(msg){if(img)alert(msg);else $("dropmsg").textContent=msg;}
async function load(f){
  if(!f)return;
  try{
    const head=await f.slice(0,2000).text();
    const isSVG=f.type==="image/svg+xml"||/\.svg$/i.test(f.name||"")||/<svg[\s>]/i.test(head);
    if(!isSVG&&/<!doctype html|<html/i.test(head))throw new Error("That is a web page, not the image. Download the original file.");
    let i;
    if(isSVG)i=await readImage("data:image/svg+xml;charset=utf-8,"+encodeURIComponent(prepareSVG(await f.text())));
    else{const u=URL.createObjectURL(f);try{i=await readImage(u);}finally{URL.revokeObjectURL(u);}}
    original=i;styleId="auto";cropPast=[];cropNext=[];
    $("w").value=Math.min(isSVG?660:i.width,Math.round(4000*Math.min(1,i.width/i.height)));
    i.pix=isSVG?null:pixelGrid(i);if(i.pix)$("w").value=i.pix.w;
    setImage(i);markStyle();
  }catch(e){problem(e instanceof Error?e.message:"Couldn't open that file. Use SVG, PNG, JPG or WebP.");}
}
