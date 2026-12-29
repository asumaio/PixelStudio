// ----- selection -----
function setSel(mk){
  sel=mk&&mk.some(v=>v)?mk:null;selAdj=null;
  if(sel){
    selCanvas.width=W;selCanvas.height=H;
    const id=new ImageData(W,H);
    for(let i=0;i<W*H;i++){
      const x=i%W,y=i/W|0;
      const edge=sel[i]&&(!x||!y||x===W-1||y===H-1||!sel[i-1]||!sel[i+1]||!sel[i-W]||!sel[i+W]);
      id.data.set(edge?((x+y)&2?[255,255,255,255]:[0,0,0,255]):sel[i]?[0,0,0,0]:[0,0,0,70],i*4);
    }
    selCanvas.getContext("2d").putImageData(id,0,0);
  }
  options();draw();
}
function rectSel(a,b){
  const mk=new Uint8Array(W*H);
  for(let y=Math.max(0,Math.min(a[1],b[1]));y<=Math.min(H-1,Math.max(a[1],b[1]));y++)
    for(let x=Math.max(0,Math.min(a[0],b[0]));x<=Math.min(W-1,Math.max(a[0],b[0]));x++)mk[y*W+x]=1;
  return mk;
}
function polySel(pts){
  const c=document.createElement("canvas");c.width=W;c.height=H;
  const x=c.getContext("2d");x.beginPath();pts.forEach(([a,b],i)=>i?x.lineTo(a+.5,b+.5):x.moveTo(a+.5,b+.5));x.fill();
  const d=x.getImageData(0,0,W,H).data;
  return Uint8Array.from({length:W*H},(_,i)=>d[i*4+3]>127?1:0);
}
const eachSel=f=>{for(let i=0;i<W*H;i++)if(sel[i])f(i);};
function editSel(f){stroke=new Map();eachSel(f);commit();paint();}
// reconvert with other settings and keep only the selected pixels
function restyle(st){
  if(!sel)return;
  const w=W,h=H,area=sel,{map,msg}=job(w,h,st);
  $("busy").hidden=false;
  runSel(msg,d=>{
    $("busy").hidden=true;
    if(w!==W||h!==H||area!==sel)return;
    const flat=finish(d.idx,w,h,{...st,rmbg:0,border:0},map),out=dither(flat,infoOf(d,flat,map),w,st,mask);
    editSel(i=>change(i,out[i]));
  },()=>{$("busy").hidden=true;});
}
function filterSel(k,v){
  selAdj??={bri:0,con:0,sat:0,gray:0,u:0};
  selAdj[k]+=v;
  const st={...settings,adj:1};
  for(const q in selAdj)st[q]=Math.max(0,st[q]+selAdj[q]);
  st.gray=Math.min(100,st.gray);st.u=Math.min(10,st.u);
  restyle(st);
}
function smoothSel(){
  editSel(i=>{
    const x=i%W,y=i/W|0,n={};
    for(let j=-1;j<=1;j++)for(let q=-1;q<=1;q++)if(inside(x+q,y+j)){const k=at(i+j*W+q);n[k]=(n[k]||0)+1;}
    const best=Object.keys(n).sort((a,b)=>n[b]-n[a])[0];
    if(n[best]>=5)change(i,+best);
  });
}
const SELBTN=[["sBri","Lighten",()=>filterSel("bri",15)],["sDark","Darken",()=>filterSel("bri",-15)],["sSat","+ Colour",()=>filterSel("sat",30)],["sDes","− Colour",()=>filterSel("sat",-30)],
 ["sCon","Contrast",()=>filterSel("con",20)],["sGray","B/W",()=>filterSel("gray",100)],["sSimp","Simplify",()=>filterSel("u",3)],["sSmooth","Smooth",smoothSel],
 ["sDot","Add dots",()=>{eachSel(i=>mask[i]=1);redither();}],["sNoDot","Remove dots",()=>{eachSel(i=>mask[i]=2);redither();}],
 ["sFill","Paint",()=>editSel(i=>change(i,color))],["sDel","Erase",()=>editSel(i=>change(i,-1))],
 ["sInv","Invert",()=>setSel(sel.map(v=>1-v))],["sNone","Deselect (Ctrl+D)",()=>setSel(null)]];
function selOptions(){
  if(!sel)return tool==="lasso"?"Draw around the area.":"Drag to select an area.";
  return SELBTN.map(([id,n])=>`<button id="${id}">${n}</button>`).join("")+
    `<select id="sStyle"><option value="">Apply style…</option>${PRESETS.filter(p=>p[3]).map(p=>`<option value="${p[0]}">${p[1]}</option>`).join("")}</select>`;
}
let cropPast=[],cropNext=[];
const snapshot=()=>({img,w:W,edits:new Map(edits),mask:mask?.slice(),undo:[...undo],redo:[...redo],settings:{...settings},styleId});
function restore(s){
  loaded=()=>{edits=s.edits;undo=s.undo;redo=s.redo;if(s.mask&&s.mask.length===W*H)mask=s.mask;base=dither(raw,dinfo,W,settings,mask);paint();};
  $("w").value=s.w;styleId=s.styleId;setImage(s.img,false,s.settings);markStyle();
}
function history(back){
  const[from,to]=back?[undo,redo]:[redo,undo];
  if(from.length)return step(from,to);
  const[past,next]=back?[cropPast,cropNext]:[cropNext,cropPast];
  if(past.length){next.push(snapshot());restore(past.pop());}
}
function uncrop(){if(img!==original&&cropPast.length){const first=cropPast[0];cropPast=[];cropNext=[];restore(first);}}
function crop(a,b){
  const k=img.width/W,x=Math.min(a[0],b[0])*k,y=Math.min(a[1],b[1])*k,w=Math.abs(b[0]-a[0])*k,h=Math.abs(b[1]-a[1])*img.height/H;
  if(w<8||h<8)return;
  const c=document.createElement("canvas");c.width=Math.round(w);c.height=Math.round(h);
  c.getContext("2d").drawImage(img,x,Math.min(a[1],b[1])*img.height/H,w,h,0,0,c.width,c.height);
  const i=new Image();i.onload=()=>{cropPast.push(snapshot());cropNext=[];setImage(i,true);};i.src=c.toDataURL();
}
