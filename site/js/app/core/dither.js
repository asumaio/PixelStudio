const BAYER4=[0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5];
const threshold=(p,x,y)=>p==="bayer8"?((BAYER4[((y>>1)&3)*4+((x>>1)&3)]+BAYER4[(y&3)*4+(x&3)]*16)+.5)/256:p==="bayer2"?[.125,.625,.875,.375][(y&1)*2+(x&1)]:p==="checker"?((x+y)&1?.25:.75):p==="lines"?(y&1?.25:.75):(BAYER4[(y&3)*4+(x&3)]+.5)/16;
// mask: 0 = follow the switch, 1 = always dither, 2 = never
const rgbDist=(a,b)=>{const m=(a[0]+b[0])/2,r=a[0]-b[0],g=a[1]-b[1],u=a[2]-b[2];return(2+m/256)*r*r+4*g*g+(3-m/256)*u*u;};
function closest(c,list,skip=-1){let best=list[0],bd=1e18;for(const k of list){if(k===skip)continue;const d=rgbDist(c,RGB[k]);if(d<bd){bd=d;best=k;}}return best;}
const DIFF={floyd:[[1,0,7/16],[-1,1,3/16],[0,1,5/16],[1,1,1/16]],atkinson:[[1,0,1/8],[2,0,1/8],[-1,1,1/8],[0,1,1/8],[1,1,1/8],[0,2,1/8]]};
const noise=(x,y)=>{const v=Math.sin(x*12.9898+y*78.233)*43758.5453;return v-Math.floor(v);};
// patterns artists draw by hand; l = eighths of the darker colour
const labOf=c=>{const f=v=>(v/=255)<=.04045?v/12.92:((v+.055)/1.055)**2.4,[r,g,b]=c.map(f),l=Math.cbrt(.4122*r+.5363*g+.0514*b),m=Math.cbrt(.2119*r+.6807*g+.1074*b),s=Math.cbrt(.0883*r+.2817*g+.63*b);return[.2105*l+.7936*m-.0041*s,1.978*l-2.4286*m+.4506*s,.0259*l+.7828*m-.8087*s];};
const bandLab=()=>RGB.map(labOf);
const ARTIST={
  bands:(x,y,l)=>l>4,
  artist:(x,y,l)=>l===1?x%4===y%4&&x%2===0:l===2?!(x%2||y%2):l===4?!((x+y)%2):l===6?!(x%2&&!(y%2)):!(x%4===1&&y%4===0||x%4===3&&y%4===2),
  hatch:(x,y,l)=>l===1?(x+y)%8===0:l===2?(x+y)%4===0:l===4?(x+y)%4<2:l===6?(x+y)%4<3:(x+y)%8<7,
};
function dither(flat,info,w,st,zones){
  if(ARTIST[st.pattern]){
    const out=flat.slice(),art=info.art,shade=new Map();
    for(let i=0;i<out.length;i++){
      const z=zones?zones[i]:0,c=flat[i];if(c<0||z===2||!(st.dith||z===1))continue;
      let a=art?art.A[i]:-1,b=art?art.B[i]:-1,l=art?art.lev[i]:0;
      if(a<0)a=c;
      if(z===1&&(!l||st.dcolor==="sel")){
        if(!shade.has(a))shade.set(a,closest(RGB[a],info.map,a));
        b=st.dcolor==="sel"?color:shade.get(a);l=l||2;
      }
      out[i]=l&&b>=0&&ARTIST[st.pattern](i%w,i/w|0,l)?b:a;
    }
    // flat bands: each mix becomes the solid colour of the same hue; only the transition line keeps dots
    if(st.pattern==="bands"&&art){
      const lab=bandLab(),near=new Map(),lin=v=>(v/255)**2.2,on=i=>{const z=zones?zones[i]:0;return z!==2&&(st.dith||z===1);};
      const solid=(a,b,l)=>{
        const k=(a*256+b)*8+l;let r=near.get(k);
        if(r===undefined){
          const c=labOf([0,1,2].map(q=>255*(lin(RGB[a][q])*(1-l/8)+lin(RGB[b][q])*l/8)**(1/2.2))),C=Math.hypot(c[1],c[2]);let bd=9;
          for(const p of info.map){
            const t=lab[p],P=Math.hypot(t[1],t[2]),ab=(t[1]-c[1])**2+(t[2]-c[2])**2,hue=Math.max(0,ab-(P-C)**2);
            const d=(t[0]-c[0])**2+ab+(C>.012?4*hue+(P<.012?.02:0)+4*Math.max(0,P-C*(C<.035?1.6:2.2))**2:6*P*P);if(d<bd){bd=d;r=p;}
          }
          near.set(k,r);
        }
        return r;
      };
      for(let i=0;i<out.length;i++)if(art.B[i]>=0&&art.lev[i]&&on(i))out[i]=solid(art.A[i],art.B[i],art.lev[i]);
      const plain=out.slice();
      for(let i=0;i<out.length;i++){
        if(plain[i]<0||art.B[i]<0||!on(i)||(i%w+(i/w|0))%2)continue;
        for(const j of[i+w,i-w,(i+1)%w?i+1:-1,i%w?i-1:-1]){
          const c=plain[j];if(c===undefined||c<0||c===plain[i]||art.B[j]<0&&plain[j]!==flat[j])continue;
          const p=lab[c],q=lab[plain[i]];if((p[0]-q[0])**2+(p[1]-q[1])**2+(p[2]-q[2])**2>.03)continue;
          out[i]=c;break;
        }
      }
    }
    return out;
  }
  const out=flat.slice(),{alt:second,amt:ratio,src,map}=info;
  const on=i=>{const z=zones?zones[i]:0;return out[i]>=0&&second[i]!==-2&&z!==2&&(st.dith||z===1);};
  const force=i=>zones&&zones[i]===1;
  const kernel=DIFF[st.pattern],shade=new Map();
  if(kernel&&src){
    const err=new Float32Array(out.length*3),k=st.dstr/100;
    for(let i=0;i<out.length;i++){
      if(!on(i))continue;
      const x=i%w,y=i/w|0,c=[0,1,2].map(q=>Math.max(0,Math.min(255,src[i*4+q]+err[i*3+q])));
      const pick=closest(c,map);out[i]=pick;
      for(const[dx,dy,f]of kernel){
        const j=i+dy*w+dx;if(x+dx<0||x+dx>=w||j>=out.length||!on(j))continue;
        for(let q=0;q<3;q++)err[j*3+q]+=(c[q]-RGB[pick][q])*f*Math.min(1,k);
      }
    }
    return out;
  }
  for(let i=0;i<out.length;i++){
    if(!on(i))continue;
    const x=i%w,y=i/w|0;
    let other=second[i],t=ratio[i]/255;
    // in a hand-painted zone dots always show, even on solid colours
    if(st.dcolor==="sel"){other=color;t=Math.max(t,.3);}
    else if(force(i)&&(other<0||t<.2)){
      if(!shade.has(out[i]))shade.set(out[i],closest(RGB[out[i]],map,out[i]));
      other=shade.get(out[i]);t=.3;
    }
    if(other<0)continue;
    const th=st.pattern==="noise"?noise(x,y):threshold(st.pattern,x,y);
    if(t*st.dstr/100>th)out[i]=other;
  }
  return out;
}
let dinfo=null;
function redither(){if(raw){base=dither(raw,dinfo,W,settings,mask);paint();}}
