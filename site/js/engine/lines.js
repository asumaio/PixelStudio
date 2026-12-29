// lift the dark stroke out and paint under it with the neighbouring colours (no halos)
function splitInk(d,w,h,level,pad){
  const N=w*h,ink=new Uint8Array(N),dist2=new Uint8Array(N),T=toe(.16+level*.045);
  let edge=[];
  for(let i=0;i<N;i++)if(d[i*4+3]>=128&&oklab(d[i*4],d[i*4+1],d[i*4+2])[0]<T)ink[i]=1;
  // a wide dark area is not a stroke: count darks and light around it with summed-area tables
  const w1=w+1,sum=new Float64Array(w1*(h+1)),lum=new Float64Array(w1*(h+1)),R=Math.round(pad*1.75);
  for(let y=0;y<h;y++){let a=0,b=0;for(let x=0;x<w;x++){const i=y*w+x;a+=ink[i];if(!ink[i])b+=.3*d[i*4]+.59*d[i*4+1]+.11*d[i*4+2];sum[(y+1)*w1+x+1]=sum[y*w1+x+1]+a;lum[(y+1)*w1+x+1]=lum[y*w1+x+1]+b;}}
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const i=y*w+x;if(!ink[i])continue;
    const x0=Math.max(0,x-R),y0=Math.max(0,y-R),x1=Math.min(w,x+R+1),y1=Math.min(h,y+R+1),box=m=>m[y1*w1+x1]-m[y0*w1+x1]-m[y1*w1+x0]+m[y0*w1+x0];
    const n=(x1-x0)*(y1-y0),k=box(sum);
    if(k>n*.62||box(lum)/Math.max(1,n-k)<95)ink[i]=0;
  }
  const around=i=>[(i+1)%w?i+1:-1,i%w?i-1:-1,i+w<N?i+w:-1,i-w];
  // anti-aliasing margin around the stroke
  const hole=ink.slice();
  let front=[];
  for(let i=0;i<N;i++)if(ink[i])front.push(i);
  for(let r=0;r<pad;r++){
    const next=[];
    for(const i of front)for(const j of around(i))if(j>=0&&!hole[j]){
      const c=oklab(d[j*4],d[j*4+1],d[j*4+2]);
      if(c[0]>.55&&Math.hypot(c[1],c[2])>.095)continue; // vivid colours (e.g. a golden thread) stay
      hole[j]=1;next.push(j);
    }
    front=next;
  }
  for(let i=0;i<N;i++)if(hole[i]&&around(i).some(j=>j>=0&&!hole[j]))edge.push(i);
  const out=d.slice();
  while(edge.length){
    const next=[];
    for(const i of edge){
      if(!hole[i])continue;
      const j=around(i).find(j=>j>=0&&!hole[j]);
      if(j===undefined)continue;
      for(let c=0;c<4;c++)out[i*4+c]=out[j*4+c];
      dist2[i]=1;
    }
    for(const i of edge)if(dist2[i]){hole[i]=0;}
    for(const i of edge)for(const j of around(i))if(j>=0&&hole[j]&&!dist2[j])next.push(j);
    edge=[...new Set(next)];
  }
  return[out,ink];
}
// downscale the stroke to the final size: thin lines stay continuous and 1 pixel wide
function shrinkInk(ink,W,H,S){
  const N=W*H,f=new Float32Array(N),out=new Uint8Array(N);
  for(let y=0;y<H*S;y++)for(let x=0;x<W*S;x++)f[(y/S|0)*W+(x/S|0)]+=ink[y*W*S+x]/(S*S);
  if(S===1){
    for(let y=0;y<H;y++)for(let x=0;x<W;x++){
      let n=0;
      for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++)n+=ink[Math.min(H-1,Math.max(0,y+j))*W+Math.min(W-1,Math.max(0,x+i))];
      out[y*W+x]=n>=5||(ink[y*W+x]&&n>=3)?1:0;
    }
    return out;
  }
  const get=(x,y)=>x<0||y<0||x>=W||y>=H?0:f[y*W+x];
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){
    const v=f[y*W+x];
    const ridge=(v>=get(x-1,y)&&v>get(x+1,y))||(v>=get(x,y-1)&&v>get(x,y+1));
    out[y*W+x]=v>=.5||(v>=.22&&ridge)?1:0;
  }
  // "pixel perfect": remove L corners that thicken diagonals
  const on=(x,y)=>x>=0&&y>=0&&x<W&&y<H&&out[y*W+x];
  // close 1 pixel gaps when the line continues on both sides
  const fill=[];
  for(let y=1;y<H-1;y++)for(let x=1;x<W-1;x++){
    const i=y*W+x;if(out[i]||f[i]<.1)continue;
    if([[1,0],[0,1],[1,1],[1,-1]].some(([a,b])=>out[i+b*W+a]&&out[i-b*W-a])&&around8(i)<=3)fill.push(i);
  }
  function around8(i){let n=0;for(const j of[1,-1,W,-W,W+1,W-1,-W+1,-W-1])n+=out[i+j];return n;}
  for(const i of fill)out[i]=1;
  // 1 or 2 pixel fragments are noise, not stroke
  const seen=new Uint8Array(N);
  for(let s=0;s<N;s++){
    if(!out[s]||seen[s])continue;
    const comp=[s];seen[s]=1;
    for(let q=0;q<comp.length;q++){
      const i=comp[q],x=i%W,y=i/W|0;
      for(let b=-1;b<=1;b++)for(let a=-1;a<=1;a++)if(on(x+a,y+b)&&!seen[i+b*W+a]){seen[i+b*W+a]=1;comp.push(i+b*W+a);}
    }
    if(comp.length<3){let m=0;for(const i of comp)m+=f[i];if(m<comp.length*.6)for(const i of comp)out[i]=0;}
  }
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){
    if(!out[y*W+x]||f[y*W+x]>=.75)continue;
    const l=on(x-1,y),r=on(x+1,y),u=on(x,y-1),d=on(x,y+1);
    if(l+r===1&&u+d===1&&!on(x+(l?1:-1),y+(u?1:-1)))out[y*W+x]=0;
  }
  return out;
}

