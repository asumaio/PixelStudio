// ---------- palettes ----------
const split=s=>s.split(" ");
const WFREE=split("000000 3c3c3c 787878 d2d2d2 ffffff 600018 ed1c24 ff7f27 f6aa09 f9dd3b fffabc 0eb968 13e67b 87ff5e 0c816e 10aea6 13e1be 60f7f2 28509e 4093e4 6b50f6 99b1fb 780c99 aa38b9 e09ff9 cb007a ec1f80 f38da9 684634 95682a f8b277");
const WPAID=split("aaaaaa a50e1e fa8072 e45c1a 9c8431 c5ad31 e8d45f 4a6b3a 5a944a 84c573 0f799f bbfaf2 7dc7ff 4d31b8 4a4284 7a71c4 b5aef1 9b5249 d18078 fab6a4 dba463 7b6352 9c846b d6b594 d18051 ffc5a5 6d643f 948c6b cdc59e 333941 6d758d b3b9d1");
const GAMES={
 wplace:{name:"wplace",hex:WFREE.concat(WPAID),free:WFREE.length,cool:30},
 ppEarth:{name:"PixelPlanet · Earth",hex:split("ffffff e4e4e4 c4c4c4 888888 4e4e4e 000000 f4b3ae ffa7d1 ff54b2 ff6565 e50000 9a0000 fea460 e59500 a06a42 604028 f5dfb0 fff889 e5d900 94e044 02be01 688338 006513 cae3ff 00d3dd 0083c7 0000ea 191973 cf6ee4 820080"),cool:4},
 ppMoon:{name:"PixelPlanet · Moon",hex:split("312e2f 635c5a 81776b c6b5a5 ffedd4 96567a ca7091 60434f 884f5e af6567 c37c6b dd997e e9b58c c68b5b 8c594a 5e443f e1ad56 f8cf8e efdc76 cebe55 9d9f37 72792b 515e2e 45644f 508657 bbd18a 5b546c 6a7189 7a949c aed7b9"),cool:15},
 pixelcanvas:{name:"PixelCanvas.io",hex:split("ffffff e4e4e4 888888 222222 ffa7d1 e50000 e59500 a06a42 e5d900 94e044 02be01 00d3dd 0083c7 0000ea cf6ee4 820080"),cool:30},
 custom:{name:"Custom (bplace and others)",hex:store.get("custom")||WFREE,cool:30}};
let game=GAMES[store.get("game")]?store.get("game"):"wplace",HEX,RGB,owned;
const rgbOf=h=>[0,2,4].map(i=>parseInt(h.substr(i,2),16));
function setGame(g){
  game=g;store.set("game",g);$("game").value=g;
  HEX=GAMES[g].hex;RGB=HEX.map(rgbOf);
  const saved=store.get("own_"+g);
  owned=new Set(saved||HEX.map((_,i)=>i));
  $("free").hidden=!GAMES[g].free;$("customBox").hidden=g!=="custom";
  $("cool").value=GAMES[g].cool;label("cool");
  color=darkest();edits.clear();undo=[];redo=[];base=null;highlight=-1;
  palette();setColor(color);refresh();
}
const darkest=()=>RGB.reduce((b,c,i)=>c[0]+c[1]+c[2]<RGB[b][0]+RGB[b][1]+RGB[b][2]?i:b,0);
const nearest=(rgb,list)=>list.reduce((b,i)=>{const d=k=>RGB[k].reduce((s,v,c)=>s+(v-rgb[c])**2,0);return d(i)<d(b)?i:b;},list[0]);
