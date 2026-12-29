const $=id=>document.getElementById(id),all=q=>[...document.querySelectorAll(q)];
const store={get(k){try{return JSON.parse(localStorage["ps_"+k])}catch{return null}},set(k,v){try{localStorage["ps_"+k]=JSON.stringify(v)}catch{}}};

// ---------- icons ----------
const I={
image:"M4 5h16v14H4z M4 16l5-5 4 4 3-3 4 4 M15 9h.01",folder:"M3 7h6l2 2h10v10H3z",disk:"M5 4h12l2 2v14H5z M8 4v5h7V4 M8 20v-6h8v6",
download:"M12 4v11 M7 11l5 5 5-5 M5 20h14",upload:"M12 16V5 M7 9l5-5 5 5 M5 20h14",hand:"M8 13V6a1.5 1.5 0 013 0v5V4.5a1.5 1.5 0 013 0V11V6a1.5 1.5 0 013 0v8c0 4-2.5 7-6 7s-4.5-2-7-7c-1-2 1.5-3 2.500-1z",
pencil:"M4 20l1-5L16 4l4 4L9 19z M14 6l4 4",eraser:"M8 19l-5-5L13 4l7 7-8 8z M8 9l7 7 M8 20h12",bucket:"M5 11l7-7 8 8-7 7a2 2 0 01-3 0l-5-5a2 2 0 010-3z M5 12h15 M21 16c2 3 1 4 0 4s-2-1 0-4",
wand:"M4 20L15 9 M14 4v3 M19 9h-3 M18 4l-2 2 M8 4v2 M7 5h2 M20 14v2 M19 15h2",line:"M5 19L19 5",rect:"M4 6h16v12H4z",circle:"M12 4a8 8 0 100 16 8 8 0 000-16z",
text:"M5 7V5h14v2 M12 5v14 M9 19h6",drop:"M14 4l6 6 M16 8L7 17l-3 3 1-4 9-9 M13 5l6 6",crop:"M7 2v15h15 M2 7h15v15",undo:"M9 7L4 12l5 5 M4 12h10a6 6 0 016 6",redo:"M15 7l5 5-5 5 M20 12H10a6 6 0 00-6 6",
split:"M12 3v18 M4 6h5v12H4z M15 6h5v12h-5z",grid:"M4 4h16v16H4z M4 9.300h16 M4 14.700h16 M9.300 4v16 M14.700 4v16",minus:"M6 12h12",plus:"M12 6v12 M6 12h12",fit:"M4 9V4h5 M20 9V4h-5 M4 15v5h5 M20 15v5h-5",
check:"M5 13l4 4L19 7",sparkle:"M12 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2z",sliders:"M5 4v16 M12 4v16 M19 4v16 M3 9h4 M10 15h4 M17 8h4",palette:"M12 3a9 9 0 100 18c2 0 1-2 2-3s7 1 7-4c0-6-4-11-9-11z M7.500 11h.01 M10 7.500h.01 M15 7.500h.01",
clock:"M12 4a8 8 0 100 16 8 8 0 000-16z M12 8v4l3 2",flag:"M5 21V4 M5 4h13l-3 4 3 4H5",star:"M12 4l2.500 5 5.500 1-4 4 1 6-5-3-5 3 1-6-4-4 5.500-1z",face:"M12 3a9 9 0 100 18 9 9 0 000-18z M9 10h.01 M15 10h.01 M8 15c2 2 6 2 8 0",
mountain:"M3 19l6-11 4 7 2-3 6 7z",moon:"M20 14A8 8 0 1110 4a7 7 0 0010 10z",sticker:"M4 4h16v10l-6 6H4z M14 20v-6h6",ghost:"M5 21V11a7 7 0 0114 0v10l-3-2-2 2-2-2-2 2-2-2z M9 11h.01 M15 11h.01",
poster:"M6 3h12v18H6z M9 8h6 M9 12h6",trash:"M5 7h14 M9 7V4h6v3 M7 7l1 13h8l1-13",mirror:"M12 3v18 M8 7l-5 5 5 5z M16 7l5 5-5 5z"};
const iconCache={};
function icon(n){
  if(iconCache[n])return iconCache[n];
  const c=document.createElement("canvas");c.width=c.height=16;
  const x=c.getContext("2d",{willReadFrequently:true});x.scale(16/24,16/24);x.lineWidth=2.1;x.lineCap="square";x.stroke(new Path2D(I[n]));
  const d=x.getImageData(0,0,16,16).data;let r="";
  for(let i=0;i<256;i++)if(d[i*4+3]>105)r+=`M${i%16} ${i>>4}h1v1h-1z`;
  return iconCache[n]=`<svg viewBox="0 0 16 16"><path d="${r}" style="fill:currentColor;stroke:none"/></svg>`;
}
all("[data-i]").forEach(e=>e.insertAdjacentHTML("afterbegin",icon(e.dataset.i)));

