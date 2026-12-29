// ---------- palette and interface ----------
const label=id=>$(id).previousElementSibling.textContent=$(id).value;
function palette(){
  $("pal").innerHTML=HEX.map((h,i)=>`<button data-i="${i}" class="${owned.has(i)?"":"off"}${i===color?" cur":""}" style="background:#${h}" title="#${h}">${GAMES[game].free&&i>=GAMES[game].free?'<span style="color:#fff;text-shadow:0 0 2px #000">•</span>':""}</button>`).join("");
}
function setOwned(s){owned=s;store.set("own_"+game,[...s]);palette();refresh();}
const toggle=b=>{const i=+b.dataset.i,s=new Set(owned);s.has(i)?s.delete(i):s.add(i);setOwned(s);};
$("pal").onclick=e=>{const b=e.target.closest("button");if(b)setColor(+b.dataset.i);};
$("pal").ondblclick=e=>{const b=e.target.closest("button");if(b)toggle(b);};
$("pal").oncontextmenu=e=>{e.preventDefault();const b=e.target.closest("button");if(b)toggle(b);};
$("free").onclick=()=>setOwned(new Set(HEX.map((_,i)=>i).slice(0,GAMES[game].free)));
$("all").onclick=()=>setOwned(new Set(HEX.map((_,i)=>i)));
$("useCustom").onclick=()=>{
  const list=[...new Set(($("custom").value.match(/[0-9a-f]{6}/gi)||[]).map(h=>h.toLowerCase()))].slice(0,200);
  if(list.length<2)return alert("Paste at least 2 hex colours.");
  GAMES.custom.hex=list;store.set("custom",list);store.set("own_custom",null);setGame("custom");
};
$("used").onclick=e=>{const d=e.target.closest(".used");if(!d)return;const k=+d.dataset.k;highlight=highlight===k?-1:k;setColor(k);paint();};
all("#tabs button").forEach(b=>b.onclick=()=>{all("#tabs button").forEach(x=>x.classList.toggle("on",x===b));all(".page").forEach(p=>p.hidden=p.id!=="p-"+b.dataset.p);});
for(const id of["cool","team"]){label(id);$(id).oninput=()=>{label(id);stats();};}
$("w").onchange=schedule;
$("sizes").onclick=e=>{const b=e.target.closest("button");if(!b||!img)return;$("w").value=b.dataset.px||Math.round(Math.min(img.width,4000)/b.dataset.f);schedule();};
all("[data-t]").forEach(b=>b.onclick=()=>setTool(b.dataset.t));
$("sw").onclick=()=>setTool("pen");$("help").onclick=()=>$("keys").showModal();
const brushDither=add=>{if(!base)return;dadd=add;setTool("dither");$("dAdd").classList.toggle("on",add);$("dDel").classList.toggle("on",!add);};
$("dAdd").onclick=()=>brushDither(true);$("dDel").onclick=()=>brushDither(false);
$("dClear").onclick=()=>{mask?.fill(0);redither();};
label("dsize");$("dsize").oninput=()=>label("dsize");
const setDith=()=>{syncDith();redither();thumbs();};
// artist shading is computed during conversion; other patterns apply immediately
function applyFinish(again){pickFinish();setDith();if(ARTIST[settings.pattern]&&(again||!dinfo?.art))schedule();}
for(const id of["dith","pattern","dstr","dcolor"])$(id).oninput=()=>{
  settings[id]=id==="dith"?+$(id).checked:id==="dstr"?+$(id).value:$(id).value;applyFinish(id==="dstr");
};
$("fSolid").onclick=()=>{settings.dith=0;mask?.fill(0);applyFinish();};
$("fArt").onclick=()=>{settings.dith=1;if(!ARTIST[settings.pattern])settings.pattern="artist";applyFinish();};
$("fDots").onclick=()=>{settings.dith=1;if(ARTIST[settings.pattern])settings.pattern="bayer4";applyFinish();};
$("algo").onchange=e=>{settings.algo=e.target.value;refresh();};
$("undo").onclick=()=>history(true);$("redo").onclick=()=>history(false);
$("fit").onclick=fit;$("zin").onclick=()=>zoomAt(1.4);$("zout").onclick=()=>zoomAt(1/1.4);
$("cmp").onclick=()=>{showSplit=!showSplit;$("cmp").classList.toggle("on",showSplit);draw();};
$("gridb").onclick=()=>{grid=!grid;$("gridb").classList.toggle("on",grid);draw();};
for(const id of["tText","tMode","tH","tT","tS","tR"])$(id).oninput=textChanged;
$("tApply").onclick=applyText;
$("game").innerHTML=Object.entries(GAMES).map(([k,g])=>`<option value="${k}">${g.name}</option>`).join("");
$("game").onchange=e=>setGame(e.target.value);
$("open").onclick=$("drop").onclick=()=>$("file").click();
$("file").onchange=e=>{load(e.target.files[0]);e.target.value="";};
$("openP").onclick=()=>$("pfile").click();
$("pfile").onchange=e=>{if(e.target.files[0])openProject(e.target.files[0]);e.target.value="";};
// lone pixels (no neighbour of the same colour), outside dotted zones
function loose(){
  const out=[];
  for(let i=0;i<W*H;i++){
    const k=at(i),x=i%W,y=i/W|0;
    if(k<0||mask[i]===1||(settings.dith&&mask[i]!==2&&(!ARTIST[settings.pattern]||dinfo.art?.lev[i])))continue;
    const seen={};let same=false;
    for(let j=-1;j<=1;j++)for(let q=-1;q<=1;q++){
      if(!j&&!q||!inside(x+q,y+j))continue;
      const n=at(i+j*W+q);
      if(n===k)same=true;else if(n>=0)seen[n]=(seen[n]||0)+1;
    }
    const best=Object.keys(seen).sort((a,b)=>seen[b]-seen[a])[0];
    if(!same&&best!==undefined)out.push([i,+best]);
  }
  return out;
}
function checkup(){
  const n=loose().length;
  $("check").textContent=n?`${n.toLocaleString("en")} lone pixels (sometimes highlights or details: check after cleaning).`:"No lone pixels. Ready to paint.";
  $("polish").disabled=!n;
}
$("polish").onclick=()=>{stroke=new Map();for(const[i,k]of loose())change(i,k);commit();paint();checkup();};
$("export").onclick=()=>{step_(4);checkup();$("exports").showModal();};
ondragover=e=>e.preventDefault();
ondrop=e=>{e.preventDefault();const f=e.dataTransfer.files[0];if(f)/\.json$/i.test(f.name)?openProject(f):load(f);};
onpaste=e=>{
  if(e.target.matches("input,textarea"))return;
  const f=[...e.clipboardData.files][0],t=e.clipboardData.getData("text");
  if(f)load(f);else if(/<svg[\s>]/i.test(t))load(new File([t],"pasted.svg",{type:"image/svg+xml"}));
};
onkeydown=e=>{
  if(e.target.matches("input[type=text],input[type=number],textarea,select")||!base)return;
  const k=e.key.toLowerCase();
  if(e.ctrlKey||e.metaKey){
    if(k==="z"){e.preventDefault();history(!e.shiftKey);}
    if(k==="d"){e.preventDefault();setSel(null);}
    if(k==="a"){e.preventDefault();setSel(new Uint8Array(W*H).fill(1));}
    if(k==="y"){e.preventDefault();history(false);}
    return;
  }
  if(k===" "){e.preventDefault();space=true;view.style.cursor="grab";return;}
  const t=Object.keys(TOOLS).find(n=>TOOLS[n][1].toLowerCase()===k);
  if(k==="["||k==="]"){const d=k==="]"?1:-1;brush=Math.max(1,Math.min(30,brush+d));$("dsize").value=+$("dsize").value+d*4;label("dsize");options();return;}
  if(k==="escape"){setSel(null);setTool("pan");return;}
  if(e.key==="?"){$("keys").showModal();return;}
  if(t)setTool(t);
  if(k==="0")fit();
  if(k==="o"){showOrig=true;draw();}
};
onkeyup=e=>{
  if(e.key===" "){space=false;view.style.cursor=tool==="pan"?"grab":"crosshair";}
  if(e.key.toLowerCase()==="o"){showOrig=false;draw();}};
new ResizeObserver(()=>fit()).observe($("stage"));
document.fonts.load("14px PX");
cards();syncTune();setGame(game);
