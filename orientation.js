// Use the layout viewport: rotating the device is not necessarily the same
// as the enclosing browser allowing the game window to rotate.
export function installOrientation(win,doc,message){
 const box=doc.getElementById("rotate-hint"),note=doc.getElementById("rotate-hint-text");
 const enter=doc.getElementById("btn-landscape"),exit=doc.getElementById("btn-exit-landscape");
 const dismiss=doc.getElementById("btn-rotate-dismiss");
 const media=win.matchMedia?.("(orientation: landscape)");
 let last="",ownFullscreen=false,busy=false,dismissed=false;
 try{dismissed=win.sessionStorage?.getItem("lanternfall-rotate-dismissed")==="1";}catch{}
 const update=()=>{
  const wide=media?.matches??win.innerWidth>win.innerHeight;
  doc.documentElement.dataset.gameOrientation=wide?"landscape":"portrait";
  const phone=Math.min(win.innerWidth,win.innerHeight)<560;
  const active=ownFullscreen&&!!doc.fullscreenElement;
  box.classList.toggle("hidden",!phone||wide||dismissed);
  exit.hidden=!active;
  enter.disabled=busy;
  enter.textContent=message("button");
  exit.textContent=message("exit");
  note.textContent=message(last||"hint");
 };
 const activate=async()=>{
  if(busy)return;
  busy=true;last="";
  try{
   if(typeof win.screen?.orientation?.lock!=="function"||(!doc.fullscreenElement&&
      (typeof doc.documentElement.requestFullscreen!=="function"||doc.fullscreenEnabled===false))){
    last="fallback";return;
   }
   if(!doc.fullscreenElement){await doc.documentElement.requestFullscreen();ownFullscreen=true;}
   await win.screen.orientation.lock("landscape");
  }catch{
   last="fallback";
   if(ownFullscreen&&doc.fullscreenElement){
    try{await doc.exitFullscreen();}catch{}
   }
  }finally{busy=false;update();}
 };
 enter.addEventListener("click",activate);
 exit.addEventListener("click",async()=>{
  if(!ownFullscreen)return;
  try{win.screen?.orientation?.unlock?.();await doc.exitFullscreen?.();}catch{}
  ownFullscreen=false;update();
 });
 dismiss.addEventListener("click",()=>{
  dismissed=true;try{win.sessionStorage?.setItem("lanternfall-rotate-dismissed","1");}catch{}
  update();
 });
 win.addEventListener("resize",update);
 win.addEventListener("orientationchange",update);
 if(media?.addEventListener)media.addEventListener("change",update);
 else media?.addListener?.(update);
 win.screen?.orientation?.addEventListener?.("change",update);
 doc.addEventListener("fullscreenchange",()=>{if(!doc.fullscreenElement)ownFullscreen=false;update();});
 update();return update;
}
