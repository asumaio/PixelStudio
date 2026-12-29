// boost small details (eyes, letters) before picking colours
function sharpen(d,w,h,k){
  const N=w*h,Y=new Float32Array(N),B=new Float32Array(N),out=d.slice(),r=2;
  for(let i=0;i<N;i++)Y[i]=.3*d[i*4]+.59*d[i*4+1]+.11*d[i*4+2];
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    let s=0,n=0;
    for(let j=Math.max(0,y-r);j<=Math.min(h-1,y+r);j++)for(let i=Math.max(0,x-r);i<=Math.min(w-1,x+r);i++)if(d[(j*w+i)*4+3]>=128){s+=Y[j*w+i];n++;}
    B[y*w+x]=n?s/n:0;
  }
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const i=y*w+x;let lo=255,hi=0;
    for(let j=Math.max(0,y-1);j<=Math.min(h-1,y+1);j++)for(let q=Math.max(0,x-1);q<=Math.min(w-1,x+1);q++){const v=Y[j*w+q];if(d[(j*w+q)*4+3]>=128){if(v<lo)lo=v;if(v>hi)hi=v;}}
    // never much lighter than the neighbours: avoids white halos
    const e=Math.max(lo-18,Math.min(hi+4,Y[i]+(Y[i]-B[i])*k))-Y[i];
    for(let c=0;c<3;c++)out[i*4+c]=d[i*4+c]+e;
  }
  return out;
}
// a lone pixel whose lightness sits between its neighbours is an anti-aliasing leftover; an extreme one is detail and stays
function unblend(idx,lab,W,H){
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){
    const i=y*W+x,me=idx[i];if(me<0)continue;
    let lo=9,hi=-9,best=-1,bd=9,same=false;
    for(let j=-1;j<=1&&!same;j++)for(let q=-1;q<=1;q++){
      if(!j&&!q||x+q<0||y+j<0||x+q>=W||y+j>=H)continue;
      const k=idx[i+j*W+q];if(k<0)continue;
      if(k===me){same=true;break;}
      lo=Math.min(lo,lab[k][0]);hi=Math.max(hi,lab[k][0]);
      const v=dist(lab[k],lab[me]);if(v<bd){bd=v;best=k;}
    }
    if(!same&&best>=0&&lab[me][0]>lo&&lab[me][0]<hi)idx[i]=best;
  }
}

