let sel=null,selAdj=null,lasso=null;
const selCanvas=document.createElement("canvas"),art=document.createElement("canvas"),view=$("view"),vx=view.getContext("2d");

function makeRunner(){
  let worker=null,job=0,noWorker=false;
  return(msg,done,fail)=>{
    const id=++job;
    const local=()=>{noWorker=true;setTimeout(()=>{
      if(id!==job)return;
      try{const sc={postMessage:d=>done(d)};engine(sc);sc.onmessage({data:msg});}catch(e){console.error(e);fail?.();}
    },20);};
    worker?.terminate();
    if(noWorker)return local();
    try{
      worker=new Worker("js/engine/worker.js"); // fails when the page is opened from disk: convert right here
      worker.onmessage=e=>done(e.data);
      worker.onerror=e=>{e.preventDefault();worker.terminate();local();};
      worker.postMessage(msg);
    }catch{local();}
  };
}
const run=makeRunner(),runThumb=makeRunner(),runSel=makeRunner();
function infoOf(d,flat,map){
  const to=v=>v<0?-1:map[v];
  return{map,art:d.art&&{A:Int16Array.from(d.art.A,to),B:Int16Array.from(d.art.B,to),lev:d.art.lev},src:d.src,amt:d.amt||new Uint8Array(d.W*d.H),
    alt:Int16Array.from(flat,(v,i)=>v<0?-1:!d.alt||d.alt[i]===-1?-1:d.alt[i]===-2?-2:map[d.alt[i]])};
}
const active=()=>HEX.map((_,i)=>i).filter(i=>owned.has(i));
function job(w,h,st){
  const pix=st.eng&&st.mode!=="flat"&&img.pix&&w>=img.pix.w*.95?img.pix:null,want=[w,h];if(pix){w=pix.w;h=pix.h;}
  const flat=st.mode==="flat";
  const k=pix?1:flat?Math.max(1,Math.min(8,Math.floor(Math.sqrt(4e6/(w*h))))):Math.max(1,Math.min(4,Math.floor(img.width/w)));
  const c=document.createElement("canvas");c.width=w*k;c.height=h*k;
  const x=c.getContext("2d",{willReadFrequently:true});x.imageSmoothingQuality="high";
  if(pix?st.gray:!flat||st.gray||st.adj)x.filter=`grayscale(${st.gray}%) saturate(${st.sat}%) contrast(${st.con}%) brightness(${st.bri}%)`;
  x.drawImage(pix?pix.c:img,0,0,c.width,c.height);
  let map=active();
  if(st.bw)map=[...new Set([nearest([0,0,0],map),nearest([255,255,255],map)])];
  const[wl,wc]=ALGOS[st.algo]||ALGOS.balanced;
  const o={wl:st.wl||wl,wc:st.wc||wc,flatbg:st.flatbg,u:st.u,s:st.s,c:st.c,o:st.o,ink:st.ink||(st.fine&&Math.min(w,h)<=150?2:0),soft:st.soft,det:st.det,ln:(st.ln||0)/10,hw:st.hw,pen:st.pen??.002,dk:st.dk??.025,dg:st.dg??.3,wg:st.wg,dp:st.dp??1,rp:st.rp??0,kd:st.kd??1,ko:st.ko??1,kn:st.kn??.02,pr:st.pr,prior:st.pr?map.flatMap(a=>map.map(b=>PRIOR[a*64+b]||0)):0,kl:st.kl??1,eng:st.eng??0,ti:st.ti??1,ib:st.ib??.8,z:w*k/img.width,zo:w/img.width,pix:pix?1:0,up:pix&&(want[0]!==w||want[1]!==h)?want:0,ps:st.ps??(st.s?1+2*st.s:0),pt:st.pt??.035,pk:st.pk??Math.min(96,41+5*st.det),pe:st.pe??200,pb:st.pb??.0006*st.u,pm:st.pm??5*st.c,pl:st.pl??(pix?2:1),pj:st.pj??1,pa:st.pa??.1,px:st.px??20,py:st.py??.08,pf:st.pf??.001,pc:st.pc??2,sk:st.sk??12,vv:0,pg:st.pg??.006,ng:st.ng??.012,gc:st.gc??.016,kh:st.kh??12,sp:st.sp??.0012,sm:st.sm??.06,ch:st.ch??.25,kd2:st.kd2??1,kx:st.kx??3,kq:st.kq??.5,kz:st.kz??.006,kv:st.kv??3,dz:st.dz??17,kg:st.kg??.03,gd:st.gd??.02,fx:st.fx??2,fr:st.fr??1.2,ft:st.ft??.03,kc:st.kc??2,kt:st.kt??.03,ki:st.ki??6,kp:st.kp??.009,ke:st.ke??150,ka:st.ka??1.5,ks:st.ks??.3,rt:st.rt??.018,rk:st.rk??6,rl:st.rl??.08,rc:st.rc??1.15,rw:st.rw??1.2,lg:st.lg??.004,ol:st.ol,sh:st.sh,op:st.op,ov:st.ov,mc:st.mc,ds:st.ds,rm2:st.rm2??4,gp:st.gp??5,cg:st.cg??.02,pg:st.pg,dc:st.dc??40,cl:st.cl??15,gn:st.gn??.012,rm:st.rm??6,vd:st.vd??.12,gy:st.gy??.006,lift:(st.lift||0)/10,cn:st.cn??8,jn:st.jn??.0006,tn:st.tn??12,sl:st.sl??.002,n:HEX.length,flat,art:!!ARTIST[st.pattern],mix:st.dstr/100};
  return{map,msg:{data:x.getImageData(0,0,c.width,c.height).data,W:w,H:h,S:k,o,rgb:map.map(i=>RGB[i])}};
}
// background and sticker border, after conversion
function finish(idx,w,h,st,map){
  const out=Int16Array.from(idx,k=>k<0?-1:map[k]),N=w*h;
  const around=i=>[(i+1)%w?i+1:-1,i%w?i-1:-1,i+w<N?i+w:-1,i-w];
  if(st.rmbg){
    const count=new Map(),edge=[];
    for(let i=0;i<N;i++)if(i<w||i>=N-w||i%w===0||i%w===w-1){edge.push(i);count.set(out[i],(count.get(out[i])||0)+1);}
    const bg=[...count].sort((a,b)=>b[1]-a[1])[0][0],stack=edge.filter(i=>out[i]===bg);
    while(stack.length){const i=stack.pop();if(out[i]!==bg||bg<0)continue;out[i]=-1;for(const j of around(i))if(j>=0)stack.push(j);}
  }
  if(st.border){
    const c=nearest(st.bcolor==="black"?[0,0,0]:[255,255,255],map);
    let front=[];
    for(let i=0;i<N;i++)if(out[i]>=0)front.push(i);
    for(let r=0;r<st.border;r++){
      const next=[];
      for(const i of front)for(const j of around(i))if(j>=0&&out[j]<0){out[j]=c;next.push(j);}
      front=next;
    }
  }
  return out;
}
const targetSize=()=>{
  const w=Math.max(8,Math.min(Math.round(+$("w").value)||256,settings.mode==="flat"?4000:img.width,4000));
  return[w,Math.max(1,Math.round(w*img.height/img.width))];
};
let timer,thumbTimer;
function schedule(){if(!img)return;clearTimeout(timer);timer=setTimeout(convert,200);}
function refresh(){schedule();thumbs();}
function convert(){
  const[w,h]=targetSize(),st={...settings};
  $("hh").textContent=h;
  if(!owned.size){$("info").textContent="Enable at least one colour.";return;}
  const{map,msg}=job(w,h,st);
  $("busy").hidden=false;$("export").disabled=$("saveP").disabled=true;
  run(msg,d=>{
    const resized=d.W!==W||d.H!==H||!base;
    W=d.W;H=d.H;raw=finish(d.idx,W,H,st,map);
    dinfo=infoOf(d,raw,map);alt=dinfo.alt;amt=dinfo.amt;
    if(!mask||mask.length!==W*H){mask=new Uint8Array(W*H);sel=null;selAdj=null;}
    base=dither(raw,dinfo,W,st,mask);
    if(art.width!==W||art.height!==H){art.width=W;art.height=H;edits.clear();undo=[];redo=[];}
    $("busy").hidden=true;$("export").disabled=$("saveP").disabled=false;
    paint();if(resized)fit();
    if(img.pix&&settings.eng&&W===img.pix.w)$("info").textContent=`Pixel art: true size ${W}×${H}`+(img.pix.g>1?`, each square became 1 pixel`:"");
    loaded?.();loaded=null;
  },()=>{$("busy").hidden=true;$("info").textContent="Conversion failed. Try a smaller size.";});
}
// thumbnails for each style, one at a time
let thumbRun=0;
function thumbs(){
  clearTimeout(thumbTimer);const me=++thumbRun;
  if(!img||!owned.size)return;
  thumbTimer=setTimeout(()=>{
    const list=all(".card"),w=Math.min(150,img.width,Math.round(100*img.width/img.height))||8,h=Math.max(1,Math.round(w*img.height/img.width));
    const next=n=>{
      if(me!==thumbRun||n>=list.length)return;
      const el=list[n],st=withKept(styleOf(el.dataset.id));
      st.border=Math.min(st.border,2);
      const{map,msg}=job(w,h,st);
      runThumb(msg,d=>{
        if(me!==thumbRun)return;
        const c=el.querySelector("canvas");c.width=w;c.height=h;
        const flat=finish(d.idx,w,h,st,map);
        c.getContext("2d").putImageData(toImage(dither(flat,infoOf(d,flat,map),w,st),w,h),0,0);
        setTimeout(()=>next(n+1),10);
      });
    };
    next(0);
  },500);
}
function toImage(idx,w,h,dim=-1){
  const id=new ImageData(w,h);
  for(let i=0;i<w*h;i++){
    const k=idx[i];if(k<0)continue;
    const c=RGB[k],p=i*4;
    id.data[p]=c[0];id.data[p+1]=c[1];id.data[p+2]=c[2];id.data[p+3]=dim<0||dim===k?255:35;
  }
  return id;
}
