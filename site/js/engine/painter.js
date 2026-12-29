// ---- painter engine: split the image into solid colour zones and choose all the paints together ----
function painter(data,W,H,S,rgb,o){
  const N=W*H,lab=rgb.map(c=>oklab(...c)),n=lab.length,match=matcher(o),px=o.pix;
  const src=S>1?reduce(data,W,H,S):data,idx=new Int16Array(N).fill(-1);
  let P=new Float32Array(N*3);const on=new Uint8Array(N);
  for(let i=0;i<N;i++)if(src[i*4+3]>=128){on[i]=1;P.set(oklab(src[i*4],src[i*4+1],src[i*4+2]),i*3);}
  const D=(a,i,b,j)=>(a[i]-b[j])**2+(a[i+1]-b[j+1])**2+(a[i+2]-b[j+2])**2;
  const raw=P.slice();
  if(!px){
    // 1. clean edges: in-between pixels join the closer side
    for(let it=0;it<(S>1?1:2);it++){
      const Q=P.slice();
      for(let y=0;y<H;y++)for(let x=0;x<W;x++){
        const i=y*W+x;if(!on[i])continue;let lo=9,hi=-9,a=i,b=i;
        for(let j=Math.max(0,y-1);j<=Math.min(H-1,y+1);j++)for(let q=Math.max(0,x-1);q<=Math.min(W-1,x+1);q++){const p=j*W+q;if(!on[p])continue;const l=P[p*3];if(l<lo){lo=l;a=p;}if(l>hi){hi=l;b=p;}}
        if(hi-lo<.09)continue;
        const k=P[i*3]-lo<(hi-P[i*3])*1.15?a:b;Q[i*3]=P[k*3];Q[i*3+1]=P[k*3+1];Q[i*3+2]=P[k*3+2];
      }
      P=Q;
    }
    // 2. smooth fine texture without crossing edges
    const T=(o.pt||.03)**2,R=2;
    for(let it=0;it<o.ps;it++){
      const Q=P.slice();
      for(let y=0;y<H;y++)for(let x=0;x<W;x++){
        const i=y*W+x;if(!on[i])continue;let m=0,A=0,B=0,C=0;
        for(let j=Math.max(0,y-R);j<=Math.min(H-1,y+R);j++)for(let q=Math.max(0,x-R);q<=Math.min(W-1,x+R);q++){const p=j*W+q;if(!on[p])continue;const w=1/(1+(D(P,i*3,P,p*3)/T)**2);m+=w;A+=w*P[p*3];B+=w*P[p*3+1];C+=w*P[p*3+2];}
        Q[i*3]=A/m;Q[i*3+1]=B/m;Q[i*3+2]=C/m;
      }
      P=Q;
    }
  }
  // 3. the image's own colours
  const bins=new Map(),step=px?400:70;
  for(let i=0;i<N;i++){if(!on[i])continue;const k=Math.round(P[i*3]*step)*1048576+Math.round((P[i*3+1]+.5)*step*1.4)*1024+Math.round((P[i*3+2]+.5)*step*1.4);let b=bins.get(k);if(!b)bins.set(k,b=[0,0,0,0]);b[0]++;for(let q=0;q<3;q++)b[q+1]+=P[i*3+q];}
  const B=[...bins.values()].map(b=>({w:b[0]**.6,n:b[0],c:[b[1]/b[0],b[2]/b[0],b[3]/b[0]]}));
  const dd=(a,b)=>(a[0]-b[0])**2+2*((a[1]-b[1])**2+(a[2]-b[2])**2);
  let C=[];
  if(px&&B.length<=96)C=B.map(b=>b.c.slice());
  else{
    const near=new Float64Array(B.length).fill(9);let k=B.reduce((m,b,i)=>b.n>B[m].n?i:m,0);
    while(C.length<o.pk){C.push(B[k].c.slice());let g=0,t=-1;B.forEach((b,i)=>{near[i]=Math.min(near[i],dd(b.c,C[C.length-1]));const v=near[i]*(b.n<Math.max(3,N*2e-5)?0:b.w);if(v>g){g=v;t=i;}});if(t<0||near[t]<.0009)break;k=t;}
    for(let it=0;it<10;it++){
      const s=C.map(()=>[0,0,0,0]);for(const b of B){let m=0,md=9;C.forEach((c,j)=>{const d=dd(b.c,c);if(d<md){md=d;m=j;}});s[m][0]+=b.w;for(let q=0;q<3;q++)s[m][q+1]+=b.w*b.c[q];}
      C=C.map((c,j)=>s[j][0]?[1,2,3].map(q=>s[j][q]/s[j][0]):c);
    }
  }
  const K=C.length;
  // 4. each pixel picks its zone, with clean margins
  const memo=new Map(),Z=new Int16Array(N).fill(-1);
  const best=i=>{let m=0,md=9;for(let j=0;j<K;j++){const c=C[j],d=(P[i*3]-c[0])**2+2*((P[i*3+1]-c[1])**2+(P[i*3+2]-c[2])**2);if(d<md){md=d;m=j;}}return m;};
  for(let i=0;i<N;i++)if(on[i])Z[i]=best(i);
  const NB=[[1,0,1],[-1,0,1],[0,1,1],[0,-1,1],[1,1,.6],[-1,1,.6],[1,-1,.6],[-1,-1,.6]];
  if(!px)for(let it=0;it<6;it++){
    let mv=0;
    for(let i=0;i<N;i++){
      if(!on[i])continue;const x=i%W,y=i/W|0,ks=[],ws=[];let all=0,mixed=false;
      for(const[q,j,w]of NB){const X=x+q,Y=y+j;if(X<0||Y<0||X>=W||Y>=H)continue;const p=Y*W+X;if(!on[p])continue;const v=w/(1+D(P,i*3,P,p*3)*o.pe),t=ks.indexOf(Z[p]);all+=v;if(Z[p]!==Z[i])mixed=true;if(t<0){ks.push(Z[p]);ws.push(v);}else ws[t]+=v;}
      if(!mixed)continue;if(!ks.includes(Z[i])){ks.push(Z[i]);ws.push(0);}
      let b=Z[i],bd=99;ks.forEach((k,t)=>{const v=dd([P[i*3],P[i*3+1],P[i*3+2]],C[k])+o.pb*(all-ws[t]);if(v<bd){bd=v;b=k;}});
      if(b!==Z[i]){Z[i]=b;mv++;}
    }
    if(mv<N*.0005)break;
  }
  // small, barely visible leftovers join the neighbouring zone
  const clean=(Z,cols,min,lim)=>{
    const seen=new Uint8Array(N);
    for(let s=0;s<N;s++){
      if(seen[s]||Z[s]<0)continue;const me=Z[s],comp=[s],t=new Map();seen[s]=1;
      for(let q=0;q<comp.length;q++){const i=comp[q],x=i%W;for(const p of[x<W-1?i+1:-1,x?i-1:-1,i+W<N?i+W:-1,i-W]){if(p<0||Z[p]<0)continue;if(Z[p]!==me)t.set(Z[p],(t.get(Z[p])||0)+1);else if(!seen[p]){seen[p]=1;comp.push(p);}}}
      if(comp.length>=min||!t.size)continue;
      let b=-1,bv=0;for(const[k,c]of t){const v=c/(.003+dd(cols[k],cols[me]));if(v>bv){bv=v;b=k;}}
      if(dd(cols[b],cols[me])<lim/Math.sqrt(comp.length))for(const i of comp)Z[i]=b;
    }
  };
  const grow=Math.max(1,N/6e4);
  if(!px)clean(Z,C,Math.round(o.pm*grow),.05*Math.sqrt(grow));
  // 5. paints: faithful in colour and, together, with the same contrast between neighbouring zones
  const area=new Float64Array(K),A=new Float64Array(K*K),soft=new Float64Array(K*K);
  for(let i=0;i<N;i++){if(Z[i]<0)continue;area[Z[i]]++;for(const p of[(i+1)%W?i+1:-1,i+W<N?i+W:-1])if(p>=0&&Z[p]>=0&&Z[p]!==Z[i]){A[Z[i]*K+Z[p]]++;A[Z[p]*K+Z[i]]++;}}
  const axis=(c,l)=>{let v=0;for(const q of[1,2]){const e=c[q]>0?c[q]-l[q]:l[q]-c[q];if(e>.008)v+=(q===1?1:c[2]<0&&c[0]>.8?1.2:.4)*(e-.008)**2;}v*=o.sk;const G=chr(c),P=chr(l);if(P>G+.03&&c[0]<.7&&c[2]>0&&!px)v+=5*(P-G-.03)**2;if(c[0]>.6&&c[1]>.004&&c[2]>.004&&G>.016&&P<.012)v+=.03;return v;}; // red never drifts to green, blue never drifts to yellow
  const cost=C.map(c=>lab.map(l=>match(c,l)+axis(c,l))),wt=Array.from(area,a=>Math.sqrt(a)),links=C.map(()=>[]);
  for(let k=0;k<K;k++)for(let j=0;j<K;j++)if(k!==j&&A[k*K+j]>0)links[k].push([j,A[k*K+j]/Math.sqrt(Math.min(area[k],area[j]))*Math.sqrt(Math.min(wt[k],wt[j]))]);
  const pair=(k,p,j,r)=>{
    const a=C[k],b=C[j],l=lab[p],m=lab[r],dL=a[0]-b[0],eL=l[0]-m[0],d=dd(a,b);
    let v=(eL-dL)**2+o.pa*((l[1]-m[1]-a[1]+b[1])**2+(l[2]-m[2]-a[2]+b[2])**2);
    const ex=Math.hypot(l[1]-m[1],l[2]-m[2])-1.2*Math.hypot(a[1]-b[1],a[2]-b[2])-.012;if(ex>0)v+=o.pc*ex*ex; // sibling tones stay in the same colour family
    if(p===r)v+=(px?o.px:1)*o.pj*Math.min(.02,d);else if(eL*dL<0&&Math.abs(dL)>.02)v+=.01+2*Math.abs(eL*dL); // lightness keeps its order
    return v;
  };
  const floor=cost.map(c=>Math.min(...c)*1.6+(px?o.py:o.pf));
  const order=[...Array(K).keys()].sort((a,b)=>area[b]-area[a]),pal=C.map((c,k)=>cost[k].reduce((b,v,j)=>v<cost[k][b]?j:b,0));
  for(let it=0;it<20;it++){
    let ch=0;
    for(const k of order){
      if(!area[k])continue;let b=pal[k],bv=1e9;
      for(let p=0;p<n;p++){if(cost[k][p]>floor[k])continue;let v=wt[k]*cost[k][p];if(v>bv)continue;for(const[j,w]of links[k]){v+=o.pl*w*pair(k,p,j,pal[j]);if(v>bv)break;}if(v<bv-1e-9){bv=v;b=p;}}
      if(b!==pal[k]){pal[k]=b;ch++;}
    }
    if(!ch)break;
  }
  for(let i=0;i<N;i++)if(Z[i]>=0)idx[i]=pal[Z[i]];
  if(!px)clean(idx,lab,Math.round(o.pm*.6*grow),.05*Math.sqrt(grow));
  // 6. dots only on the transition line between two tones of a gradient
  const X={A:idx.slice(),B:new Int16Array(N).fill(-1),lev:new Uint8Array(N)};
  if(!px&&o.art){
    const size=new Uint32Array(N),seen=new Uint8Array(N);
    for(let s=0;s<N;s++){if(seen[s]||idx[s]<0)continue;const c=[s];seen[s]=1;for(let q=0;q<c.length;q++){const i=c[q],x=i%W;for(const p of[x<W-1?i+1:-1,x?i-1:-1,i+W<N?i+W:-1,i-W])if(p>=0&&!seen[p]&&idx[p]===idx[s]){seen[p]=1;c.push(p);}}for(const i of c)size[i]=c.length;}
    const big=Math.max(120,N*.004);
    for(let y=3;y<H-3;y++)for(let x=3;x<W-3;x++){
      const i=y*W+x,a=idx[i];if(a<0||size[i]<big)continue;
      for(const st of[1,-1,W,-W]){
        const b=idx[i+st];if(b<0||b===a||size[i+st]<big)continue;
        const far=(p,q,c)=>{const u=p+q*st;return u>=0&&u<N&&(st*st>1||(u/W|0)===y)&&idx[u]===c;};if(!far(i,-2,a)||!far(i,-4,a)||!far(i,3,b)||!far(i,5,b))break; // only with room on both sides
        if(D(raw,(i-2*st)*3,raw,(i+3*st)*3)>o.pg||Math.min(lab[a][0],lab[b][0])<.4||dd(lab[a],lab[b])>.05)break;
        X.A[i]=Math.min(a,b);X.B[i]=Math.max(a,b);X.lev[i]=4;break;
      }
    }
  }
  if(o.up){ // pixel art: each square of the original stays a whole square
    const[w,h]=o.up,M=w*h,at=new Int32Array(M);for(let y=0;y<h;y++)for(let x=0;x<w;x++)at[y*w+x]=Math.min(H-1,Math.floor((y+.5)*H/h))*W+Math.min(W-1,Math.floor((x+.5)*W/w));
    const s2=new Uint8ClampedArray(M*4),id=new Int16Array(M);for(let i=0;i<M;i++){id[i]=idx[at[i]];for(let q=0;q<4;q++)s2[i*4+q]=src[at[i]*4+q];}
    return{idx:id,src:s2,W:w,H:h,art:o.art?{A:id.slice(),B:new Int16Array(M).fill(-1),lev:new Uint8Array(M)}:null};
  }
  return{idx,src,W,H,art:o.art?X:null};
}