// merge small islands into the neighbouring colour, unless the contrast is high (eyes, highlights)
function islands(idx,lab,W,H,level){
  const N=W*H,seen=new Uint8Array(N),scale=Math.max(1,N/2e5),max=Math.round([0,2,5,10,18][level]*scale),stack=[];
  for(let s=0;s<N;s++){
    if(seen[s]||idx[s]<0)continue;
    const me=idx[s],comp=[],touch=new Map();let closed=true;
    seen[s]=1;stack.push(s);
    while(stack.length){
      const i=stack.pop();if(comp.length<=max)comp.push(i);
      for(const j of[(i+1)%W?i+1:-1,i%W?i-1:-1,i+W<N?i+W:-1,i-W]){
        if(j<0)continue;
        if(idx[j]===me){if(!seen[j]){seen[j]=1;stack.push(j);}}
        else if(idx[j]>=0&&comp.length<=max)touch.set(idx[j],(touch.get(idx[j])||0)+1);
      }
    }
    if(comp.length>max||!touch.size)continue;
    let best=-1,score=-1;
    for(const[k,n]of touch){const v=n/(.004+dist(lab[k],lab[me]));if(v>score){score=v;best=k;}}
    const limit=comp.length===1?.06:.028/Math.sqrt(Math.max(1,comp.length/scale/3));
    if(dist(lab[best],lab[me])<limit)for(const i of comp)idx[i]=best;
  }
  return idx;
}
function median(src,w,h){
  const out=src.slice(),v=new Uint8Array(9);
  for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++)for(let c=0;c<3;c++){
    let n=0;
    for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){
      const val=src[((y+j)*w+x+i)*4+c];let k=n++;
      while(k&&v[k-1]>val){v[k]=v[k-1];k--;}
      v[k]=val;
    }
    out[(y*w+x)*4+c]=v[4];
  }
  return out;
}
function kuwahara(src,w,h,r){
  const out=src.slice();
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    let best=1e18,R0,G0,B0;
    for(let q=0;q<4;q++){
      const dx=q&1?0:-r,dy=q&2?0:-r;
      let R=0,G=0,B=0,L=0,L2=0,n=0;
      for(let j=Math.max(0,y+dy),je=Math.min(h-1,y+dy+r);j<=je;j++)
        for(let i=Math.max(0,x+dx),ie=Math.min(w-1,x+dx+r);i<=ie;i++){
          const p=(j*w+i)*4,l=.3*src[p]+.59*src[p+1]+.11*src[p+2];
          R+=src[p];G+=src[p+1];B+=src[p+2];L+=l;L2+=l*l;n++;
        }
      const v=L2/n-(L/n)**2;
      if(n&&v<best){best=v;R0=R/n;G0=G/n;B0=B/n;}
    }
    const p=(y*w+x)*4;out[p]=R0;out[p+1]=G0;out[p+2]=B0;
  }
  return out;
}
// downscale by an integer factor S, keeping the dominant colour of each block
function reduce(data,W,H,S){
  const out=new Uint8ClampedArray(W*H*4),w=W*S;
  const lum=p=>.3*p[0]+.59*p[1]+.11*p[2];
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){
    const px=[];
    for(let j=0;j<S;j++)for(let i=0;i<S;i++){
      const p=((y*S+j)*w+x*S+i)*4;
      if(data[p+3]>=128)px.push([data[p],data[p+1],data[p+2]]);
    }
    if(px.length<S*S/2)continue;
    let a=px[0],b=px[0];
    for(const p of px){if(lum(p)<lum(a))a=p;if(lum(p)>lum(b))b=p;}
    let na=0,nb=0;
    for(let k=0;k<3;k++){
      const sa=[0,0,0],sb=[0,0,0];na=nb=0;
      for(const p of px){
        if(dist(p,a)<=dist(p,b)){na++;for(let c=0;c<3;c++)sa[c]+=p[c];}
        else{nb++;for(let c=0;c<3;c++)sb[c]+=p[c];}
      }
      if(na)a=sa.map(v=>v/na);
      if(nb)b=sb.map(v=>v/nb);
    }
    out.set([...(na>=nb?a:b),255],(y*W+x)*4);
  }
  return out;
}

// merge similar neighbouring pixels into a single-colour zone (keeps lines with contrast)
function regions(d,W,H,level){
  const N=W*H,par=new Int32Array(N),size=new Int32Array(N).fill(1),sum=new Float64Array(N*3);
  for(let i=0;i<N;i++){par[i]=i;sum[i*3]=d[i*4];sum[i*3+1]=d[i*4+1];sum[i*3+2]=d[i*4+2];}
  const find=i=>{while(par[i]!==i)i=par[i]=par[par[i]];return i;};
  const diff=(a,b)=>Math.max(Math.abs(d[a*4]-d[b*4]),Math.abs(d[a*4+1]-d[b*4+1]),Math.abs(d[a*4+2]-d[b*4+2]));
  const T=level*5,buckets=Array.from({length:T+1},()=>[]);
  for(let i=0;i<N;i++){
    if(d[i*4+3]<128)continue;
    for(const j of[(i+1)%W?i+1:-1,i+W<N?i+W:-1]){
      if(j<0||d[j*4+3]<128)continue;
      const df=diff(i,j);if(df<=T)buckets[df].push(i,j);
    }
  }
  for(const list of buckets)for(let e=0;e<list.length;e+=2){
    let a=find(list[e]),b=find(list[e+1]);if(a===b)continue;
    let m=0;
    for(let c=0;c<3;c++)m=Math.max(m,Math.abs(sum[a*3+c]/size[a]-sum[b*3+c]/size[b]));
    if(m>T)continue;
    if(size[a]<size[b])[a,b]=[b,a];
    par[b]=a;size[a]+=size[b];
    for(let c=0;c<3;c++)sum[a*3+c]+=sum[b*3+c];
  }
  const out=d.slice();
  for(let i=0;i<N;i++){const r=find(i);for(let c=0;c<3;c++)out[i*4+c]=sum[r*3+c]/size[r];}
  return out;
}
