// ---------- text ----------
// each letter is a set of strokes on a 4×6 grid
const FONT={
A:"06 01 10 30 41 46|03 43",B:"00 30 41 42 33 03|33 44 45 36 06 00",C:"41 30 10 01 05 16 36 45",D:"00 30 41 45 36 06 00",
E:"40 00 06 46|03 33",F:"40 00 06|03 33",G:"41 30 10 01 05 16 36 45 43 23",H:"00 06|40 46|03 43",I:"10 30|20 26|16 36",
J:"40 45 36 16 05",K:"00 06|40 03 46",L:"00 06 46",M:"06 00 23 40 46",N:"06 00 46 40",O:"10 30 41 45 36 16 05 01 10",
P:"06 00 30 41 42 33 03",Q:"10 30 41 45 36 16 05 01 10|24 46",R:"06 00 30 41 42 33 03|23 46",S:"41 30 10 01 02 13 33 44 45 36 16 05",
T:"00 40|20 26",U:"00 05 16 36 45 40",V:"00 26 40",W:"00 16 23 36 40",X:"00 46|40 06",Y:"00 23 40|23 26",Z:"00 40 06 46",
0:"10 30 41 45 36 16 05 01 10",1:"11 20 26|16 36",2:"01 10 30 41 42 06 46",3:"00 40 22 33 44 45 36 16 05",4:"36 30 04 44",
5:"40 00 02 32 43 45 36 06",6:"40 13 04 05 16 36 45 44 33 13",7:"00 40 16",8:"10 30 41 42 33 13 02 01 10|13 04 05 16 36 45 44 33",
9:"33 13 02 01 10 30 41 42 33 06",
".":"26 26",",":"25 17","!":"20 23|26 26","?":"01 10 30 41 42 23 24|26 26","-":"13 33",":":"22 22|25 25","'":"20 21"," ":""};
const NARROW={".":0,",":1,"!":0,":":0,"'":0,I:2," ":2};
const ACCENT={"\u0301":[[[2,-1],[3,-2]]],"\u0300":[[[1,-2],[2,-1]]],"\u0302":[[[1,-1],[2,-2],[3,-1]]],"\u0303":[[[0,-1],[1,-2],[3,-1],[4,-2]]],"\u0327":[[[2,6],[2,7],[1,8]]]};
let tx=0,ty=0;
const T=id=>+$(id).value;
function textPixels(){
  const h=T("tH"),t=T("tT"),gap=T("tS"),R=T("tR"),mode=$("tMode").value,u=(h-t)/6,px=new Set();
  const glyphs=[...$("tText").value.toUpperCase()].map(ch=>{
    const[c,...marks]=ch.normalize("NFD");
    if(!(c in FONT))return null;
    const cols=NARROW[c]??4,shift=c==="I"?1:c===","?1:".!:'".includes(c)?2:0;
    const lines=FONT[c].split("|").filter(Boolean).map(l=>l.split(" ").map(q=>[+q[0],+q[1]]));
    for(const m of marks)lines.push(...ACCENT[m]||[]);
    return{lines,shift,cols,w:c===" "?cols*u:cols*u+t};
  }).filter(Boolean);
  const total=glyphs.reduce((a,g)=>a+g.w+gap,-gap);
  const dot=(x,y)=>{if(x>=0&&y>=0&&x<W&&y<H)px.add(y*W+x);};
  function seg(a,b){
    if(t===1){
      let[x,y]=a.map(Math.floor);const[x1,y1]=b.map(Math.floor),dx=Math.abs(x1-x),dy=-Math.abs(y1-y),sx=x<x1?1:-1,sy=y<y1?1:-1;
      let e=dx+dy;
      for(;;){dot(x,y);if(x===x1&&y===y1)break;const e2=2*e;if(e2>=dy){e+=dy;x+=sx;}if(e2<=dx){e+=dx;y+=sy;}}
      return;
    }
    const r=t/2,vx=b[0]-a[0],vy=b[1]-a[1],L=vx*vx+vy*vy;
    for(let y=Math.floor(Math.min(a[1],b[1])-r);y<=Math.max(a[1],b[1])+r;y++)
      for(let x=Math.floor(Math.min(a[0],b[0])-r);x<=Math.max(a[0],b[0])+r;x++){
        const k=L?Math.max(0,Math.min(1,((x+.5-a[0])*vx+(y+.5-a[1])*vy)/L)):0;
        if(Math.hypot(x+.5-a[0]-k*vx,y+.5-a[1]-k*vy)<=r)dot(x,y);
      }
  }
  let pos=-total/2;
  for(const g of glyphs){
    const mid=pos+g.w/2;pos+=g.w+gap;
    let cx=tx+mid,cy=ty,a=0;
    if(mode!=="line"){
      const top=mode==="top",th=(top?-1:1)*Math.PI/2+(top?1:-1)*mid/R;
      cx=tx+R*Math.cos(th);cy=ty+R*Math.sin(th);a=th+(top?1:-1)*Math.PI/2;
    }
    const cos=Math.cos(a),sin=Math.sin(a);
    const map=([gx,gy])=>{
      const x=(gx-g.shift-g.cols/2)*u,y=(gy-3)*u;
      let X=cx+x*cos-y*sin,Y=cy+x*sin+y*cos;
      if(mode==="line"){X=Math.round(X-t/2)+t/2;Y=Math.round(Y-t/2)+t/2;} // snap to the grid
      return[X,Y];
    };
    for(const l of g.lines)for(let i=1;i<l.length;i++)seg(map(l[i-1]),map(l[i]));
  }
  return px;
}
function textChanged(){
  for(const id of["tH","tT","tS","tR"])label(id);
  $("tRl").hidden=$("tMode").value==="line";
  draw();
}
function openText(){
  tx=Math.round(W/2);ty=Math.round(H/2);
  $("tH").max=Math.max(20,Math.round(H/2));$("tR").max=Math.max(W,H);
  const h=Math.max(7,Math.round(Math.min(W,H)*.12));
  $("tH").value=h;$("tT").value=Math.max(1,Math.round(h/6));$("tS").value=Math.max(1,Math.round(h/8));
  $("tR").value=Math.round(Math.min(W,H)*.38);
  textChanged();
}
function applyText(){
  stroke=new Map();
  for(const i of textPixels())change(i,color);
  commit();setTool("pan");paint();
}
