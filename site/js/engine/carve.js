// detail: each pixel picks a colour faithful to the original, zone averages match the image and neighbours group together
function carve(raw,plain,art,prot,lab,o,W,H){
  const N=W*H,n=lab.length,wl=Math.sqrt(o.kl),wc=Math.sqrt(o.kc),match=matcher(o),R=new Float32Array(N*3),on=new Uint8Array(N);
  const Q=lab.map(l=>[l[0]*wl,l[1]*wc,l[2]*wc]),pat=(x,y,l)=>l===2?!(x%2||y%2):l===4?!((x+y)%2):!(x%2&&!(y%2));
  for(let i=0;i<N;i++)if(raw[i*4+3]>=128&&art.A[i]>=0){R.set(oklab(raw[i*4],raw[i*4+1],raw[i*4+2]),i*3);on[i]=1;}
  // local texture: how much light and colour move within a 2 pixel radius
  const tex=new Float32Array(N);
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){
    const i=y*W+x;if(!on[i])continue;let c=0,s=[0,0,0],t=0;
    for(let j=Math.max(0,y-2);j<=Math.min(H-1,y+2);j++)for(let q=Math.max(0,x-2);q<=Math.min(W-1,x+2);q++){const p=j*W+q;if(!on[p])continue;c++;for(let k=0;k<3;k++){const v=R[p*3+k];s[k]+=v;t+=v*v*(k?3:1);}}
    tex[i]=Math.sqrt(Math.max(0,t/c-(s[0]*s[0]+3*s[1]*s[1]+3*s[2]*s[2])/(c*c)));
  }
  if(o.kx){const S=new Float32Array(N*3);for(let i=0;i<N;i++)if(on[i])S.set(oklab(plain[i*4],plain[i*4+1],plain[i*4+2]),i*3);
   const T=S.slice();for(let i=0;i<N;i++){if(!on[i])continue;const x=i%W,y=i/W|0;let a=9,b=-9;for(let j=-1;j<=1;j++)for(let q=-1;q<=1;q++){const X=x+q,Y=y+j;if(X<0||Y<0||X>=W||Y>=H||!on[Y*W+X])continue;const v=T[(Y*W+X)*3];if(v<a)a=v;if(v>b)b=v;}S[i*3]=Math.max(a,Math.min(b,T[i*3]+(R[i*3]-T[i*3])*o.kv));} // sharpening without halos
   for(let i=0;i<N;i++){ // dark greens and browns: more contrast and colour, like picking two neighbouring paints by hand
    if(!on[i])continue;const p=i*3,C=Math.hypot(S[p+1],S[p+2]),dk=Math.max(0,Math.min(1,(.42-S[p])/.14))*Math.max(0,Math.min(1,(C-.006)/.01));if(!dk)continue;
    const x=i%W,y=i/W|0;let c=0,m=0;for(let j=-4;j<=4;j++)for(let q=-4;q<=4;q++){const g=17-j*j-q*q,X=x+q,Y=y+j;if(g<=0||X<0||Y<0||X>=W||Y>=H)continue;const u=Y*W+X;if(on[u]){c+=g;m+=g*Math.max(-.05,Math.min(.05,S[u*3]-S[p]));}}
    const g=Math.max(-.16,Math.min(.2,-Math.sign(m)*Math.max(0,Math.abs(m/c)-(m>0?o.kz*1.8:o.kz))*o.kx*dk));R[p]=S[p]+g;const f=1+o.kq*dk*(S[p+1]<.004&&S[p+2]>.003?1:0);R[p+1]*=f;R[p+2]*=f;
  }}
  const cap=new Float32Array(N).fill(9);
  if(o.ch)for(let y=0;y<H;y++)for(let x=0;x<W;x++){
    const i=y*W+x;if(!on[i])continue;let lo=9,hi=-9,c=0;
    for(let j=Math.max(0,y-2);j<=Math.min(H-1,y+2);j++)for(let q=Math.max(0,x-2);q<=Math.min(W-1,x+2);q++){const p=(j*W+q)*3;if(!on[j*W+q])continue;const l=R[p];if(l<lo)lo=l;if(l>hi)hi=l;const v=Math.hypot(R[p+1],R[p+2]);if(v>c)c=v;}
    if(hi-lo>.13&&R[i*3]<hi-.04)cap[i]=c*1.3+.012;
  }
  const PC=lab.map(l=>Math.hypot(l[1],l[2]));
  const Z=new Int16Array(N).fill(-1),free=new Uint8Array(N);
  for(let i=0;i<N;i++){
    if(!on[i])continue;const x=i%W,y=i/W|0;Z[i]=art.B[i]>=0&&pat(x,y,art.lev[i])?art.B[i]:art.A[i];
    const dk=o.kd2*Math.max(0,Math.min(1,(.42-R[i*3])/.14))*Math.min(1,Math.hypot(R[i*3+1],R[i*3+2])/.014);if(!(prot&&prot[i])&&tex[i]>o.kt*(1-.75*Math.min(1,dk)))free[i]=1;
  }
  // a dotted zone that already gives the right colour stays as is, even next to letters and outlines
  {const mean=new Map(),near=new Float32Array(N).fill(9);
   for(let i=0;i<N;i++)if(on[i]&&art.B[i]>=0){const k=(art.A[i]*256+art.B[i])*8+art.lev[i];let m=mean.get(k);if(!m)mean.set(k,m=[0,0,0,0]);if(tex[i]<=o.kt){m[3]++;for(let q=0;q<3;q++)m[q]+=R[i*3+q];}}
   for(let i=0;i<N;i++)if(free[i]&&art.B[i]>=0){const m=mean.get((art.A[i]*256+art.B[i])*8+art.lev[i]);if(m[3]<30)continue;const c=oklab(plain[i*4],plain[i*4+1],plain[i*4+2]);if(Math.hypot(c[0]-m[0]/m[3],1.5*(c[1]-m[1]/m[3]),1.5*(c[2]-m[2]/m[3]))<o.kn)free[i]=0;}}
  // flat background: pixels with the background colour stay background, even next to a stroke
  {const c=new Float64Array(n),m=new Float64Array(n*3),v=new Float64Array(n);
   for(let i=0;i<N;i++)if(on[i]&&art.B[i]<0){const k=Z[i];c[k]++;for(let q=0;q<3;q++){m[k*3+q]+=R[i*3+q];v[k]+=R[i*3+q]**2;}}
   for(let k=0;k<n;k++)if(c[k]){let t=0;for(let q=0;q<3;q++){m[k*3+q]/=c[k];t+=m[k*3+q]**2;}v[k]=Math.sqrt(Math.max(0,v[k]/c[k]-t));}
   for(let i=0;i<N;i++)if(free[i]&&art.B[i]<0){const k=Z[i];if(c[k]>N*.2&&v[k]<.06&&Math.hypot(R[i*3]-m[k*3],R[i*3+1]-m[k*3+1],R[i*3+2]-m[k*3+2])<.04)free[i]=0;}}
  // candidates per colour
  const memo=new Map(),cand=new Array(N),M=9;
  for(let i=0;i<N;i++){
    if(!free[i])continue;const p=i*4,k=o.kx?Math.round(R[i*3]*160)*65536+Math.round((R[i*3+1]+.5)*200)*256+Math.round((R[i*3+2]+.5)*200):(raw[p]>>2)<<12|(raw[p+1]>>2)<<6|raw[p+2]>>2;let m=memo.get(k);
    if(!m){const c=[R[i*3],R[i*3+1],R[i*3+2]],d=lab.map(l=>match(c,l));const ord=d.map((v,j)=>j).sort((a,b)=>d[a]-d[b]).slice(0,M);memo.set(k,m={ord,d});}
    cand[i]=m;Z[i]=m.ord[0];
  }
  // mean error (5x5 bell window) between the art and the original
  const G=[1,4,6,4,1].map(v=>v/16),C=[];for(let j=-2;j<=2;j++)for(let q=-2;q<=2;q++)C.push([q,j,G[q+2]*G[j+2]]);
  const E=new Float32Array(N*3),err=new Float32Array(N*3);
  for(let i=0;i<N;i++)if(on[i]){const z=Q[Z[i]];err[i*3]=z[0]-R[i*3]*wl;err[i*3+1]=z[1]-R[i*3+1]*wc;err[i*3+2]=z[2]-R[i*3+2]*wc;}
  for(let i=0;i<N;i++){if(!on[i])continue;const x=i%W,y=i/W|0;for(const[q,j,g]of C){const X=x+q,Y=y+j;if(X<0||Y<0||X>=W||Y>=H)continue;const p=(Y*W+X)*3;for(let k=0;k<3;k++)E[p+k]+=g*err[i*3+k];}}
  const C0=36/256,nb=[[1,0,1],[-1,0,1],[0,1,1],[0,-1,1],[1,1,.5],[-1,1,.5],[1,-1,.5],[-1,-1,.5]];
  for(let it=0;it<o.ki;it++){
    let moved=0;
    for(let i=0;i<N;i++){
      if(!free[i])continue;
      const x=i%W,y=i/W|0,me=Z[i],m=cand[i],z=Q[me],e0=E[i*3],e1=E[i*3+1],e2=E[i*3+2],ns=[],nw=[];
      for(const[q,j,w]of nb){const X=x+q,Y=y+j;if(X<0||Y<0||X>=W||Y>=H)continue;const p=Y*W+X;if(!on[p])continue;
        // neighbours that look alike in the original want the same colour; across an edge each side is free
        const d=(R[i*3]-R[p*3])**2+3*((R[i*3+1]-R[p*3+1])**2+(R[i*3+2]-R[p*3+2])**2);ns.push(Z[p]);nw.push(w*o.kp/(1+d*o.ke));}
      const kh=(o.kh||0)*Math.max(0,Math.min(1,(o.kg-Math.hypot(R[i*3+1],R[i*3+2]))/.01));
      const cost=k=>{
        const a=Q[k][0]-z[0],b=Q[k][1]-z[1],c=Q[k][2]-z[2];
        let v=m.d[k]+(PC[k]>cap[i]?o.ch*(PC[k]-cap[i]):0)+o.ka*(2*(a*e0+b*e1+c*e2)+(a*a+b*b+c*c)*C0);
        if(o.pr)for(let t=0;t<ns.length;t++)v+=nw[t]*o.pr*o.prior[k*n+ns[t]];
        for(let t=0;t<ns.length;t++)if(ns[t]!==k)v+=nw[t]*(.6+2*Math.min(.4,Math.abs(lab[k][0]-lab[ns[t]][0]))+kh*Math.hypot(lab[k][1]-lab[ns[t]][1],lab[k][2]-lab[ns[t]][2]));
        return v;
      };
      let bk=me,bv=cost(me);
      for(const k of m.ord)if(k!==me){const v=cost(k);if(v<bv-1e-7){bv=v;bk=k;}}
      for(let t=0;t<4&&t<ns.length;t++){const k=ns[t];if(k!==me&&k!==bk){const v=cost(k);if(v<bv-1e-7){bv=v;bk=k;}}}
      if(bk===me)continue;
      moved++;Z[i]=bk;const a=Q[bk][0]-z[0],b=Q[bk][1]-z[1],c=Q[bk][2]-z[2];
      for(const[q,j,g]of C){const X=x+q,Y=y+j;if(X<0||Y<0||X>=W||Y>=H)continue;const p=(Y*W+X)*3;E[p]+=g*a;E[p+1]+=g*b;E[p+2]+=g*c;}
    }
    if(moved<N*.001)break;
  }
  for(let i=0;i<N;i++)if(free[i]){art.A[i]=Z[i];art.B[i]=-1;art.lev[i]=0;}
  return art;
}
