// ---------- project and export ----------
function saveBlob(blob,name){
  if(!blob)return alert("Image too large for that scale.");
  const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download=name;a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),1000);
}
function artCanvas(scale){
  const small=document.createElement("canvas");small.width=W;small.height=H;
  small.getContext("2d").putImageData(toImage(current(),W,H),0,0);
  const c=document.createElement("canvas");c.width=W*scale;c.height=H*scale;
  const x=c.getContext("2d");x.imageSmoothingEnabled=false;x.drawImage(small,0,0,c.width,c.height);
  return c;
}
$("xPng").onclick=()=>{const k=+$("scale").value;artCanvas(k).toBlob(b=>saveBlob(b,`pixelstudio-${W*k}x${H*k}.png`));};
$("xGuide").onclick=()=>{
  const k=Math.floor(Math.min(24,8000/Math.max(W,H),Math.sqrt(48e6/(W*H))));
  if(k<6)return alert("Image too large for a guide. Crop it or reduce the size.");
  const list=counts(),num=new Map(list.map(([c],i)=>[c,i+1])),m=30,rows=Math.ceil(list.length/6);
  const c=document.createElement("canvas");c.width=Math.max(W*k+m,720);c.height=H*k+m+rows*24+10;
  const x=c.getContext("2d");x.fillStyle="#fff";x.fillRect(0,0,c.width,c.height);
  x.drawImage(artCanvas(k),m,m);
  x.textAlign="center";x.textBaseline="middle";
  if(k>=12){x.font=`${Math.floor(k*.5)}px monospace`;
    for(let i=0;i<W*H;i++){const q=at(i);if(q<0)continue;const[r,g,b]=RGB[q];x.fillStyle=r*.3+g*.6+b*.1>130?"#000":"#fff";x.fillText(num.get(q),m+(i%W+.5)*k,m+((i/W|0)+.5)*k);}}
  x.font="11px sans-serif";x.fillStyle="#000";
  for(const[n,len,vert]of[[W,H,1],[H,W,0]])for(let i=0;i<=n;i++){
    x.strokeStyle=i%10?"#0003":"#e0007a";x.beginPath();
    if(vert){x.moveTo(m+i*k,m);x.lineTo(m+i*k,m+len*k);if(!(i%10))x.fillText(i,m+i*k,m/2);}
    else{x.moveTo(m,m+i*k);x.lineTo(m+len*k,m+i*k);if(!(i%10))x.fillText(i,m/2,m+i*k);}
    x.stroke();
  }
  x.textAlign="left";x.font="13px monospace";
  list.forEach(([q,n],i)=>{const X=10+(i%6)*118,Y=H*k+m+10+Math.floor(i/6)*24;x.fillStyle="#"+HEX[q];x.fillRect(X,Y,18,18);x.strokeRect(X,Y,18,18);x.fillStyle="#000";x.fillText(`${i+1}: ${n}`,X+24,Y+9);});
  c.toBlob(b=>saveBlob(b,`guide-${W}x${H}.png`));
};
$("xCsv").onclick=()=>saveBlob(new Blob(["number,colour,pixels\n"+counts().map(([k,n],i)=>`${i+1},#${HEX[k]},${n}`).join("\n")],{type:"text/csv"}),"colours.csv");
function projectData(){
  const c=document.createElement("canvas");c.width=img.width;c.height=img.height;c.getContext("2d",{willReadFrequently:true}).drawImage(img,0,0); // the same pixels the conversion reads, even for JPEG
  return JSON.stringify({app:"pixelstudio",game,owned:[...owned],width:W,settings,edits:[...edits],mask:mask?[...mask.entries()].filter(e=>e[1]):[],image:c.toDataURL()});
}
const db=(mode,fn)=>new Promise((ok,no)=>{
  const r=indexedDB.open("pixelstudio",1);
  r.onupgradeneeded=()=>r.result.createObjectStore("s");r.onerror=no;
  r.onsuccess=()=>{const q=fn(r.result.transaction("s",mode).objectStore("s"));q.onsuccess=()=>ok(q.result);q.onerror=no;};
});
let saveTimer;
function autosave(){
  clearTimeout(saveTimer);
  saveTimer=setTimeout(async()=>{if(!base||stroke)return;try{const data=projectData();await db("readwrite",s=>s.put(data,"last"));}catch{}},2500);
}
(async()=>{try{
  const last=await db("readonly",s=>s.get("last"));
  if(last&&!img){$("resume").hidden=false;$("resume").onclick=e=>{e.stopPropagation();openProject(new Blob([last]));};}
}catch{}})();
$("saveP").onclick=()=>{
  saveBlob(new Blob([projectData()],{type:"application/json"}),"pixelstudio-project.json");
};
async function openProject(f){
  try{
    const p=JSON.parse(await f.text());
    if(!["pixelstudio","pixelforge"].includes(p.app)||!String(p.image).startsWith("data:image/"))throw 0;
    const i=await readImage(p.image);
    original=i;img=null;setGame(GAMES[p.game]?p.game:"wplace");
    owned=new Set(p.owned.filter(k=>k>=0&&k<HEX.length));palette();
    settings={...DEF};for(const k in DEF)if(typeof p.settings[k]===typeof DEF[k])settings[k]=p.settings[k];
    styleId="";$("w").value=+p.width;
    loaded=()=>{for(const[i,v]of p.mask||[])if(i>=0&&i<mask.length&&(v===1||v===2))mask[i]=v;base=dither(raw,dinfo,W,settings,mask);edits=new Map(p.edits.filter(([i,k])=>i>=0&&i<W*H&&k>=-1&&k<HEX.length));paint();};
    setImage(i);markStyle();
  }catch{alert("Not a valid Pixel Studio project.");}
}