// 12x12 icons drawn pixel by pixel
const PIX={
pan:["....##......","..##ww##....","..#w##w###..","..#w##w#w#..","..#w##w#w#..","###wwwwwww#.","#ww#wwwwww#.","#wwwwwwwww#.",".#wwwwwwww#.","..#wwwwww#..","...#wwwww#..","...#######.."],
pen:["........##..",".......#pp#.","......#yppp#",".....#yyyp#.","....#yyyy#..","...#yyyy#...","..#yyyy#....",".#wyyy#.....",".#wwy#......",".#kww#......",".#kk#.......",".###........"],
erase:["............","......###...",".....#ppp#..","....#ppppp#.","...#ppppppp#","..#wpppppp#.",".#wwwpppp#..","#wwwwwpp#...",".#wwwww#....","..#www#.....","...###......",".##########."],
fill:["....##......","...#..#.....","...#.##.....","..##ww##....",".#wwwwww##..","#wwwwwwwwb#.","#bbbbbbbbbbb",".#bbbbbb#.bb","..#bbbb#..bb","...#bb#...bb","....##......","............"],
wand:["...y....y...","....y..y....",".y....y..y..","..y..##.....",".....#ww#...","......#w#...",".....#pp#...","....#pp#....","...#pp#.....","..#pp#......",".#pp#.......",".##........."],
pick:[".........##.","........#kk#",".......#kkk#","....#.#kkk#.",".....#kkk#..","......##k#..",".....#ww##..","....#ww#....","...#ww#.....","..#bb#......",".#bb#.......",".##........."],
select:["##.##.##.##.","#..........#","............","#..........#","#..........#","............","#..........#","#..........#","............","#..........#","##.##.##.##.","............"],
lasso:["....##.##...","..##.....##.",".#.........#","#..........#","#..........#",".#........#.","..##...##...","...#.##.....","...##.......","....#.......","...#........","...#........"],
line:["..........##","..........##",".........#..","........#...",".......#....","......#.....",".....#......","....#.......","...#........","..#.........","##..........","##.........."],
rect:["............","############","#bbbbbbbbbb#","#bbbbbbbbbb#","#bbbbbbbbbb#","#bbbbbbbbbb#","#bbbbbbbbbb#","#bbbbbbbbbb#","#bbbbbbbbbb#","############","............","............"],
oval:["....####....","..##bbbb##..",".#bbbbbbbb#.",".#bbbbbbbb#.","#bbbbbbbbbb#","#bbbbbbbbbb#","#bbbbbbbbbb#","#bbbbbbbbbb#",".#bbbbbbbb#.",".#bbbbbbbb#.","..##bbbb##..","....####...."],
text:["############","#wwwwwwwwww#","#ww##ww##ww#","###.#ww#.###","....#ww#....","....#ww#....","....#ww#....","....#ww#....","....#ww#....","...##ww##...","...#wwww#...","...######..."],
dither:["b.b.b.b.b.b.",".b.b.b.b.b.b","b.b.b.b.b.b.",".b.b.b.b.b.b","b.b.b.p.p.p.",".b.b.p.p.p.p","b.b.p.p.p.p.",".b.p.p.p.p.p","b.p.p.p.pppp",".p.p.p.ppppp","p.p.p.pppppp",".p.p.ppppppp"],
crop:["..##........","..##........","###########.","###########.","..##.....##.","..##.....##.","..##.....##.","..##.....##.","..##########","..##########",".........##.",".........##."],
undo:["............","....#.......","...##.......","..########..",".#########..","..########w.","...##....##.","....#.....##","..........##",".........##.","....######..","............"],
redo:["............",".......#....",".......##...","..########..","..#########.",".w########..",".##....##...","##.....#....","##..........",".##.........","..######....","............"],
help:["...######...","..#yyyyyy#..",".#yy####yy#.",".###....#yy#","........#yy#",".......#yy#.","......#yy#..",".....#yy#...",".....###....","............",".....#yy#...",".....####..."]};
const INK={"#":"currentColor",w:"#fff",y:"#ffd23f",p:"#ff8fb3",b:"#5cb8ff",k:"#8a5a3b"};
const pix=n=>`<svg viewBox="0 0 12 12">${Object.keys(INK).map(c=>{let d="";PIX[n].forEach((row,y)=>{for(let x=0;x<12;x++)if(row[x]===c)d+=`M${x} ${y}h1v1h-1z`;});return d&&`<path d="${d}" style="fill:${INK[c]};stroke:none"/>`;}).join("")}</svg>`;
const TOOLS={pan:["Move","H"],pen:["Pencil","B"],erase:["Eraser","E"],fill:["Fill","G"],wand:["Wand","W"],pick:["Picker","I"],select:["Select","V"],lasso:["Lasso","Q"],line:["Line","L"],rect:["Rect","R"],oval:["Ellipse","C"],text:["Text","T"],dither:["Dots","D"],crop:["Crop","K"]};
for(const b of all("#rail [data-t]")){const[n,k]=TOOLS[b.dataset.t];b.innerHTML=pix(b.dataset.t)+`<span>${n}</span><kbd>${k}</kbd>`;b.title+=` (${k})`;}
for(const[id,n]of[["undo","Undo"],["redo","Redo"],["help","Keys"]])$(id).innerHTML=pix(id)+`<span>${n}</span>`;
$("keyTable").innerHTML=Object.values(TOOLS).map(([n,k])=>`<tr><td><kbd>${k}</kbd></td><td>${n}</td></tr>`).join("")+
 [["Space","Move (hold)"],["[ ]","Smaller / larger brush"],["O","Show original (hold)"],["0","Fit to screen"],["Ctrl+Z / Ctrl+Y","Undo / redo (crops too)"],["Ctrl+A / Ctrl+D","Select all / deselect"],["Esc","Deselect, back to moving"]].map(([k,n])=>`<tr><td><kbd>${k}</kbd></td><td>${n}</td></tr>`).join("");
