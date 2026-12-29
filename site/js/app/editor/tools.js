// ---------- tools ----------
let space=false,selDrag=null,dadd=true,dlast=null,stroke=null,drag=null,start=null,moving=null,cropBox=null,brush=1,mirror=false,global=false,filled=false,splitting=false;
function setColor(k){
  color=k;$("sw").style.background="#"+HEX[k];
  all("#pal button").forEach(b=>b.classList.toggle("cur",+b.dataset.i===k));
  if(base&&tool==="text")draw();
}
function options(){
  const o=$("opts");let h="";
  if(["pen","erase","line","rect","oval"].includes(tool))h+=`Thickness <input type="range" id="bsize" min="1" max="30" value="${brush}" style="width:110px"><b id="bval">${brush}</b>`;
  if(["pen","erase"].includes(tool))h+=`<button id="mir" class="${mirror?"on":""}">${icon("mirror")}Mirror</button>`;
  if(["rect","oval"].includes(tool))h+=`<button id="filled" class="${filled?"on":""}">Filled</button>`;
  if(["fill","wand"].includes(tool))h+=`<button id="glob" class="${global?"on":""}">Whole image (replace colour)</button>`;
  if(tool==="dither")h+=`<button id="oAdd" class="${dadd?"on":""}">Add dots</button><button id="oDel" class="${dadd?"":"on"}">Remove dots</button>`;
  if(tool==="crop")h+=`<span>Drag over the area to keep.</span><button id="uncrop">Restore original</button>`;
  if(sel||tool==="select"||tool==="lasso")h+=selOptions();
  o.innerHTML=h;o.hidden=!h||!base;
  if(sel){for(const[id,,fn]of SELBTN)$(id).onclick=fn;$("sStyle").onchange=e=>{if(e.target.value)restyle(withKept(styleOf(e.target.value)));e.target.value="";};}
  if($("bsize"))$("bsize").oninput=e=>{brush=+e.target.value;$("bval").textContent=brush;};
  if($("mir"))$("mir").onclick=()=>{mirror=!mirror;options();};
  if($("filled"))$("filled").onclick=()=>{filled=!filled;options();};
  if($("glob"))$("glob").onclick=()=>{global=!global;options();};
  if($("oAdd")){$("oAdd").onclick=()=>brushDither(true);$("oDel").onclick=()=>brushDither(false);}
  if($("uncrop"))$("uncrop").onclick=uncrop;
}
function setTool(t){
  tool=t;preview=cropBox=null;
  all("[data-t]").forEach(b=>b.classList.toggle("on",b.dataset.t===t));
  if(t==="dither"){$("dAdd").classList.toggle("on",dadd);$("dDel").classList.toggle("on",!dadd);}
  else{$("dAdd").classList.remove("on");$("dDel").classList.remove("on");}
  view.style.cursor=t==="pan"?"grab":t==="text"?"move":"crosshair";
  $("txt").hidden=t!=="text"||!base;options();
  if(base){if(t==="text")openText();else draw();}
}
function change(i,k){
  if((sel&&!sel[i])||at(i)===k)return;
  if(!stroke.has(i))stroke.set(i,edits.get(i));
  edits.set(i,k);
}
function commit(){if(stroke?.size){step_(3);undo.push(stroke);if(undo.length>100)undo.shift();redo=[];}stroke=null;}
function step(from,to){
  const s=from.pop();if(!s)return;
  const inv=new Map();
  for(const[i,v]of s){inv.set(i,edits.get(i));v===undefined?edits.delete(i):edits.set(i,v);}
  to.push(inv);paint();
}
const step_=n=>all("#steps span").forEach((e,i)=>e.classList.toggle("on",i===n-1));
const inside=(x,y)=>x>=0&&y>=0&&x<W&&y<H;
function stamp(set,x,y){
  const a=Math.floor((brush-1)/2);
  for(let j=0;j<brush;j++)for(let i=0;i<brush;i++){const X=x-a+i,Y=y-a+j;if(inside(X,Y))set.add(Y*W+X);}
}
function linePx(set,a,b){
  const n=Math.max(Math.abs(b[0]-a[0]),Math.abs(b[1]-a[1]),1);
  for(let i=0;i<=n;i++)stamp(set,Math.round(a[0]+(b[0]-a[0])*i/n),Math.round(a[1]+(b[1]-a[1])*i/n));
}
function shape(a,b){
  const set=new Set();
  if(tool==="line"){linePx(set,a,b);return set;}
  const x0=Math.min(a[0],b[0]),x1=Math.max(a[0],b[0]),y0=Math.min(a[1],b[1]),y1=Math.max(a[1],b[1]);
  const cx=(x0+x1+1)/2,cy=(y0+y1+1)/2,rx=(x1-x0+1)/2,ry=(y1-y0+1)/2;
  const within=(x,y,t)=>{
    if(tool==="rect")return x>=x0+t&&x<=x1-t&&y>=y0+t&&y<=y1-t;
    if(rx<=t||ry<=t)return false;
    return((x+.5-cx)/(rx-t))**2+((y+.5-cy)/(ry-t))**2<=1;
  };
  for(let y=Math.max(0,y0);y<=Math.min(H-1,y1);y++)for(let x=Math.max(0,x0);x<=Math.min(W-1,x1);x++)
    if(within(x,y,0)&&(filled||!within(x,y,brush)))set.add(y*W+x);
  return set;
}
function flood(s,k){
  const from=at(s);if(from===k)return;
  if(global){for(let i=0;i<W*H;i++)if(at(i)===from)change(i,k);return;}
  const stack=[s];
  while(stack.length){
    const i=stack.pop();if(at(i)!==from)continue;
    change(i,k);
    if(i%W)stack.push(i-1);if(i%W<W-1)stack.push(i+1);if(i>=W)stack.push(i-W);if(i<W*(H-1))stack.push(i+W);
  }
}
function brushAt(a,b){
  const set=new Set();linePx(set,a,b);
  const k=tool==="erase"?-1:color;
  for(const i of set){change(i,k);if(mirror)change(i-(i%W)+(W-1-i%W),k);}
}
const pt=e=>{const r=view.getBoundingClientRect();return[e.clientX-r.left,e.clientY-r.top];};
const cell=e=>{const[x,y]=pt(e);return[Math.floor((x-ox)/zoom),Math.floor((y-oy)/zoom)];};
let last=null;
view.onpointerdown=e=>{
  if(!base)return;
  view.setPointerCapture(e.pointerId);
  const[px]=pt(e);
  if(showSplit&&Math.abs(px-view.clientWidth*splitAt)<14){splitting=true;return;}
  if(tool==="pan"||e.button||space){drag=[e.clientX-ox,e.clientY-oy];return;}
  const c=cell(e),[x,y]=c;
  if(tool==="text"){moving=[x-tx,y-ty];return;}
  if(tool==="select"){start=[x,y];return;}
  if(tool==="lasso"){lasso=[c];return;}
  if(tool==="crop"){start=[Math.max(0,Math.min(W,x)),Math.max(0,Math.min(H,y))];return;}
  if(["line","rect","oval"].includes(tool)){start=c;preview=shape(c,c);draw();return;}
  if(tool==="pen"||tool==="erase"){stroke=new Map();last=c;brushAt(c,c);paint();return;}
  if(tool==="dither"){dlast=c;dab(c,c);return;}
  if(!inside(x,y))return;
  const i=y*W+x;
  if(tool==="pick"){if(at(i)>=0){setColor(at(i));setTool("pen");}return;}
  stroke=new Map();flood(i,tool==="wand"?-1:color);commit();paint();
};
view.onpointermove=e=>{
  if(!base)return;
  const c=cell(e),[x,y]=c;
  $("pos").textContent=inside(x,y)?`x ${x} · y ${y}${at(y*W+x)>=0?" · #"+HEX[at(y*W+x)]:""}`:"";
  if(splitting){splitAt=Math.max(0,Math.min(1,pt(e)[0]/view.clientWidth));draw();}
  else if(drag){ox=e.clientX-drag[0];oy=e.clientY-drag[1];draw();}
  else if(moving){tx=x-moving[0];ty=y-moving[1];draw();}
  else if(lasso){lasso.push(c);draw();}
  else if(start&&tool==="select"){preview=null;selDrag=[start,c];draw();}
  else if(start&&tool==="crop"){cropBox=[start,[Math.max(0,Math.min(W,x)),Math.max(0,Math.min(H,y))]];draw();}
  else if(dlast){dab(dlast,c);dlast=c;}
  else if(start){preview=shape(start,c);draw();}
  else if(stroke){brushAt(last,c);last=c;paint();}
};
view.onpointerup=view.onpointercancel=()=>{
  if(lasso){const pts=lasso;lasso=null;setSel(pts.length>2?polySel(pts):null);}
  else if(start&&tool==="select"){const d=selDrag;selDrag=null;setSel(d?rectSel(...d):null);}
  else if(start&&tool==="crop"&&cropBox)crop(...cropBox);
  else if(start&&preview){stroke=new Map();for(const i of preview)change(i,color);commit();preview=null;paint();}
  const painting=!!stroke;
  drag=start=moving=cropBox=dlast=null;splitting=false;commit();if(painting)paint();else draw();
};
view.oncontextmenu=e=>e.preventDefault();
view.addEventListener("wheel",e=>{e.preventDefault();zoomAt(Math.exp(-e.deltaY*.0015),...pt(e));},{passive:false});
function dab(a,b){
  const r=+$("dsize").value/2,n=Math.max(Math.abs(b[0]-a[0]),Math.abs(b[1]-a[1]),1);
  for(let k=0;k<=n;k+=Math.max(1,r/3)){
    const cx=a[0]+(b[0]-a[0])*k/n,cy=a[1]+(b[1]-a[1])*k/n;
    for(let y=Math.max(0,Math.floor(cy-r));y<=Math.min(H-1,cy+r);y++)for(let x=Math.max(0,Math.floor(cx-r));x<=Math.min(W-1,cx+r);x++)
      if((x-cx)**2+(y-cy)**2<=r*r)mask[y*W+x]=dadd?1:2;
  }
  redither();
}
