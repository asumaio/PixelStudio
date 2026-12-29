// ---------- styles ----------
const DEF={mode:"filter",eng:0,u:3,s:1,c:1,o:0,ink:0,fine:0,ln:0,lift:0,det:0,soft:2,sat:100,con:100,bri:100,gray:0,rmbg:0,border:0,bcolor:"white",bw:0,flatbg:0,dith:0,pattern:"bayer4",dstr:100,dcolor:"auto",algo:"balanced"};
const ALGOS={balanced:[.7,2],light:[3,1],hue:[.3,4],plain:[1,1]};
const S=(o)=>({...DEF,...o});
const PRESETS=[
 ["auto","Automatic","sparkle",null],
 ["flat","Flag / logo","flag",S({mode:"flat"})],
 ["draw","Drawing","pencil",S({eng:1,ln:10,u:2,s:1,c:2,ink:0,fine:1,det:3,flatbg:1,dith:1,pattern:"artist"})],
 ["anime","Anime","star",S({eng:1,ln:10,u:3,s:1,c:2,ink:0,fine:1,det:4,soft:1,sat:112,flatbg:1,dith:1,pattern:"artist"})],
 ["photo","Photo","mountain",S({ln:5,lift:0,u:2,s:2,c:3,det:3,soft:2,sat:108,dith:1,pattern:"artist"})],
 ["portrait","Portrait","face",S({ln:7,u:1,s:1,c:3,det:4,soft:3,con:106,dith:1,pattern:"artist"})],
 ["poster","Pop poster","poster",S({u:8,s:3,c:3,o:3,soft:0,sat:145,con:120})],
 ["mono","Black and white","moon",S({ln:7,u:2,s:1,c:2,det:2,gray:100,con:112,dith:1,pattern:"artist"})],
 ["stencil","2-tone stencil","ghost",S({u:6,s:2,c:2,gray:100,con:135,bw:1})],
 ["sticker","Sticker","sticker",S({eng:1,ln:10,u:4,s:1,c:2,ink:3,rmbg:1,border:3,dith:1,pattern:"artist"})],
 ["dithphoto","Dithered photo","grid",S({u:0,s:1,c:0,soft:2,dith:1})],
 ["retro","Retro 8-bit","sparkle",S({u:1,s:1,c:1,sat:125,con:110,dith:1,pattern:"bayer2",dstr:130})],
 ["crisp","Faithful (no filters)","image",S({u:0,s:0,c:0,soft:1})]];
let settings={...PRESETS[2][3]},styleId="auto",autoId="draw",mine=store.get("styles")||[];
const TUNE=[["u","Even out areas",0,10],["s","Smooth textures",0,3],["c","Clean stray pixels",0,4],["ink","Clean stroke",0,5],["ln","Fine lines",0,20],["det","Enhance details",0,8],["o","Enhance outlines",0,5],["soft","Soft colours (skin)",0,5],["sat","Saturation",0,200],["con","Contrast",50,180],["bri","Brightness",50,160],["lift","Open shadows",0,20],["gray","Black and white",0,100],["border","Border around (sticker)",0,12]];
$("p-tune").innerHTML=TUNE.map(([k,n,a,b])=>`<label>${n} <b></b><input type="range" data-k="${k}" min="${a}" max="${b}"></label>`).join("")+
 `<label>Border colour<select id="bcolor" style="width:100%"><option value="white">White</option><option value="black">Black</option></select></label>
 <label class="chk"><input type="checkbox" data-k="rmbg"> Remove the background automatically</label>
 <label class="chk"><input type="checkbox" data-k="bw"> Black and white only</label>
 <label class="chk"><input type="checkbox" data-k="flatbg"> Single-colour background</label>
 <label class="chk"><input type="checkbox" data-k="eng"> Paint by zones (solid colours, like by hand)</label>
 <label class="chk"><input type="checkbox" id="flatk"> Flat colour mode (flags)</label>`;
