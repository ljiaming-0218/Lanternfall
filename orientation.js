// Viewport coordinates -> sideways layout coordinates (CSS rotate(90deg)).
export function gamePoint(doc,x,y){
 return doc.documentElement.dataset.sideways==="1"
  ?{x:y,y:doc.body.clientHeight-x}:{x,y};
}

export function installOrientation(win,doc,message){
 const root=doc.documentElement;
 const box=doc.getElementById("rotate-hint"),note=doc.getElementById("rotate-hint-text");
 const enter=doc.getElementById("btn-landscape"),exit=doc.getElementById("btn-exit-landscape");
 const dismiss=doc.getElementById("btn-rotate-dismiss");
 const media=win.matchMedia?.("(orientation: landscape)");
 let sideways=false,wanted=false,ownFullscreen=false,busy=false,dismissed=false;
 const isWide=()=>media?.matches??win.innerWidth>win.innerHeight;
 const lightMode=/MicroMessenger/i.test(win.navigator?.userAgent||"")||/(?:^|[?&])lite=1(?:&|$)/.test(win.location?.search||"");
 if(lightMode)root.dataset.lightMode="1";
 try{dismissed=win.sessionStorage?.getItem("lanternfall-rotate-dismissed")==="1";}catch{}
 const update=()=>{
  const wide=isWide(),phone=Math.min(win.innerWidth,win.innerHeight)<560;
  sideways=wanted&&phone&&!wide&&!busy;
  if(wanted&&!busy&&ownFullscreen&&!doc.fullscreenElement){ownFullscreen=false;sideways=phone&&!wide;}
  root.dataset.sideways=sideways?"1":"0";
  root.dataset.gameOrientation=wide||sideways?"landscape":"portrait";
  box.classList.toggle("hidden",!phone||wide||dismissed||sideways);
  enter.disabled=busy;
  enter.textContent=message("button");
  exit.hidden=!wanted && (!phone || wide || !dismissed);
  exit.textContent=message(!wanted?"button":ownFullscreen&&doc.fullscreenElement?"exit":"restore");
  note.textContent=message("hint");
 };
 const activate=async()=>{
  if(busy)return;
  busy=true;wanted=true;update();
  try{
   if(lightMode||typeof win.screen?.orientation?.lock!=="function"||
      typeof root.requestFullscreen!=="function"||doc.fullscreenEnabled===false||
      doc.fullscreenElement){return;}
   await root.requestFullscreen();
   ownFullscreen=!!doc.fullscreenElement;
   if(!ownFullscreen)return;
   await win.screen.orientation.lock("landscape");
   // Some embedded browsers resolve lock() without rotating the viewport.
   if(!isWide()){
    await new Promise(resolve=>(win.setTimeout||setTimeout)(resolve,300));
    if(!isWide()&&ownFullscreen)await doc.exitFullscreen?.();
   }
  }catch{
   if(ownFullscreen&&doc.fullscreenElement){
    try{await doc.exitFullscreen?.();}catch{}
   }
  }finally{
   ownFullscreen=ownFullscreen&&!!doc.fullscreenElement&&isWide();
   busy=false;update();
  }
 };
 enter.addEventListener("click",activate);
 exit.addEventListener("click",async()=>{
  if(!wanted)return activate();
  if(busy)return;
  wanted=false;
  if(ownFullscreen){
   try{win.screen?.orientation?.unlock?.();await doc.exitFullscreen?.();}catch{}
  }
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
 doc.addEventListener("fullscreenchange",update);
 update();return update;
}
