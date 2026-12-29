// Artist shading: each zone gets a solid colour or a regular mix of two close colours.
// Returns, per pixel, colours a/b (b is the darker one) and how many eighths of b to use; -1 = leave as is.
function artist(src,idx,prot,lab,rgb,chosen,o,W,H){
  const N=W*H,A=new Int16Array(N).fill(-1),B=new Int16Array(N).fill(-1),lev=new Uint8Array(N),power=o.mix||1;
  let P=new Float32Array(N*3);
  for(let i=0;i<N;i++)if(src[i*4+3]>=128)P.set(oklab(src[i*4],src[i*4+1],src[i*4+2]),i*3);
  // smooth gradients without crossing edges
  const T=.006,R=3;
  for(let it=0;it<4;it++){
    const Q=new Float32Array(N*3),st=it%2?W:1;
    for(let y=0;y<H;y++)for(let x=0;x<W;x++){
      const i=y*W+x,p=i*3;if(idx[i]<0)continue;
      const l=P[p],a=P[p+1],b=P[p+2],pos=it%2?y:x,end=it%2?H:W;let n=0,L=0,U=0,V=0;
      for(let r=-R;r<=R;r++){
        if(pos+r<0||pos+r>=end||idx[i+r*st]<0)continue;
        const q=(i+r*st)*3,w=1-((P[q]-l)**2+(P[q+1]-a)**2+(P[q+2]-b)**2)/T;
        if(w>0){n+=w;L+=w*P[q];U+=w*P[q+1];V+=w*P[q+2];}
      }
      Q[p]=L/n;Q[p+1]=U/n;Q[p+2]=V/n;
    }
    P=Q;
  }
  const match=matcher(o),lin=v=>(v/=255)<=.04045?v/12.92:((v+.055)/1.055)**2.4,un=v=>255*(v<=.0031308?12.92*v:1.055*v**(1/2.4)-.055);
  const light=rgb.map(c=>c.map(lin)),mixes=new Map(),labels=[],ids=new Map(),memo=new Map();
  const mixed=(a,b,l)=>{
    const k=(a*256+b)*8+l;let m=mixes.get(k);
    if(!m)mixes.set(k,m=oklab(...[0,1,2].map(c=>un(light[a][c]*(1-l/8)+light[b][c]*l/8))));
    return m;
  };
  const label=v=>{
    const k=v.join();let id=ids.get(k);
    if(id===undefined){ids.set(k,id=labels.length);labels.push({v,lab:v[1]<0?lab[v[0]]:mixed(...v)});}
    return id;
  };
  const pair=(own,k,l)=>lab[own][0]>=lab[k][0]?[own,k,l]:[k,own,8-l]; // l = eighths of k
  const gap=(a,b)=>(lab[a][0]-lab[b][0])**2+3*((lab[a][1]-lab[b][1])**2+(lab[a][2]-lab[b][2])**2);
  const around=(i,f)=>{const x=i%W;if(x<W-1)f(i+1);if(x)f(i-1);if(i+W<N)f(i+W);if(i>=W)f(i-W);};
  // 1. outlines and details never get dots
  const hard=new Uint8Array(N);
  for(let i=0;i<N;i++){
    if(idx[i]<0||prot&&prot[i]){hard[i]=1;continue;}
    const p=i*3;around(i,j=>{if(idx[j]<0||(P[j*3]-P[p])**2+(P[j*3+1]-P[p+1])**2+(P[j*3+2]-P[p+2])**2>.0045)hard[i]=1;});
  }
  const shade=(c,m)=>o.dk*(m<1?o.dg:1)*Math.max(0,1-c[0]/.3)*Math.max(0,1-o.dc*Math.max(0,chr(c)-.015)); // dark backgrounds stay flat: black with grey shimmers too much
  // 2. extended palette: solid colours + regular two-colour mixes (25, 50 and 75%)
  const tint=(a,b)=>o.tn*Math.max(0,(a[1]-b[1])**2+(a[2]-b[2])**2-(chr(a)-chr(b))**2)+(a[1]>0&&a[2]>0&&b[1]>0&&b[2]>0?o.cn*Math.max(0,Math.abs(chr(a)-chr(b))-.05)**2:0); // two very different tones side by side strain the eye
  // where the image has volume (a real gradient with no edges inside) dots are cheap; on flat areas the solid colour wins
  const slope=new Uint8Array(N),far=Math.max(5,Math.round(Math.min(W,H)*.03));
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){
    const i=y*W+x;if(hard[i])continue;let g=0;
    for(const[st,pos,end]of[[1,x,W],[W,y,H]]){
      let a=i,b=i;
      for(let r=1;r<=far;r++){if(pos-r>=0&&a===i-(r-1)*st&&!hard[i-r*st])a=i-r*st;if(pos+r<end&&b===i+(r-1)*st&&!hard[i+r*st])b=i+r*st;}
      const n=(b-a)/st;if(n<far)continue;
      const k=2*far/n;g+=((P[a*3]-P[b*3])**2+2*(P[a*3+1]-P[b*3+1])**2+2*(P[a*3+2]-P[b*3+2])**2)*k*k;
    }
    if(g>o.sl)slope[i]=1;
  }
  // warm highlights (skin, wood) never take a grey that would darken them
  const grey=lab.map(l=>chr(l)<.012&&l[0]<.97),warm=c=>c[0]>.72&&c[1]>.003&&c[2]>.008&&chr(c)>.016?o.gy:0;
  const tinge=(c,e)=>e.pen&&chr(c)<.024&&c[2]>.001?(o.gd||0)*Math.min(.1,Math.abs(chr(lab[e.v[0]])-chr(lab[e.v[1]]))):0;
  const V=[];
  for(let a=0;a<lab.length;a++){
    V.push({v:[a,-1,0],lab:lab[a],pen:0,mix:0,g:0});
    for(let b=0;b<lab.length;b++){
      if(a===b||lab[a][0]<lab[b][0]||lab[a][0]===lab[b][0]&&a>b)continue;
      const g=gap(a,b)+6*((lab[a][1]-lab[b][1])**2+(lab[a][2]-lab[b][2])**2)+tint(lab[a],lab[b]);if(g>.26)continue;
      for(const l of[2,4,6])V.push({v:[a,b,l],lab:mixed(a,b,l),pen:((o.flat?.008:.017)*g+(l===4?0:.0003)+o.vd*Math.max(0,lab[a][0]-lab[b][0]-.12)**2)/power,g:grey[a]||grey[b]?1:0,mix:(o.flat?.0002:o.pen)/power});
    }
  }
  // 3. image colours (already smoothed) and the three best options for each
  const bins=new Map(),bin=new Int32Array(N).fill(-1),cols=[];
  for(let i=0;i<N;i++){
    if(hard[i])continue;
    const p=i*3,k=Math.round(P[p]*90)*65536+Math.round((P[p+1]+.5)*90)*256+Math.round((P[p+2]+.5)*90)+slope[i]*16777216;
    let m=bins.get(k);if(m===undefined){bins.set(k,m=cols.length);cols.push({n:0,s:[0,0,0],m:slope[i]?.25:1});}
    const c=cols[m];c.n++;c.s[0]+=P[p];c.s[1]+=P[p+1];c.s[2]+=P[p+2];bin[i]=m;
  }
  const pool=new Set();
  for(const c of cols){
    c.lab=c.s.map(v=>v/c.n);const wm=warm(c.lab),dark=shade(c.lab,c.m),top=[[9,0],[9,0],[9,0]];
    for(let k=0;k<V.length;k++){
      const e=V[k],L=e.lab[0]-c.lab[0];if(o.wl*L*L+e.pen+e.mix*c.m>top[2][0])continue;
      const d=match(c.lab,e.lab)+e.pen+e.mix*c.m+tinge(c.lab,e)+(e.pen?dark+(e.lab[0]<c.lab[0]-.035?e.g*wm:0):0);
      if(d<top[2][0]){top[2]=[d,k];top.sort((x,y)=>x[0]-y[0]);}
    }
    for(const t of top)pool.add(t[1]);
  }
  // 4. a small, coherent set, so shadows always reuse the same pairs
  const opts=[...pool].map(k=>V[k]),big=cols.slice().sort((a,b)=>b.n-a.n).slice(0,1200);
  const cost=opts.map(e=>Float32Array.from(big,c=>match(c.lab,e.lab)+e.pen+e.mix*c.m+tinge(c.lab,e)+(e.pen&&shade(c.lab,c.m)+(e.lab[0]<c.lab[0]-.035?e.g*warm(c.lab):0)))),cur=new Float32Array(big.length).fill(1),use=[];
  let first=0;
  const add=k=>{if(use.includes(opts[k]))return;use.push(opts[k]);cost[k].forEach((v,i)=>{if(v<cur[i])cur[i]=v;});};
  for(let i=0;i<Math.min(10,big.length);i++){if(big[i].n<N*.02)break;let b=0;for(let k=1;k<opts.length;k++)if(cost[k][i]<cost[b][i])b=k;add(b);} // large areas always get the right colour
  while(use.length<Math.min(48,opts.length)){
    let bk=-1,bg=0;
    for(let k=0;k<opts.length;k++){let g=0;const C=cost[k];for(let i=0;i<big.length;i++)if(C[i]<cur[i])g+=(cur[i]-C[i])*Math.sqrt(big[i].n);if(g>bg){bg=g;bk=k;}}
    if(bk<0)break;
    first=Math.max(first,bg);
    if(use.length>5&&bg<first*.0002)break;
    use.push(opts[bk]);cost[bk].forEach((v,i)=>{if(v<cur[i])cur[i]=v;});
  }
  const pick=cols.map(c=>{let b=use[0],bd=9;for(const e of use){const d=match(c.lab,e.lab)+e.pen+e.mix*c.m+tinge(c.lab,e)+(e.pen&&shade(c.lab,c.m)+(e.lab[0]<c.lab[0]-.035?e.g*warm(c.lab):0));if(d<bd){bd=d;b=e;}}return b?label(b.v):-1;});
  let id=Int32Array.from(bin,b=>b<0?-1:pick[b]);
  // bands with clean margins instead of noise
  const count=new Uint16Array(labels.length);
  for(let it=0;it<3;it++){
    const next=id.slice();
    for(let y=0;y<H;y++)for(let x=0;x<W;x++){
      const i=y*W+x,me=id[i];if(me<0)continue;
      if((x+1>=W||id[i+1]===me)&&(!x||id[i-1]===me)&&(y+1>=H||id[i+W]===me)&&(!y||id[i-W]===me))continue;
      const seen=[];let best=me;
      for(let j=Math.max(0,y-2);j<=Math.min(H-1,y+2);j++)for(let q=Math.max(0,x-2);q<=Math.min(W-1,x+2);q++){const k=id[j*W+q];if(k>=0&&!count[k]++)seen.push(k);}
      for(const k of seen)if(count[k]>count[best])best=k;
      for(const k of seen)count[k]=0;
      next[i]=best;
    }
    id=next;
  }
  const min=Math.round(14*Math.max(1,N/2e5)),done=new Uint8Array(N),area=new Uint32Array(labels.length);real=new Float64Array(labels.length*3);for(let i=0;i<N;i++){const k=id[i];if(k>=0){area[k]++;for(let q=0;q<3;q++)real[k*3+q]+=P[i*3+q];}}
  for(let s=0;s<N;s++){
    if(done[s]||id[s]<0)continue;
    const me=id[s],comp=[s],touch=new Map();done[s]=1;
    for(let q=0;q<comp.length;q++){
      const i=comp[q];
      for(const j of[(i+1)%W?i+1:-1,i%W?i-1:-1,i+W<N?i+W:-1,i-W]){
        if(j<0||id[j]<0)continue;
        if(id[j]!==me)touch.set(id[j],(touch.get(id[j])||0)+1);else if(!done[j]){done[j]=1;comp.push(j);}
      }
    }
    let inner=0;for(const i of comp){const x=i%W;if(x&&x<W-1&&i>=W&&i+W<N&&id[i-1]===me&&id[i+1]===me&&id[i-W]===me&&id[i+W]===me)inner++;}
    const tiny=comp.length<min,thin=inner<comp.length*.3; // thin strips are anti-aliasing leftovers, not zones
    if(comp.length>=min*4&&!thin){
      // flat surface: one decision only, solid or patterned, never patches of both
      let sl=0;const own=[0,0,0];for(const i of comp){sl+=slope[i];for(let q=0;q<3;q++)own[q]+=P[i*3+q];}if(sl>comp.length*.5)continue;
      const mine=labels[me].v;let to=-1,far=o.jn;
      for(const[k,n]of touch){
        const v=labels[k].v,common=v[0]===mine[0]||v[2]&&v[1]===mine[0]||mine[2]&&(mine[1]===v[0]||v[2]&&mine[1]===v[1]);
        if(!common||n<Math.sqrt(comp.length)*.4)continue;
        if(!mine[2]?area[k]*.4<area[me]:area[k]<area[me]*(v[2]?1:.4))continue; // when in doubt the solid colour wins
        const p=k*3;let d=0;for(let q=0;q<3;q++)d+=(real[p+q]/area[k]-own[q]/comp.length)**2;if(d<far){far=d;to=k;}
      }
      if(to>=0)for(const i of comp)id[i]=to;
      continue;
    }
    let best=-1,bs=0;
    for(const[k,n]of touch){const v=n/(.002+dist(labels[k].lab,labels[me].lab));if(v>bs){bs=v;best=k;}}
    if(best>=0&&dist(labels[best].lab,labels[me].lab)<(thin?.03:tiny?.02:.007))for(const i of comp)id[i]=best;
    else if(tiny)for(const i of comp)id[i]=-1;
  }
  // dots only where a pattern fits: nothing on strips under 3 pixels
  const dots=i=>id[i]>=0&&labels[id[i]].v[2]>0,keep=new Uint8Array(N);
  for(let y=1;y<H-1;y++)for(let x=1;x<W-1;x++){
    const i=y*W+x;let ok=true;
    for(let j=-1;j<=1&&ok;j++)for(let q=-1;q<=1;q++)if(!dots(i+j*W+q)){ok=false;break;}
    if(ok)for(let j=-1;j<=1;j++)for(let q=-1;q<=1;q++)keep[i+j*W+q]=1;
  }
  // a pattern needs room to read as a colour: zones too narrow for it stay solid
  if(o.rm>1){
    const D=new Uint16Array(N),seen=new Uint8Array(N);
    for(let i=0;i<N;i++)if(keep[i])D[i]=i%W&&i>=W?1+Math.min(D[i-1],D[i-W],D[i-W-1]):1;
    for(let s=0;s<N;s++){
      if(seen[s]||!keep[s])continue;
      const comp=[s];seen[s]=1;let wide=0;
      for(let q=0;q<comp.length;q++){const i=comp[q];if(D[i]>wide)wide=D[i];around(i,j=>{if(keep[j]&&!seen[j]&&id[j]===id[s]){seen[j]=1;comp.push(j);}});}
      if(wide<o.rm)for(const i of comp)keep[i]=0;
    }
  }
  // tight corners next to an outline keep the zone pattern instead of falling back to solid
  for(let it=0;it<3;it++){const was=keep.slice();for(let i=0;i<N;i++)if(!keep[i]&&dots(i))around(i,j=>{if(was[j]&&id[j]===id[i])keep[i]=1;});}
  // anti-aliasing leftovers next to a zone join that zone (no halos around letters)
  for(let it=0;it<10;it++){
    const from=id.slice();
    for(let i=0;i<N;i++){
      if(from[i]>=0||idx[i]<0||prot&&prot[i])continue;
      const p=i*3,c=[P[p],P[p+1],P[p+2]];let bd=match(c,lab[idx[i]])*.9+.0004,bk=-1;
      around(i,j=>{if(from[j]<0||labels[from[j]].v[2]&&!keep[j])return;const l=labels[from[j]],d=l.v[2]&&idx[j]===idx[i]?-1:it>1?9:match(c,l.lab);if(d<bd){bd=d;bk=from[j];}});
      if(bk>=0){id[i]=bk;keep[i]=1;}
    }
  }
  // closed pockets between letters: the same base colour gets the same pattern as elsewhere in the image
  const usual=lab.map(()=>new Map()),total=new Uint32Array(lab.length);
  for(let i=0;i<N;i++)if(id[i]>=0&&idx[i]>=0&&(keep[i]||!labels[id[i]].v[2])){total[idx[i]]++;const m=usual[idx[i]];m.set(id[i],(m.get(id[i])||0)+1);}
  const norm=usual.map((m,k)=>{let b=-1,n=0;for(const[l,c]of m)if(c>n){n=c;b=l;}return b>=0&&labels[b].v[2]&&n>total[k]*.8&&n>N*.1?b:-1;});
  for(let i=0;i<N;i++)if(idx[i]>=0&&norm[idx[i]]>=0&&id[i]!==norm[idx[i]]&&(id[i]<0||!keep[i])&&!(prot&&prot[i])){id[i]=norm[idx[i]];keep[i]=1;}
  for(let i=0;i<N;i++){
    if(id[i]<0)continue;
    const[a,b,l]=labels[id[i]].v;
    if(!l)A[i]=a;else if(keep[i]){A[i]=a;B[i]=b;lev[i]=l;} // the rest stays as in the clean conversion
  }
  // whatever stayed solid follows the same rule: light skin never falls to grey
  for(let i=0;i<N;i++){
    const k=A[i]>=0?A[i]:idx[i];if(k<0||lev[i]||!grey[k]||prot&&prot[i])continue;
    const p=i*3,c=[P[p],P[p+1],P[p+2]];const pink=c[0]>.72&&c[1]>.015&&chr(c)>.021&&c[1]>Math.abs(c[2]);if(!pink&&(!warm(c)||chr(c)<.03||c[2]<Math.abs(c[1])))continue;
    let b=k,bd=9;for(let q=0;q<lab.length;q++)if(!grey[q]&&lab[q][0]<.97&&(!pink||lab[q][1]>.01&&chr(lab[q])<.09)){const d=match(c,lab[q]);if(d<bd){bd=d;b=q;}}
    A[i]=b;
  }
  if(o.rp){const r=ramps(o.raw,W,H,lab,prot,o);for(let i=0;i<N;i++)if(r[i]>=0&&idx[i]>=0){A[i]=r[i];B[i]=-1;lev[i]=0;}}
  return{A,B,lev};
}