function syncDith(){
  $("dith").checked=!!settings.dith;$("dcolor").value=settings.dcolor;$("algo").value=settings.algo;
  $("fSolid").classList.toggle("on",!settings.dith);$("fArt").classList.toggle("on",!!settings.dith&&!!ARTIST[settings.pattern]);$("fDots").classList.toggle("on",!!settings.dith&&!ARTIST[settings.pattern]);$("pattern").value=settings.pattern;$("dstr").value=settings.dstr;label("dstr");
}
function syncTune(){
  syncDith();
  all("#p-tune [data-k]").forEach(e=>{const v=settings[e.dataset.k];if(e.type==="checkbox")e.checked=!!v;else{e.value=v;e.previousElementSibling.textContent=v;}});
  for(const k of["ink","ln","o","soft","lift","flatbg"]){const e=document.querySelector(`#p-tune [data-k="${k}"]`);if(e)e.closest("label").hidden=!!settings.eng&&settings.mode!=="flat";} // no effect when painting by zones
  $("bcolor").value=settings.bcolor;$("flatk").checked=settings.mode==="flat";
}
all("#p-tune [data-k]").forEach(e=>e.oninput=()=>{
  settings[e.dataset.k]=e.type==="checkbox"?+e.checked:+e.value;if(e.dataset.k==="ink")settings.fine=0; // automatic stroke only until the person chooses
  if(e.previousElementSibling)e.previousElementSibling.textContent=e.value;
  if(e.dataset.k==="eng")syncTune();
  styleId="";markStyle();schedule();
});
$("bcolor").onchange=e=>{settings.bcolor=e.target.value;schedule();};
$("flatk").onchange=e=>{settings.mode=e.target.checked?"flat":"filter";styleId="";markStyle();schedule();};
let autoDark=false;
const styleOf=id=>id==="auto"?{...PRESETS.find(p=>p[0]===autoId)[3],...(autoDark?{eng:0}:{})}:(PRESETS.find(p=>p[0]===id)?.[3]||mine.find(m=>m.id===id)?.s);
let choice=null; // finish chosen by the person; without a choice the style's one applies
function withKept(st){
  const out=S(st);out.algo=settings.algo;out.dcolor=settings.dcolor;
  if(choice&&!(out.dith&&!ARTIST[out.pattern]))Object.assign(out,choice);
  return out;
}
function pickFinish(){choice={dith:settings.dith,pattern:settings.pattern,dstr:settings.dstr};}
function useStyle(id){styleId=id;settings=withKept(styleOf(id));syncTune();markStyle();schedule();}
function markStyle(){all(".card").forEach(c=>c.classList.toggle("on",c.dataset.id===styleId));}
function cards(){
  const card=(id,name,ic,del)=>`<div class="card" data-id="${id}"><canvas width="150" height="100"></canvas><span>${icon(ic)}<em></em></span>${del?`<button class="del" title="Delete">${icon("trash")}</button>`:""}</div>`;
  $("presets").innerHTML=PRESETS.map(p=>card(p[0],p[1],p[2])).join("");
  $("mine").innerHTML=mine.map(m=>card(m.id,m.name,"star",1)).join("");
  all("#presets .card").forEach((c,i)=>c.querySelector("em").textContent=PRESETS[i][1]);
  all("#mine .card").forEach((c,i)=>c.querySelector("em").textContent=mine[i].name); // text, never HTML
  markStyle();
}
$("presets").onclick=$("mine").onclick=e=>{
  const c=e.target.closest(".card");if(!c)return;
  if(e.target.closest(".del")){mine=mine.filter(m=>m.id!==c.dataset.id);store.set("styles",mine);cards();thumbs();return;}
  useStyle(c.dataset.id);
};
const addStyles=list=>{
  for(const m of list)if(m&&typeof m.name==="string"&&m.s){
    const s={...DEF};for(const k in DEF)if(typeof m.s[k]===typeof DEF[k])s[k]=m.s[k];
    mine.push({id:"m"+Date.now()+Math.random().toString(36).slice(2,6),name:m.name.slice(0,30),s});
  }
  store.set("styles",mine);cards();thumbs();
};
$("saveStyle").onclick=()=>{const name=prompt("Style name:","My style "+(mine.length+1));if(name)addStyles([{name,s:settings}]);};
$("expStyle").onclick=()=>saveBlob(new Blob([JSON.stringify(mine,null,1)],{type:"application/json"}),"pixelstudio-styles.json");
$("impStyle").onclick=()=>$("sfile").click();
$("sfile").onchange=async e=>{try{addStyles(JSON.parse(await e.target.files[0].text()));}catch{alert("Invalid styles file.");}e.target.value="";};
