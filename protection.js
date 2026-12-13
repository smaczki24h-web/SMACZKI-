/* SMACZKI24h — warstwa odstraszająca kopiowanie obrazów.
   Uwaga: przeglądarka nie pozwala stronie wiarygodnie zablokować zrzutów ekranu. */
(()=>{
 "use strict";
 const style=document.createElement("style");
 style.textContent=`
 .smaczki-protected-media{position:relative!important;display:block!important;overflow:hidden!important;isolation:isolate}
 .smaczki-protected-media>img{ -webkit-user-drag:none;user-select:none;-webkit-user-select:none}
 .smaczki-watermark{
  content:"SMACZKI24h  •  SMACZKI24h  •  SMACZKI24h";
  position:absolute;inset:0;z-index:5;display:flex;align-items:center;justify-content:center;
  padding:12px;overflow:hidden;pointer-events:none;white-space:normal;text-align:center;
  overflow-wrap:anywhere;font:700 clamp(16px,3vw,34px)/2.8 Arial,sans-serif;
  letter-spacing:.16em;color:rgba(255,255,255,.19);
  text-shadow:0 1px 3px rgba(0,0,0,.8);
  transform:rotate(-27deg) scale(1.35);
  background:repeating-linear-gradient(27deg,transparent 0 115px,rgba(0,0,0,.025) 116px 117px);
 }
 @media print{.smaczki-protected-media img{visibility:hidden!important}.smaczki-protected-media:after{content:"SMACZKI24h — MATERIAŁ CHRONIONY";color:#111!important}}
 `;
 document.head.appendChild(style);
 const protect=root=>{
  (root||document).querySelectorAll?.(".public-art-image img,.public-art-photo,#archive-grid img,.item img").forEach(img=>{
   const host=img.parentElement;
   if(host&&!host.classList.contains("smaczki-protected-media"))host.classList.add("smaczki-protected-media");
   img.setAttribute("draggable","false");
   if(host&&!host.querySelector(":scope > .smaczki-watermark")){const mark=document.createElement("span");mark.className="smaczki-watermark";mark.setAttribute("aria-hidden","true");host.appendChild(mark);}
  });
 };
 protect();
 new MutationObserver(records=>records.forEach(record=>record.addedNodes.forEach(node=>{
  if(node.nodeType===1){protect(node);if(node.matches?.("img"))protect(node.parentElement);}
 }))).observe(document.documentElement,{childList:true,subtree:true});
 document.addEventListener("contextmenu",event=>{
  if(event.target.closest(".smaczki-protected-media,.public-art-image,.public-art-photo,#archive-grid iframe"))event.preventDefault();
 },true);
 document.addEventListener("dragstart",event=>{
  if(event.target.closest(".smaczki-protected-media,.public-art-image,.public-art-photo"))event.preventDefault();
 },true);
 document.addEventListener("keydown",event=>{
  const key=String(event.key||"").toLowerCase(),mod=event.ctrlKey||event.metaKey;
  if(mod&&["s","u","p"].includes(key)){event.preventDefault();event.stopPropagation();}
  if(key==="printscreen"){event.preventDefault();event.stopPropagation();}
 },true);
 document.addEventListener("selectstart",event=>{
  if(event.target.closest(".smaczki-protected-media"))event.preventDefault();
 },true);
 document.addEventListener("copy",event=>{
  if(event.target.closest?.(".smaczki-protected-media"))event.preventDefault();
 },true);
 window.addEventListener("beforeprint",()=>document.querySelectorAll(".smaczki-protected-media img").forEach(img=>img.dataset.printHidden="1"));
 window.addEventListener("afterprint",()=>document.querySelectorAll('.smaczki-protected-media img[data-print-hidden="1"]').forEach(img=>delete img.dataset.printHidden));
})();
