// the background connected to the edges gets a single colour (no more patches on gradients)
function uniformBackground(d,w,h){
  const edge=[];
  for(let x=0;x<w;x++)edge.push(x,(h-1)*w+x);
  for(let y=1;y<h-1;y++)edge.push(y*w,y*w+w-1);
  const med=c=>{const v=edge.map(i=>d[i*4+c]).sort((a,b)=>a-b);return v[v.length>>1];};
  const bg=[med(0),med(1),med(2)],B=oklab(...bg),near=i=>{if(d[i*4+3]<128)return false;const c=oklab(d[i*4],d[i*4+1],d[i*4+2]);const C=chr(c),K=chr(B),d2=(c[1]-B[1])**2+(c[2]-B[2])**2,sat=Math.abs(C-K),hue=Math.sqrt(Math.max(0,d2-sat*sat));return Math.abs(c[0]-B[0])<.085&&(K>.03?hue<.02&&sat<.045:d2<.0004);};
  if(edge.filter(near).length<edge.length*.75)return;
  let rough=0,calm=0;
  for(const i of edge){const x=i%w;if(x<w-2&&i+2*w<w*h&&near(i)){const p=i*4,q=p+8,v=p+8*w;calm++;if(Math.abs(d[p]-d[q])+Math.abs(d[p+1]-d[q+1])+Math.abs(d[p+2]-d[q+2])>14||Math.abs(d[p]-d[v])+Math.abs(d[p+1]-d[v+1])+Math.abs(d[p+2]-d[v+2])>14)rough++;}}
  if(rough>calm*.25)return;                      // foliage, textured sky...
  const seen=new Uint8Array(w*h),stack=[];
  const push=i=>{if(!seen[i]&&near(i)){seen[i]=1;stack.push(i);}};
  edge.forEach(push);
  while(stack.length){
    const i=stack.pop();d[i*4]=bg[0];d[i*4+1]=bg[1];d[i*4+2]=bg[2];
    if(i%w)push(i-1);if(i%w<w-1)push(i+1);if(i>=w)push(i-w);if(i<w*(h-1))push(i+w);
  }
  let outer=0;for(const v of seen)outer+=v;
  if(outer<w*h*.08)return;                       // no light background: leave the rest alone
  for(let s=0;s<w*h;s++){
    if(seen[s]||!near(s))continue;
    const comp=[s];seen[s]=1;
    for(let q=0;q<comp.length;q++){
      const i=comp[q];
      for(const j of[(i+1)%w?i+1:-1,i%w?i-1:-1,i+w<w*h?i+w:-1,i-w])if(j>=0&&!seen[j]&&near(j)){seen[j]=1;comp.push(j);}
    }
    if(comp.length>w*h*.00008)for(const i of comp){d[i*4]=bg[0];d[i*4+1]=bg[1];d[i*4+2]=bg[2];}
  }
}

// dark images with detail: open the shadows and boost their hue, so shapes read with the few dark palette colours
function liftShadows(d,w,h,k){
  const T=70,lum=p=>.3*d[p]+.59*d[p+1]+.11*d[p+2],st=Math.max(2,Math.round(w/200));let dark=0,busy=0,n=0;
  for(let y=st;y<h-st;y+=st)for(let x=st;x<w-st;x+=st){
    const p=(y*w+x)*4,l=lum(p);if(d[p+3]<128)continue;n++;if(l>T)continue;dark++;
    if(Math.max(Math.abs(l-lum(p+st*4)),Math.abs(l-lum(p+st*w*4)))>3.5)busy++;
  }
  const a=k*Math.min(1,Math.max(0,dark/n-.25)*2)*Math.min(1,Math.max(0,busy/Math.max(1,dark)-.12)*3);
  if(a<.05)return;
  const f=new Float32Array(256).map((_,l)=>l>=140?1:1+a*1.1*Math.min(1,l/18)*(1-l/140)**2);
  for(let p=0;p<d.length;p+=4){
    const l=lum(p),m=f[l|0];if(m===1)continue;const s=1+a*.35*(1-l/140);
    for(let c=0;c<3;c++)d[p+c]=Math.max(0,Math.min(255,l*m+(d[p+c]-l)*m*s));
  }
}
// near-black areas with drawing: push light and dark apart around each pixel, so leaves and folds don't merge
function deepDetail(d,w,h,k,cl,dz=17){
  const N=w*h,Y=new Float32Array(N),R=Math.max(3,Math.round(Math.min(w,h)*.03));
  for(let i=0;i<N;i++)Y[i]=.3*d[i*4]+.59*d[i*4+1]+.11*d[i*4+2];
  let night=0;for(let i=0;i<N;i++)if(Y[i]<62)night++;
  const T=48+14*Math.min(1,Math.max(0,(night/N-.4)*5)); // night scenes push the rule further
  const blur=(src,r)=>{
    let a=src;
    for(const[st,len,row,cnt]of[[1,w,w,h],[w,h,1,w]]){
      const o=new Float32Array(N);
      for(let c=0;c<cnt;c++){
        const at=q=>c*row+Math.max(0,Math.min(len-1,q))*st;let s=0;for(let q=-r;q<=r;q++)s+=a[at(q)];
        for(let q=0;q<len;q++){o[at(q)]=s/(2*r+1);s+=a[at(q+r+1)]-a[at(q-r)];}
      }
      a=o;
    }
    return a;
  };
  const C=Y.map(v=>Math.min(v,T+20)),B=blur(C,R),V=blur(C.map((v,i)=>Math.abs(v-B[i])),R),F=blur(Y,Math.max(1,Math.round(w/1000)));
  // a single calm dark tone filling the image is the background: keep it whole, with no halos around strokes
  const hist=new Float64Array(256);let bg=-99,most=0;
  for(let i=0;i<N;i++)if(i%w&&i>=w&&Math.abs(F[i]-F[i-1])<2.5&&Math.abs(F[i]-F[i-w])<2.5)hist[Math.min(255,F[i]|0)]++;
  for(let v=6;v<T;v++){let q=0;for(let u=v-6;u<=v+6;u++)q+=hist[u];if(q>most){most=q;bg=v;}}
  if(most<N*.52)bg=-99;
  for(let i=0;i<N;i++){
    const m=B[i],l=Y[i];if(m>T||l>T+20||Math.abs(F[i]-bg)<10)continue;
    const a=k*Math.min(1,(T-m)/25)*Math.min(1,(T+20-l)/25)*Math.min(1,Math.max(0,(V[i]-1.6)/2.5));if(a<=0)continue;
    const z=(F[i]-m)/Math.max(3,V[i]),p=i*4,col=Math.min(1,(Math.max(d[p],d[p+1],d[p+2])-Math.min(d[p],d[p+1],d[p+2]))/45),up=l+a*(20+cl*col+z*dz-l),t=Math.max(0,up<l?up+(l-up)*col:up),g=l>.5?t/l:1;
    for(let c=0;c<3;c++)d[i*4+c]=Math.min(255,d[i*4+c]*g);
  }
}
