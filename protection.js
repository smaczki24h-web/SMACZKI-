/* SMACZKI24h — warstwa odstraszająca kopiowanie obrazów.
   Uwaga: przeglądarka nie pozwala stronie wiarygodnie zablokować zrzutów ekranu. */
(()=>{
 "use strict";
 const style=document.createElement("style");
 style.textContent=`
 .smaczki-protected-media{position:relative!important;display:block!important;overflow:hidden!important;isolation:isolate}
 .smaczki-protected-media>img{ -webkit-user-drag:none;user-select:none;-webkit-user-select:none}
 @media print{.smaczki-protected-media img{visibility:hidden!important}}
 `;
 document.head.appendChild(style);
 const protect=root=>{
  (root||document).querySelectorAll?.(".public-art-image img,.public-art-photo,#archive-grid img,.item img").forEach(img=>{
   const host=img.parentElement;
   if(host&&!host.classList.contains("smaczki-protected-media"))host.classList.add("smaczki-protected-media");
   img.setAttribute("draggable","false");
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
