/* SMACZKI24h — maksymalne utrudnienia kopiowania obrazów po stronie przeglądarki.
   To nie jest DRM: publiczne pliki i zrzuty ekranu nadal można przechwycić. */
(()=> {
 "use strict";
 if(window.__smaczkiProtectionInstalled)return;
 window.__smaczkiProtectionInstalled=true;
 const mediaSelector=".smaczki-protected-media,.public-art-image,.public-art-photo,#archive-grid img,#archive-grid iframe,.gallery img,.item img";
 const style=document.createElement("style");
 style.textContent=`
  .smaczki-protected-media{position:relative!important;display:block!important;overflow:hidden!important;isolation:isolate!important;-webkit-user-select:none!important;user-select:none!important}
  .smaczki-protected-media:after{content:"";position:absolute;inset:0;z-index:5;background:transparent;pointer-events:auto}
  .smaczki-protected-media img,.public-art-image img,.public-art-photo img,#archive-grid img,.gallery img,.item img{
   -webkit-user-drag:none!important;user-drag:none!important;-webkit-user-select:none!important;user-select:none!important;
   -webkit-touch-callout:none!important;pointer-events:none!important
  }
  .smaczki-three-finger-active .smaczki-protected-media img,
  .smaczki-three-finger-active .public-art-image img,
  .smaczki-three-finger-active .public-art-photo img,
  .smaczki-three-finger-active #archive-grid img,
  .smaczki-three-finger-active .gallery img,
  .smaczki-three-finger-active .item img{visibility:hidden!important;opacity:0!important}
  .smaczki-protected-media iframe,#archive-grid iframe{max-width:100%}
  @media print{body *{visibility:hidden!important}.smaczki-protected-media,.smaczki-protected-media *{visibility:hidden!important}}
 `;
 document.head.appendChild(style);
 const protect=root=>{
  const scope=root&&root.querySelectorAll?root:document;
  scope.querySelectorAll?.(".public-art-image img,.public-art-photo img,#archive-grid img,.gallery img,.item img").forEach(img=>{
   const host=img.parentElement;
   if(host&&!host.classList.contains("smaczki-protected-media"))host.classList.add("smaczki-protected-media");
   img.setAttribute("draggable","false");
   img.setAttribute("decoding","async");
  });
  scope.querySelectorAll?.("#archive-grid a:has(img),.gallery a:has(img),.public-art-image a:has(img),.public-art-photo a:has(img)").forEach(a=>{
   a.removeAttribute("download");
   a.dataset.smaczkiImageLink="1";
  });
 };
 protect();
 new MutationObserver(records=>records.forEach(record=>record.addedNodes.forEach(node=>{
  if(node.nodeType===1){protect(node);if(node.matches?.("img"))protect(node.parentElement);}
 }))).observe(document.documentElement,{childList:true,subtree:true});
 const inMedia=target=>!!target?.closest?.(mediaSelector);
 ["contextmenu","dragstart","selectstart"].forEach(type=>document.addEventListener(type,event=>{
  if(inMedia(event.target)){event.preventDefault();event.stopImmediatePropagation();}
 },true));
 document.addEventListener("click",event=>{
  const image=event.target.closest?.(".smaczki-protected-media,#archive-grid a:has(img),.gallery a:has(img),.public-art-image a:has(img),.public-art-photo a:has(img)");
  if(image){event.preventDefault();event.stopImmediatePropagation();}
 },true);
 document.addEventListener("keydown",event=>{
  const key=String(event.key||"").toLowerCase(),mod=event.ctrlKey||event.metaKey;
  if((mod&&["s","u","p","c","x","a"].includes(key))||key==="printscreen"||
     (event.ctrlKey&&event.shiftKey&&["i","j","c"].includes(key))||key==="f12"){
   event.preventDefault();event.stopImmediatePropagation();
  }
 },true);
 document.addEventListener("copy",event=>{if(inMedia(event.target)){event.preventDefault();event.stopImmediatePropagation();}},true);
 document.addEventListener("cut",event=>{if(inMedia(event.target)){event.preventDefault();event.stopImmediatePropagation();}},true);
 // Trzy palce: awaryjnie ukryj fotografie, gdy gest rozpoczyna się nad chronioną galerią.
 let threeFingerHide=false;
 const hideForThreeFinger=event=>{
  if(inMedia(event.target)&&event.touches&&event.touches.length>=3){
   threeFingerHide=true;
   document.documentElement.classList.add("smaczki-three-finger-active");
  }
 };
 const restoreAfterGesture=event=>{
  if(threeFingerHide&&(!event.touches||event.touches.length===0)){
   threeFingerHide=false;
   document.documentElement.classList.remove("smaczki-three-finger-active");
  }
 };
 document.addEventListener("touchstart",hideForThreeFinger,{capture:true,passive:true});
 document.addEventListener("touchend",restoreAfterGesture,{capture:true,passive:true});
 document.addEventListener("touchcancel",restoreAfterGesture,{capture:true,passive:true});
 document.addEventListener("touchstart",event=>{if(inMedia(event.target)&&event.touches.length>1)event.preventDefault();},{capture:true,passive:false});
 document.addEventListener("touchend",event=>{if(inMedia(event.target))event.preventDefault();},{capture:true,passive:false});
 document.addEventListener("gesturestart",event=>{if(inMedia(event.target))event.preventDefault();},true);
 window.addEventListener("beforeprint",()=>{document.documentElement.classList.add("smaczki-print-blocked");});
 window.addEventListener("afterprint",()=>{document.documentElement.classList.remove("smaczki-print-blocked");});
})();