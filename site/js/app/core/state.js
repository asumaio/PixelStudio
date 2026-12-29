// ---------- conversion state ----------
let original=null,img=null,base=null,edits=new Map(),undo=[],redo=[],W=0,H=0;
let tool="pan",color=0,zoom=1,ox=0,oy=0,highlight=-1,showSplit=false,splitAt=.5,showOrig=false,grid=true;
let raw=null,alt=null,amt=null,mask=null,dmode=1;
