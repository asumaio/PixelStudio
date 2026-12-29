// textured materials (leaves, grass, water, rock) painted like an artist: each material has a ramp of 3 to 5 colours
// and each pixel only picks the step by lightness; shadows lean cool, highlights lean warm
function ramps(src,W,H,lab,prot,o){
  const N=W*H,out=new Int16Array(N).fill(-1),L=new Float32Array(N),a=new Float32Array(N),b=new Float32Array(N),ok=i=>src[i*4+3]>=128;
  for(let i=0;i<N;i++)if(ok(i)){const c=oklab(src[i*4],src[i*4+1],src[i*4+2]);L[i]=c[0];a[i]=c[1];b[i]=c[2];}
  const box=(v,r)=>{ // fast box average
    let s=v;
    for(const[st,len,row,cnt]of[[1,W,W,H],[W,H,1,W]]){
      const t=new Float32Array(N);
      for(let c=0;c<cnt;c++){const at=q=>c*row+Math.max(0,Math.min(len-1,q))*st;let m=0;for(let q=-r;q<=r;q++)m+=s[at(q)];for(let q=0;q<len;q++){t[at(q)]=m/(2*r+1);m+=s[at(q+r+1)]-s[at(q-r)];}}
      s=t;
    }
    return s;
  };
  // texture: many small lightness changes all around, not a single edge
  const near=box(L,2),R=Math.max(4,Math.round(Math.min(W,H)*.02)),busy=box(L.map((v,i)=>Math.abs(v-near[i])>o.rt?1:0),R),tex=box(busy.map(v=>v>.3?1:0),R);
  const A=box(a,1),B=box(b,1),on=[];
  for(let i=0;i<N;i++)if(ok(i)&&tex[i]>.55)on.push(i);
  if(on.length<200)return out;
  // materials: hue groups
  const K=o.rk,cen=[];
  {let p=on[on.length>>1];cen.push([A[p],B[p]]);const step=Math.max(1,on.length/4000|0);
   while(cen.length<K){let bi=-1,bd=.0006;for(let q=0;q<on.length;q+=step){const i=on[q];let d=9;for(const c of cen)d=Math.min(d,(A[i]-c[0])**2+(B[i]-c[1])**2);if(d>bd){bd=d;bi=i;}}if(bi<0)break;cen.push([A[bi],B[bi]]);}
   for(let it=0;it<8;it++){const s=cen.map(()=>[0,0,0]);for(let q=0;q<on.length;q+=step){const i=on[q];let bk=0,bd=9;cen.forEach((c,k)=>{const d=(A[i]-c[0])**2+(B[i]-c[1])**2;if(d<bd){bd=d;bk=k;}});s[bk][0]+=A[i];s[bk][1]+=B[i];s[bk][2]++;}s.forEach((v,k)=>{if(v[2])cen[k]=[v[0]/v[2],v[1]/v[2]];});}}
  let mat=new Int8Array(N).fill(-1);
  for(const i of on){let bk=0,bd=9;cen.forEach((c,k)=>{const d=(A[i]-c[0])**2+(B[i]-c[1])**2;if(d<bd){bd=d;bk=k;}});mat[i]=bk;}
  for(let it=0;it<2;it++){const m=mat.slice(),n=new Uint16Array(K);for(const i of on){const x=i%W,y=i/W|0;n.fill(0);for(let j=Math.max(0,y-2);j<=Math.min(H-1,y+2);j++)for(let q=Math.max(0,x-2);q<=Math.min(W-1,x+2);q++){const k=mat[j*W+q];if(k>=0)n[k]++;}let bk=mat[i];for(let k=0;k<K;k++)if(n[k]>n[bk])bk=k;m[i]=bk;}mat=m;}
  for(let k=0;k<cen.length;k++){
    const bins=Array.from({length:40},()=>[0,0,0,0]);let n=0,m=0,ma=0,mb=0;
    for(const i of on)if(mat[i]===k){n++;m+=L[i];ma+=a[i];mb+=b[i];}
    if(n<30)continue;m/=n;ma/=n;mb/=n;
    if(ma>.004||Math.hypot(ma,mb)<(o.mc??.026)||mb<ma*.6&&mb<-.012)continue; // nature only: greens, olive and water; skin, hair and brick stay as they were
    const C=Math.hypot(ma,mb),same=l=>{const P=chr(l);return P>.02&&(l[1]*ma+l[2]*mb)/(P*(C+1e-6));};
    // the palette may lack darks in this hue: lift the material's lightness up to the first step that has colour
    let first=9;if(C>.02)for(const l of lab)if(same(l)>.9&&l[0]<first)first=l[0];
    const lift=C>.02?Math.max(0,Math.min(o.rl,first-m)):0,tone=v=>m+lift+(v-m)*o.rc;
    for(const i of on)if(mat[i]===k){const q=bins[Math.max(0,Math.min(39,tone(L[i])*40|0))];q[0]++;q[1]+=a[i];q[2]+=b[i];q[3]+=tone(L[i]);}
    const cost=(q,l)=>{
      const v=q[3]/q[0],ta=ma*.5+q[1]/q[0]*.5,tb=mb*.5+q[2]/q[0]*.5,T=Math.hypot(ta,tb),P=chr(l),rel=v-(m+lift);
      let d=o.rw*(v-l[0])**2+(l[1]-ta)**2+(l[2]-tb)**2;
      const cross=Math.max(0,(l[1]-ta)**2+(l[2]-tb)**2-(P-T)**2),cool=l[2]<tb&&l[1]<ta+.02;
      d+=cross*(rel<-.06&&cool?1:rel>.06&&l[2]>tb?2:7);
      if(P<.012)d+=l[0]<.1?(v<.24?.001:.012):.04;                   // black only in crevices, grey never
      if(T>.02&&P>.012&&!(l[0]<.42&&P<.04&&rel<(o.sh??.0))&&l[1]*ta+l[2]*tb<P*T*.3)d+=o.op??.03;    // never jump to the opposite hue
      const over=P-T*1.7-.01;if(over>0)d+=(o.ov??6)*over*over;  // nearly grey stone doesn't turn turquoise
      if(T>P)d+=(o.ds??4)*(T-P)**2;                         // vivid colours don't wash out
      if(ma<-.006&&mb>.01&&rel>-.1&&l[1]>ma+.01)d+=o.lg;     // foliage leans green, not brown
      return d;
    };
    const used=bins.filter(q=>q[0]),cur=used.map(()=>9),ramp=[];
    while(ramp.length<5){
      let bk=-1,bg=0;
      for(let j=0;j<lab.length;j++){if(ramp.some(r=>Math.abs(lab[r][0]-lab[j][0])<.06))continue;let g=0;used.forEach((q,u)=>{g+=Math.max(0,cur[u]-cost(q,lab[j]))*q[0];});if(g>bg){bg=g;bk=j;}}
      if(bk<0||ramp.length>1&&bg<n*.0004)break;
      ramp.push(bk);used.forEach((q,u)=>{cur[u]=Math.min(cur[u],cost(q,lab[bk]));});
    }
    const pick=bins.map(q=>q[0]?ramp.reduce((x,y)=>cost(q,lab[y])<cost(q,lab[x])?y:x):-1);
    // light, dull surface with no similar step: keep the dot mix
    pick.forEach((r,q)=>{if(r>=0&&bins[q][3]/bins[q][0]>.58&&chr(lab[r])>Math.hypot(ma*.5+bins[q][1]/bins[q][0]*.5,mb*.5+bins[q][2]/bins[q][0]*.5)*1.7+.03)pick[q]=-1;});
    for(const i of on)if(mat[i]===k&&(a[i]-ma)**2+(b[i]-mb)**2<Math.max(.0016,C*C*.5)&&!(L[i]>.78&&Math.hypot(a[i],b[i])<.03&&C>.03)&&!(a[i]>.02&&b[i]>.03))out[i]=pick[Math.max(0,Math.min(39,tone(L[i])*40|0))];
  }
  // full clusters: no lone pixels or stray pairs
  for(let it=0;it<3;it++){
    const seen=new Uint8Array(N);
    for(const s of on){
      if(seen[s]||out[s]<0)continue;
      const comp=[s],touch=new Map();seen[s]=1;
      for(let q=0;q<comp.length;q++){const i=comp[q],x=i%W;for(const j of[x<W-1?i+1:-1,x?i-1:-1,i+W<N?i+W:-1,i-W]){if(j<0||out[j]<0)continue;if(out[j]===out[s]){if(!seen[j]){seen[j]=1;comp.push(j);}}else touch.set(out[j],(touch.get(out[j])||0)+1);}}
      if(comp.length>=o.rm2||!touch.size)continue;
      let bk=-1,bv=0;for(const[c,n]of touch){const v=n/(.01+Math.abs(lab[c][0]-lab[out[s]][0]));if(v>bv){bv=v;bk=c;}}
      for(const i of comp)out[i]=bk;
    }
  }
  if(prot)for(let i=0;i<N;i++)if(prot[i])out[i]=-1;
  return out;
}
