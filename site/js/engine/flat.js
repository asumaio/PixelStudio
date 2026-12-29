// thin dark lines: a dip in lightness between two lighter sides, made only of black blended with them
function thinInk(d,w,h,S,z,cols){
  const N=w*h,Y=new Float32Array(N),ink=new Uint8Array(N);let n=0;
  for(let i=0;i<N;i++)Y[i]=d[i*4+3]<128?-1:.3*d[i*4]+.59*d[i*4+1]+.11*d[i*4+2];
  const reach=[...new Set([Math.max(2,Math.round(2*z)),Math.max(2,Math.round(3*z)),Math.max(2,Math.round(S*1.2))])];
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const i=y*w+x,v=Y[i];if(v<0||v>170)continue;
    out:for(const r of reach)for(const[a,b]of[[r,0],[0,r],[Math.ceil(r*.75),Math.ceil(r*.75)],[Math.ceil(r*.75),-Math.ceil(r*.75)]]){
      if(x-a<0||x+a>=w||y-Math.abs(b)<0||y+Math.abs(b)>=h)continue;
      const p=i+b*w+a,q=i-b*w-a,m=Math.min(Y[p],Y[q]);if(m<38||v>m*.74)continue;
      let lo=9,hi=0,bad=false;for(let c=0;c<3;c++){const u=d[i*4+c],s1=d[p*4+c],s2=d[q*4+c],t=Math.max(s1,s2);if(u>t+12)bad=true;if(Math.min(s1,s2)>60){const k=u/((s1+s2)/2);lo=Math.min(lo,k);hi=Math.max(hi,k);}}
      if(bad||hi-lo>.42&&lo<9)continue;
      // if the two sides alone explain the colour, there is no black there
      for(let t=0;t<=1&&!bad;t+=.125){let e=0;for(let c=0;c<3;c++)e=Math.max(e,Math.abs(d[i*4+c]-d[p*4+c]*t-d[q*4+c]*(1-t)));if(e<38)bad=true;}
      // nor when it is just a slightly darker flag colour (upscaling overshoot does that)
      for(const k of cols){const m=Math.max(...k),g=Math.max(d[i*4],d[i*4+1],d[i*4+2])/m;if(g>.66&&g<1.1&&k.every((v,c)=>Math.abs(d[i*4+c]-v*g)<42)){bad=true;break;}}
      if(bad)continue;
      ink[i]=S===1&&v>m*.5&&!(v<=Y[i+Math.sign(b)*w+Math.sign(a)]&&v<Y[i-Math.sign(b)*w-Math.sign(a)])?0:1;if(ink[i]){n++;break out;}
    }
  }
  return n>Math.max(20,Math.sqrt(N)*.2)?ink:null;
}
// flags and logos: few flat colours, no filters at all
function flat(data,W,H,S,rgb,o){
  const bins=new Map();let total=0;
  const row=W*S*4,same=(p,q)=>Math.abs(data[p]-data[q])+Math.abs(data[p+1]-data[q+1])+Math.abs(data[p+2]-data[q+2])<12;
  for(let p=0;p<data.length;p+=4){
    if(data[p+3]<128||p<row||p>=data.length-row||!(same(p,p-4)&&same(p,p+4)&&same(p,p-row)&&same(p,p+row)))continue;
    const k=(data[p]>>3)<<10|(data[p+1]>>3)<<5|data[p+2]>>3;
    let b=bins.get(k);if(!b)bins.set(k,b=[0,0,0,0]);
    b[0]++;b[1]+=data[p];b[2]+=data[p+1];b[3]+=data[p+2];total++;
  }
  // main colours: ignore the rare blends along anti-aliased edges
  const centers=[];
  for(const b of[...bins.values()].sort((a,b)=>b[0]-a[0])){
    if(b[0]<Math.max(6,total*.00004)||centers.length>=64)break;
    const lab=oklab(b[1]/b[0],b[2]/b[0],b[3]/b[0]);
    if(centers.every(c=>dist(c.lab,lab)>.004))centers.push({lab,n:b[0],rgb:[b[1]/b[0],b[2]/b[0],b[3]/b[0]]});
  }
  const cache=new Map(),N=W*H,label=new Int16Array(W*S*H*S).fill(-1),w=W*S,h=H*S;
  const core=new Int16Array(w*h).fill(-1),labs=[];
  for(let i=0;i<label.length;i++){
    const p=i*4;if(data[p+3]<128)continue;
    const k=(data[p]>>2)<<12|(data[p+1]>>2)<<6|data[p+2]>>2;
    let best=cache.get(k);
    if(best===undefined){
      const lab=oklab(data[p],data[p+1],data[p+2]);
      best=0;centers.forEach((c,j)=>{if(dist(c.lab,lab)<dist(centers[best].lab,lab))best=j;});
      cache.set(k,best);
    }
    label[i]=best;
    labs[k]??=oklab(data[p],data[p+1],data[p+2]);
    if(dist(labs[k],centers[best].lab)<.002)core[i]=best;
  }
  const line=o.ti?thinInk(data,w,h,S,o.z,centers.map(c=>c.rgb).filter(c=>Math.max(...c)>60)):null,R=S*2,step=Math.max(1,S>>1);
  let near=null;
  if(line){ // under the stroke and its soft margin goes the colour of the nearest zone
    const pad=Math.max(1,Math.round(1.2*o.z));near=line.slice();let f=[];for(let i=0;i<near.length;i++)if(line[i])f.push(i);
    const nb=i=>[(i+1)%w?i+1:-1,i%w?i-1:-1,i+w<w*h?i+w:-1,i-w];
    for(let r=0;r<pad;r++){const g=[];for(const i of f)for(const j of nb(i))if(j>=0&&!near[j]&&core[j]<0){near[j]=1;g.push(j);}f=g;}
    f=[];const got=new Uint8Array(w*h);
    for(let i=0;i<near.length;i++)if(near[i]){core[i]=-1;}
    for(let i=0;i<near.length;i++)if(!near[i]&&core[i]>=0&&nb(i).some(j=>j>=0&&near[j]))f.push(i);
    while(f.length){const g=[];for(const i of f)for(const j of nb(i))if(j>=0&&near[j]&&!got[j]&&label[j]>=0){got[j]=1;label[j]=label[i];g.push(j);}f=g;}
  }
  for(let i=0;i<label.length;i++){
    if(label[i]<0||core[i]>=0||near&&near[i])continue;
    const x=i%w,y=i/w|0,p=i*4,lab=labs[(data[p]>>2)<<12|(data[p+1]>>2)<<6|data[p+2]>>2];
    let best=-1,bd=1e9;
    for(let j=Math.max(0,y-R);j<=Math.min(h-1,y+R);j+=step)for(let q=Math.max(0,x-R);q<=Math.min(w-1,x+R);q+=step){
      const c=core[j*w+q];if(c<0||c===best)continue;
      const d=dist(lab,centers[c].lab);if(d<bd){bd=d;best=c;}
    }
    if(best>=0)label[i]=best;
  }
  // specks of a rare colour (the dots on the shields) erased by smoothing: each isolated peak is worth one pixel
  const dot=new Map();
  if(o.fx){
    const r=Math.max(2,Math.round(S*o.fr)),big=centers.map((c,k)=>k).filter(k=>centers[k].n>total*.002);
    const at=i=>labs[(data[i*4]>>2)<<12|(data[i*4+1]>>2)<<6|data[i*4+2]>>2];
    for(let y=r;y<h-r;y++)for(let x=r;x<w-r;x++){
      const i=y*w+x,n=label[i];if(n<0||core[i]>=0||near&&near[i]||[r,-r,r*w,-r*w].some(q=>label[i+q]!==n))continue;
      const c=at(i),e=centers[n].lab,d=c[0]-e[0];if(Math.abs(d)<o.ft)continue;
      const sg=Math.sign(d);let top=true;
      for(let j=-r;j<=r&&top;j++)for(let q=-r;q<=r;q++){const u=i+j*w+q;if(label[u]<0||u===i)continue;const v=(at(u)[0]-c[0])*sg;if(v>1e-6||v>-1e-6&&u<i){top=false;break;}}
      if(!top||[r,-r,r*w,-r*w].some(q=>(c[0]-at(i+q)[0])*sg<o.ft*.4))continue;
      const t=c.map((v,q)=>v+o.fx*(v-e[q]));let b=n,bd=1e9;for(const k of big){const v=dist(t,centers[k].lab);if(v<bd){bd=v;b=k;}}
      if(b!==n)dot.set((y/S|0)*W+(x/S|0),b);
    }
  }
  // each final pixel takes the majority colour; rare colours get a small bonus
  const weight=centers.map(c=>(c.n/total)**-.15),count=new Float32Array(centers.length+1);
  const match=matcher(o);
  const lab=rgb.map(c=>oklab(...c));
  const pal=centers.map(c=>lab.reduce((best,l,k)=>match(c.lab,l)<match(c.lab,lab[best])?k:best,0));
  if(o.sp){
    const K=centers.length,touch=new Uint32Array(K*K),size=new Uint32Array(K),solid=new Uint32Array(K),far=R*2;
    for(let y=0;y<h;y+=step)for(let x=0;x<w-R-1;x+=step){const a=core[y*w+x];if(a<0)continue;size[a]++;if(x>=far&&x+far<w&&y>=far&&y+far<h&&core[y*w+x-far]===a&&core[y*w+x+far]===a&&core[(y-far)*w+x]===a&&core[(y+far)*w+x]===a)solid[a]++;
      for(const u of[y*w+x+R,y+R<h?(y+R)*w+x:-1]){const b=u<0?-1:core[u];if(b>=0&&b!==a){touch[a*K+b]++;touch[b*K+a]++;}}}
    let all=0;for(const v of size)all+=v;const order=centers.map((c,k)=>k).sort((a,b)=>size[b]-size[a]);
    for(let i=1;i<K;i++){
      const k=order[i];if(size[k]<all*.004)break;if(solid[k]<size[k]*.35)continue;
      const near=order.slice(0,i).filter(q=>touch[k*K+q]>Math.sqrt(size[k])*.5),clash=near.find(q=>pal[q]===pal[k]&&dist(centers[q].lab,centers[k].lab)>o.sp);
      if(clash===undefined)continue;
      const up=Math.sign(centers[k].lab[0]-centers[clash].lab[0]);let b=-1,bd=o.sm;
      for(let c=0;c<lab.length;c++){if((lab[c][0]-lab[pal[clash]][0])*up<.05||near.some(q=>pal[q]===c))continue;const v=match(centers[k].lab,lab[c])+Math.max(0,chr(lab[c])-chr(centers[k].lab)-.02);if(v<bd){bd=v;b=c;}}
      if(b>=0)pal[k]=b;
    }
  }
  const idx=new Int16Array(N).fill(-1),seen=[];
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){
    let empty=0,best=-1,sum=0;seen.length=0;
    for(let j=0;j<S;j++)for(let i=0;i<S;i++){
      const l=label[(y*S+j)*W*S+x*S+i];
      if(l<0){empty++;continue;}
      if(!count[l])seen.push(l);
      count[l]+=weight[l];
    }
    for(const l of seen)if(best<0||count[l]>count[best])best=l;
    for(const l of seen)sum+=count[l];
    const mixed=best>=0&&count[best]<sum*.42;
    for(const l of seen)count[l]=0;
    if(best<0||empty>S*S/2)continue;
    idx[y*W+x]=pal[best];
    if(dot.has(y*W+x)){idx[y*W+x]=pal[dot.get(y*W+x)];continue;}
    if(mixed){
      let r=0,g=0,b=0,n=0;
      for(let j=0;j<S;j++)for(let i=0;i<S;i++){const p=((y*S+j)*W*S+x*S+i)*4;if(data[p+3]>=128){r+=data[p];g+=data[p+1];b+=data[p+2];n++;}}
      const c=oklab(r/n,g/n,b/n);idx[y*W+x]=lab.reduce((q,l,k)=>match(c,l)<match(c,lab[q])?k:q,0);
    }
  }
  if(line){
    const own=idx.slice(),f=new Float32Array(N);for(let i=0;i<line.length;i++)if(line[i])f[((i/w|0)/S|0)*W+((i%w)/S|0)]+=1/(S*S);
    // stroke colour: the darkest blend found there
    const dark=[];for(let i=0;i<line.length;i+=1+(line.length/2e6|0))if(line[i])dark.push(labs[(data[i*4]>>2)<<12|(data[i*4+1]>>2)<<6|data[i*4+2]>>2]);
    dark.sort((a,b)=>a[0]-b[0]);const k0=dark[dark.length*.03|0],c0=[Math.max(0,k0[0]-.12),k0[1]*.4,k0[2]*.4],pen=lab.reduce((b,l,k)=>match(c0,l)<match(c0,lab[b])?k:b,0);
    const thin=S===1?line:shrinkInk(line,W,H,S),out=new Uint8Array(N);
    if(o.zo>.6)for(let i=0;i<N;i++)out[i]=thin[i];
    else{
      // small size: the outline goes on the darker side, so it doesn't eat the shape
      const M=lab.length,has=new Uint32Array(M*M),tot=new Uint32Array(M*M);
      for(let i=0;i<N;i++)for(const j of[(i+1)%W?i+1:-1,i+W<N?i+W:-1])if(j>=0&&own[i]>=0&&own[j]>=0&&own[i]!==own[j]){const k=Math.min(own[i],own[j])*M+Math.max(own[i],own[j]);tot[k]++;if(f[i]+f[j]>=.09)has[k]++;}
      for(let y=0;y<H;y++)for(let x=0;x<W;x++){
        const i=y*W+x;if(own[i]<0)continue;
        for(const j of[x+1<W?i+1:-1,x?i-1:-1,y+1<H?i+W:-1,y?i-W:-1]){
          if(j<0||own[j]<0||own[j]===own[i]||lab[own[i]][0]>=lab[own[j]][0])continue;
          const k=Math.min(own[i],own[j])*M+Math.max(own[i],own[j]);if(has[k]>=tot[k]*.6&&f[i]+f[j]>=.02){out[i]=1;break;}
        }
      }
      // inner lines only where colour is left on both sides
      const beside=new Uint8Array(N),keep=new Uint8Array(N);
      for(let y=1;y<H-1;y++)for(let x=1;x<W-1;x++){const i=y*W+x;if(thin[i])for(let b=-1;b<=1&&!beside[i];b++)for(let a=-1;a<=1;a++)if(out[i+b*W+a]){beside[i]=1;break;}}
      for(let y=5;y<H-5;y++)for(let x=5;x<W-5;x++){const i=y*W+x;if(!thin[i]||out[i])continue;let n=0,m=0;for(let b=-5;b<=5;b++)for(let a=-5;a<=5;a++){const u=i+b*W+a;if(thin[u]&&!(out[u]&&!thin[u])){n++;m+=beside[u];}}if(m<n*(o.zo>.42?o.ib:.1)&&n<(o.zo>.42?46:13))keep[i]=1;}
      const done=new Uint8Array(N);for(let s0=0;s0<N;s0++){if(!keep[s0]||done[s0])continue;const c=[s0];done[s0]=1;for(let q=0;q<c.length;q++)for(let b=-1;b<=1;b++)for(let a=-1;a<=1;a++){const u=c[q]+b*W+a;if(keep[u]&&!done[u]){done[u]=1;c.push(u);}}if(c.length>=14)for(const i of c)out[i]=1;}
    }
    for(let i=0;i<N;i++)if(out[i]&&idx[i]>=0)idx[i]=pen;
    o.lined=true;
  }
  return idx;
}
