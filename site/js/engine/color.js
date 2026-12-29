const lin=v=>(v/=255)<=.04045?v/12.92:((v+.055)/1.055)**2.4;
const LIN=Float32Array.from({length:256},(_,i)=>lin(i));
// OKLab exaggerates differences near black; this curve brings them closer to what we see
function toe(L){const x=1.17087379*L-.206;return .5*(x+Math.sqrt(x*x+.1405*L));}
function oklab(r,g,b){
  r=LIN[r|0];g=LIN[g|0];b=LIN[b|0];
  const l=Math.cbrt(.4122214708*r+.5363325363*g+.0514459929*b),
        m=Math.cbrt(.2119034982*r+.6806995451*g+.1073969566*b),
        s=Math.cbrt(.0883024619*r+.2817188376*g+.6299787005*b);
  return [toe(.2104542553*l+.793617785*m-.0040720468*s),1.9779984951*l-2.428592205*m+.4505937099*s,.0259040371*l+.7827717662*m-.808675766*s];
}
const dist=(a,b)=>(a[0]-b[0])**2+(a[1]-b[1])**2+(a[2]-b[2])**2;

const chr=c=>Math.hypot(c[1],c[2]);
function matcher(o){
  return(c,l)=>{
    const C=chr(c),P=chr(l),ab=(c[1]-l[1])**2+(c[2]-l[2])**2,hue=Math.max(0,ab-(C-P)**2);
    let d=o.wl*(c[0]-l[0])**2+o.wc*ab+(o.hw||7)*hue;
    {const g=c[1]>.004&&c[2]>.004?.016:(o.cg||.03);if(C>g&&P<(o.pg||.012))d+=(.0015+.12*Math.min(C-g,.05))*(o.gp||1);}              // a visible colour never turns into pure grey
    if(c[1]>.002&&c[2]>.02&&l[1]<-.008)d+=(o.wg??.006);        // warm yellow and orange never drift to green
    if(c[2]>.008&&c[1]<(o.ol??.002)&&l[1]>.004&&l[1]>l[2]*.4)d+=o.gn??0; // green and olive never turn brown
    if(c[1]>.004&&c[2]>c[1]*.6&&l[1]>.02&&l[2]<l[1]*.5)d+=o.gn??0; // brown and skin never turn burgundy
    if(c[1]<-.006&&c[2]>.004&&(l[2]<-.002||C>(o.gc??9)&&P<.012&&l[0]>.12&&l[0]<.45))d+=(o.ng??0);
    if(C>P)d+=1.5*(C-P)**2;                                   // don't wash out
    else if(C<.012)d+=5*P*P;                                  // grey stays grey
    else if(C<.11&&c[1]>0&&c[2]>0)d+=o.soft*(P-C)**2;         // skin without garish oranges
    return d;
  };
}
