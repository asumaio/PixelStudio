// ---------- on-screen drawing ----------
const at=i=>edits.has(i)?edits.get(i):base[i];
const current=()=>{const a=base.slice();for(const[i,v]of edits)a[i]=v;return a;};
let preview=null,statTimer;
function paint(){
  autosave();
  art.getContext("2d").putImageData(toImage(current(),W,H,highlight),0,0);
  clearTimeout(statTimer);statTimer=setTimeout(stats,stroke?250:0);
  draw();
}
function counts(){
  const used=new Int32Array(HEX.length);
  for(let i=0;i<W*H;i++){const k=at(i);if(k>=0)used[k]++;}
  return[...used.entries()].filter(e=>e[1]).sort((a,b)=>b[1]-a[1]);
}
const fmtTime=s=>s<3600?Math.ceil(s/60)+" min":s<172800?(s/3600).toFixed(1)+" h":(s/86400).toFixed(1)+" days";
function stats(){
  if(!base)return;
  const list=counts(),total=list.reduce((a,e)=>a+e[1],0);
  $("used").innerHTML=list.map(([k,n])=>`<div class="used${k===highlight?" on":""}" data-k="${k}"><i style="background:#${HEX[k]}"></i>#${HEX[k]}${GAMES[game].free&&k>=GAMES[game].free?" •":""}<span>${n.toLocaleString("en")}</span></div>`).join("")||"–";
  $("sPx").textContent=total.toLocaleString("en");
  $("sTime").textContent=fmtTime(total*$("cool").value/$("team").value);
  $("info").textContent=`${W}×${H} · ${total.toLocaleString("en")} pixels · ${list.length} colours`;
}
function draw(){
  const d=devicePixelRatio||1,r=view.getBoundingClientRect();
  if(view.width!==Math.round(r.width*d)||view.height!==Math.round(r.height*d)){view.width=Math.round(r.width*d);view.height=Math.round(r.height*d);}
  vx.setTransform(d,0,0,d,0,0);vx.clearRect(0,0,r.width,r.height);
  if(!base)return;
  $("zl").textContent=Math.round(zoom*100)+"%";
  vx.imageSmoothingEnabled=false;
  vx.drawImage(art,ox,oy,W*zoom,H*zoom);
  if(showOrig||showSplit){
    const cut=showOrig?r.width:r.width*splitAt;
    vx.save();vx.beginPath();vx.rect(0,0,cut,r.height);vx.clip();
    vx.clearRect(ox,oy,W*zoom,H*zoom);vx.imageSmoothingEnabled=true;vx.drawImage(img,ox,oy,W*zoom,H*zoom);vx.restore();
    if(!showOrig){vx.fillStyle="#fff";vx.fillRect(cut-1,0,2,r.height);vx.beginPath();vx.arc(cut,r.height/2,9,0,7);vx.fill();}
  }
  const cellRect=i=>vx.fillRect(ox+(i%W)*zoom,oy+(i/W|0)*zoom,Math.ceil(zoom),Math.ceil(zoom));
  const ghost=tool==="text"?textPixels():preview;
  if(ghost){vx.fillStyle="#"+HEX[color];for(const i of ghost)cellRect(i);}
  if(grid&&zoom>=8){
    for(const[step,style]of[[1,"#0003"],[10,"#ff3df580"]]){
      vx.strokeStyle=style;vx.beginPath();
      const x0=Math.max(0,Math.floor(-ox/zoom/step)*step),y0=Math.max(0,Math.floor(-oy/zoom/step)*step);
      for(let x=x0;x<=Math.min(W,(r.width-ox)/zoom);x+=step){vx.moveTo(ox+x*zoom,Math.max(0,oy));vx.lineTo(ox+x*zoom,Math.min(r.height,oy+H*zoom));}
      for(let y=y0;y<=Math.min(H,(r.height-oy)/zoom);y+=step){vx.moveTo(Math.max(0,ox),oy+y*zoom);vx.lineTo(Math.min(r.width,ox+W*zoom),oy+y*zoom);}
      vx.stroke();
    }
  }
  if(tool==="dither"&&mask){
    for(let i=0;i<mask.length;i++)if(mask[i]){vx.fillStyle=mask[i]===1?"#ff5d8f38":"#4c9bf038";cellRect(i);}
  }
  if(sel&&selCanvas.width===W){vx.imageSmoothingEnabled=false;vx.drawImage(selCanvas,ox,oy,W*zoom,H*zoom);}
  if(selDrag){const[a,b]=selDrag;vx.strokeStyle="#4cf0b0";vx.strokeRect(ox+Math.min(a[0],b[0])*zoom,oy+Math.min(a[1],b[1])*zoom,(Math.abs(a[0]-b[0])+1)*zoom,(Math.abs(a[1]-b[1])+1)*zoom);}
  if(lasso){vx.strokeStyle="#4cf0b0";vx.beginPath();lasso.forEach(([x,y],i)=>vx[i?"lineTo":"moveTo"](ox+(x+.5)*zoom,oy+(y+.5)*zoom));vx.stroke();}
  if(cropBox){const[a,b]=cropBox;vx.strokeStyle="#21d4a8";vx.lineWidth=2;vx.setLineDash([6,4]);vx.strokeRect(ox+a[0]*zoom,oy+a[1]*zoom,(b[0]-a[0])*zoom,(b[1]-a[1])*zoom);vx.setLineDash([]);vx.lineWidth=1;}
}
function fit(){
  if(!base)return draw();
  const r=view.getBoundingClientRect();
  zoom=Math.max(.02,Math.min((r.width-40)/W,(r.height-120)/H));
  ox=(r.width-W*zoom)/2;oy=(r.height-H*zoom)/2;draw();
}
function zoomAt(f,x,y){
  const r=view.getBoundingClientRect();x??=r.width/2;y??=r.height/2;
  const z=Math.max(.02,Math.min(80,zoom*f));
  ox=x-(x-ox)*z/zoom;oy=y-(y-oy)*z/zoom;zoom=z;draw();
}