// thin lines of the original that the cleanup would erase: only long, continuous ones are kept
function fineLines(data,W,H,S,power){
  const N=W*H,m=new Float32Array(N*3),L=new Float32Array(N),v=new Float32Array(N),cut=new Uint8Array(N),out=new Uint8Array(N),f=S*S;
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){
    let r=0,g=0,b=0,n=0;
    for(let j=0;j<S;j++)for(let i=0;i<S;i++){const p=((y*S+j)*W*S+x*S+i)*4;if(data[p+3]>=128){r+=data[p];g+=data[p+1];b+=data[p+2];n++;}}
    const i=y*W+x;if(n<f/2){L[i]=-1;continue;}
    const c=oklab(r/n,g/n,b/n);m.set(c,i*3);L[i]=c[0];
  }
  // bottom of a valley: darker than both sides
  for(let y=2;y<H-2;y++)for(let x=2;x<W-2;x++){
    const i=y*W+x;if(L[i]<0)continue;
    for(const d of[1,W,W+1,W-1]){
      const a=Math.max(L[i-d],L[i-2*d]),b=Math.max(L[i+d],L[i+2*d]),k=Math.min(a,b)-L[i];
      if(L[i]<=L[i-d]&&L[i]<L[i+d]&&k>v[i]&&Math.abs(a-b)<.25)v[i]=k;
    }
  }
  const lo=.028/power,hi=.055/power,min=Math.max(6,Math.round(Math.min(W,H)*.025));
  for(let s=0;s<N;s++){
    if(cut[s]||v[s]<hi)continue;
    const comp=[s];cut[s]=1;let x0=W,x1=0,y0=H,y1=0;
    for(let q=0;q<comp.length;q++){
      const i=comp[q],x=i%W,y=i/W|0;x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);
      for(const d of[1,-1,W,-W,W+1,W-1,1-W,-W-1])if(!cut[i+d]&&v[i+d]>lo){cut[i+d]=1;comp.push(i+d);}
    }
    const len=Math.max(x1-x0,y1-y0)+1;
    if(len>=min)for(const i of comp)out[i]=1;
  }
  // a line is 1 pixel wide: remove L corners
  for(let y=1;y<H-1;y++)for(let x=1;x<W-1;x++){
    const i=y*W+x;if(!out[i])continue;const l=out[i-1],r=out[i+1],u=out[i-W],d=out[i+W];
    if(l+r===1&&u+d===1&&!out[i+(l?1:-1)+(u?W:-W)])out[i]=0;
  }
  return{on:out,m,v};
}
