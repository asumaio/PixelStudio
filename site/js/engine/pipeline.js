// chains the engine steps; runs in the Worker and, if that fails, in the page itself
function engine(scope){
scope.onmessage=e=>{
  if(e.data.o.eng){const{data,W,H,S,o,rgb}=e.data;return scope.postMessage(painter(data,W,H,S,rgb,o));}
  let {data,W,H,S,o,rgb}=e.data;
  if(o.flat){
    const idx=flat(data,W,H,S,rgb,o),src=S>1?reduce(data,W,H,S):data,lab=rgb.map(c=>oklab(...c));
    const art=o.art&&artist(src,idx,null,lab,rgb,lab.map((_,k)=>k),o,W,H);
    if(art&&o.lined)for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=y*W+x;let edge=false;for(let b=-1;b<=1&&!edge;b++)for(let a=-1;a<=1;a++){const X=x+a,Y=y+b;if(X>=0&&Y>=0&&X<W&&Y<H&&idx[Y*W+X]!==idx[i]){edge=true;break;}}if(edge){art.A[i]=idx[i];art.B[i]=-1;art.lev[i]=0;}}
    return scope.postMessage({idx,src,W,H,art});
  }
  if(o.flatbg)uniformBackground(data,W*S,H*S);
  if(o.rp||o.kd)o.raw=S>1?reduce(data,W,H,S):data.slice(); // original detail for the material ramps
  if(o.dp)deepDetail(data,W*S,H*S,o.dp,o.cl,o.dz);
  const open=o.kd&&(S>1?reduce(data,W,H,S):data.slice()); // the same detail, with shadows already opened
  if(o.lift)liftShadows(data,W*S,H*S,o.lift);
  const fine=o.ln?fineLines(data,W,H,S,o.ln):null;
  let ink=null;
  let inkRGB=null;
  if(o.ink){
    const full=data;let m;[data,m]=splitInk(data,W*S,H*S,o.ink,Math.max(2,S));ink=shrinkInk(m,W,H,S);
    // average stroke colour, smoothed along the line
    const c=new Float64Array(W*H*4);
    for(let y=0;y<H*S;y++)for(let x=0;x<W*S;x++){const i=y*W*S+x;if(!m[i])continue;const q=((y/S|0)*W+(x/S|0))*4;c[q]++;for(let k=0;k<3;k++)c[q+1+k]+=full[i*4+k];}
    inkRGB=new Float32Array(W*H*3);
    for(let y=0;y<H;y++)for(let x=0;x<W;x++){
      const i=y*W+x;if(!ink[i])continue;let n=0,r=0,g=0,b=0;
      for(let j=Math.max(0,y-3);j<=Math.min(H-1,y+3);j++)for(let q=Math.max(0,x-3);q<=Math.min(W-1,x+3);q++){const p=(j*W+q)*4;n+=c[p];r+=c[p+1];g+=c[p+2];b+=c[p+3];}
      if(n){inkRGB[i*3]=r/n;inkRGB[i*3+1]=g/n;inkRGB[i*3+2]=b/n;}
    }
  }
  if(o.s>0&&(S>1||W*H>3e5))data=median(data,W*S,H*S);
  if(o.s>1){const r=Math.round(S*(o.s===2?.5:1.25));if(r)data=kuwahara(data,W*S,H*S,r);}
  if(S>1)data=reduce(data,W,H,S);
  const smooth=data;
  if(o.det)data=sharpen(data,W,H,o.det*.3);
  const soft=data; // colours before merging, so dithering keeps the gradients
  if(o.u>0)data=regions(data,W,H,o.u);

  const N=W*H,lab=rgb.map(c=>oklab(...c)),chroma=c=>Math.hypot(c[1],c[2]);
  // colour histogram (6 bits per channel) to choose quickly even on huge images
  const bins=new Int32Array(1<<18).fill(-1),colors=[],key=new Int32Array(N).fill(-1);
  for(let i=0;i<N;i++){
    if(data[i*4+3]<128)continue;
    const r=data[i*4],g=data[i*4+1],b=data[i*4+2],k=(r>>2)<<12|(g>>2)<<6|b>>2;
    if(bins[k]<0){bins[k]=colors.length;colors.push({lab:oklab(r,g,b),n:0});}
    colors[bins[k]].n++;key[i]=bins[k];
  }
  const match=matcher(o);
  const D=colors.map(c=>Float32Array.from(lab,l=>match(c.lab,l)));
  const chosen=[],cur=new Float32Array(colors.length).fill(10);
  while(chosen.length<Math.min(o.n,lab.length)){
    let bk=-1,bg=1e-9;
    for(let k=0;k<lab.length;k++){
      if(chosen.includes(k))continue;
      let g=0;
      // square root of the count: small details (eyes, threads) also get their own colour
      for(let i=0;i<D.length;i++)if(D[i][k]<cur[i])g+=(cur[i]-D[i][k])*Math.sqrt(colors[i].n);
      if(g>bg){bg=g;bk=k;}
    }
    if(bk<0)break;
    chosen.push(bk);
    D.forEach((d,i)=>{if(d[bk]<cur[i])cur[i]=d[bk];});
  }
  const map=D.map(d=>chosen.reduce((a,k)=>d[k]<d[a]?k:a,chosen[0]));
  let idx=Int16Array.from(key,k=>k<0?-1:map[k]);

  if(o.c)idx=islands(idx,lab,W,H,o.c);
  if(o.c>1)for(let it=0;it<2;it++)unblend(idx,lab,W,H);

  const prot=new Uint8Array(N);if(ink)for(let i=0;i<N;i++)prot[i]=ink[i];
  if(o.o){
    const th=.45-o.o*.07,next=idx.slice();
    const shade=lab.map(c=>chosen.concat(lab.map((_,k)=>k)).reduce((best,k)=>
      lab[k][0]<c[0]-.12&&dist(lab[k],[c[0]*.45,c[1],c[2]])<dist(lab[best],[c[0]*.45,c[1],c[2]])?k:best,0));
    for(let p=0;p<N;p++){
      const me=idx[p];if(me<0)continue;
      for(const q of[(p+1)%W?p+1:-1,p%W?p-1:-1,p+W<N?p+W:-1,p-W]){
        if(q>=0&&idx[q]>=0&&lab[idx[q]][0]-lab[me][0]>th){next[p]=shade[me];prot[p]=1;break;}
      }
    }
    idx=next;
  }
  if(ink){
    const memo=new Map();
    for(let i=0;i<N;i++){
      if(!ink[i]||idx[i]<0)continue;
      const r=inkRGB[i*3],g=inkRGB[i*3+1],b=inkRGB[i*3+2],k=(r>>3)<<10|(g>>3)<<5|b>>3;
      let m=memo.get(k);
      if(m===undefined){const c=oklab(r,g,b);c[0]*=.8;m=lab.reduce((q,l,j)=>match(c,l)<match(c,lab[q])?j:q,0);memo.set(k,m);}
      idx[i]=m;
    }
  }
  if(fine){
    const next=idx.slice(),line=new Uint8Array(N);
    for(let y=1;y<H-1;y++)for(let x=1;x<W-1;x++){
      const i=y*W+x;if(!fine.on[i]||idx[i]<0||prot[i])continue;
      const c=[fine.m[i*3]-fine.v[i]*.7,fine.m[i*3+1],fine.m[i*3+2]],around=fine.m[i*3]+fine.v[i];
      let b=-1,bd=9;for(const k of chosen){if(lab[k][0]>around-.035||chroma(lab[k])>chroma(c)+.05)continue;const d=match(c,lab[k]);if(d<bd){bd=d;b=k;}}
      if(b<0||bd>.03)continue;
      next[i]=lab[idx[i]][0]<lab[b][0]?idx[i]:b;line[i]=1;
    }
    // one colour per line: each pixel follows the majority of the line around it; lone leftovers are dropped
    for(let it=0;it<3;it++){
      const from=next.slice();
      for(let y=2;y<H-2;y++)for(let x=2;x<W-2;x++){
        const i=y*W+x;if(!line[i])continue;const n=new Map([[from[i],1]]);
        for(let j=-2;j<=2;j++)for(let q=-2;q<=2;q++){const k=i+j*W+q;if(line[k])n.set(from[k],(n.get(from[k])||0)+1);}
        let b=from[i];for(const[k,c]of n)if(c>n.get(b))b=k;
        if(dist(lab[b],lab[from[i]])<.05)next[i]=b;
      }
    }
    for(let y=1;y<H-1;y++)for(let x=1;x<W-1;x++){
      const i=y*W+x;if(!line[i])continue;
      if([1,-1,W,-W,W+1,W-1,1-W,-W-1].some(d=>next[i+d]===next[i]))prot[i]=1;else next[i]=idx[i];
    }
    idx=next;
  }
  // for each pixel: the second colour that, mixed in, gets closest to the original
  const alt=new Int16Array(N).fill(-1),amt=new Uint8Array(N),memo=new Map();
  for(let i=0;i<N;i++){
    const a=idx[i];if(ink&&ink[i]){alt[i]=-2;continue;}if(a<0||soft[i*4+3]<128)continue;
    const r=soft[i*4],g=soft[i*4+1],b=soft[i*4+2],key=((r>>2)<<12|(g>>2)<<6|b>>2)*256+a;
    let m=memo.get(key);
    if(!m){
      const c=oklab(r,g,b),A=lab[a];let best=1e9;m=[-1,0];
      for(const k of chosen){
        if(k===a)continue;
        const B=lab[k],v=[B[0]-A[0],B[1]-A[1],B[2]-A[2]],L=v[0]*v[0]+v[1]*v[1]+v[2]*v[2];
        const t=Math.max(0,Math.min(.5,((c[0]-A[0])*v[0]+(c[1]-A[1])*v[1]+(c[2]-A[2])*v[2])/L));
        const err=dist(c,[A[0]+t*v[0],A[1]+t*v[1],A[2]+t*v[2]])+.06*L*t*(1-t);
        if(t>.04&&err<best){best=err;m=[k,Math.round(t*255)];}
      }
      memo.set(key,m);
    }
    alt[i]=m[0];amt[i]=m[1];
  }
  let art=o.art&&artist(smooth,idx,prot,lab,rgb,chosen,o,W,H);
  if(art&&o.kd)art=carve(o.ks?sharpen(o.ko?open:o.raw,W,H,o.ks):o.ko?open:o.raw,o.ko?open:o.raw,art,prot,lab,o,W,H);
  scope.postMessage({idx,alt,amt,src:soft,W,H,art});
};
}
