const publicCounterClient=window.supabase?.createClient("https://ocmgnflwxkykqsaoexrw.supabase.co","sb_publishable_lMhqr6aGQSElQ2VYABkX5A_mXTi1Zkf");
const countedThisSession=new Set();
async function updatePublicViewCounter(img){
 const id=img.dataset.artworkId;
 const count=img.closest(".public-art-image")?.querySelector(".public-view-count");
 if(!id||!count||!publicCounterClient)return;
 try{
  let result;
  if(!countedThisSession.has(id)){
   result=await publicCounterClient.rpc("record_public_artwork_view",{p_artwork_id:id});
   if(!result.error){countedThisSession.add(id);publicCounterClient.rpc("record_artwork_view_event",{p_artwork_id:id}).then(({error})=>{if(error)console.warn("Nie udało się zapisać historii odsłony:",error);});}
  }else{
   result=await publicCounterClient.rpc("get_public_artwork_views",{p_artwork_id:id});
  }
  if(!result.error&&result.data!==null)count.textContent=String(result.data);
 }catch(error){console.warn("Nie udało się pobrać licznika wyświetleń:",error);}
}
function warsawDateKey(){const parts=new Intl.DateTimeFormat("en-CA",{timeZone:"Europe/Warsaw",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(new Date());const p=Object.fromEntries(parts.map(x=>[x.type,x.value]));return p.year+"-"+p.month+"-"+p.day;}
function dailyLuckyNumber(key){let h=2166136261;for(let i=0;i<key.length;i++){h^=key.charCodeAt(i);h=Math.imul(h,16777619);}h^=h>>>16;h=Math.imul(h,2246822507);h^=h>>>13;return ((h>>>0)%49)+1;}
function updateLuckyNumber(){const el=document.getElementById("lucky-number-value");if(el)el.textContent=String(dailyLuckyNumber(warsawDateKey()));}
function esc(s=""){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function dateText(s){return new Date(s).toLocaleString("pl-PL",{day:"2-digit",month:"2-digit",year:"numeric",hour:"2-digit",minute:"2-digit"});}
function countdownMarkup(ms){const t=Math.max(0,Math.floor(ms/1000)),d=Math.floor(t/86400),h=Math.floor(t%86400/3600),m=Math.floor(t%3600/60),s=t%60,p=n=>String(n).padStart(2,"0"),unit=(value,label)=>`<span class="flip-unit"><span class="flip-digits">${String(value).split("").map(digit=>`<span class="flip-digit"><span>${digit}</span></span>`).join("")}</span><span class="flip-label">${label}</span></span>`;return `<span class="flip-prefix">DO PUBLIKACJI</span><span class="flip-clock">${unit(d,"DNI")}<span class="flip-separator" aria-hidden="true">:</span>${unit(p(h),"GODZ.")}<span class="flip-separator" aria-hidden="true">:</span>${unit(p(m),"MIN.")}<span class="flip-separator" aria-hidden="true">:</span>${unit(p(s),"SEK.")}</span>`;}
let countdownTimer=null,refreshTimer=null;
async function loadGallery(){
 const gallery=document.getElementById("gallery");
 try{
  const response=await fetch("gallery.json?v="+Date.now(),{cache:"no-store"});
  if(!response.ok)throw new Error("Nie udało się pobrać galerii");
  const payload=await response.json();render(payload.artworks||[]);
 }catch(error){console.error(error);gallery.innerHTML='<div class="empty-state">Nie udało się wczytać galerii. Spróbuj ponownie później.</div>';}
}
function render(artworks){
 const now=Date.now(),upcoming=artworks.filter(a=>new Date(a.publish_at).getTime()>now).sort((a,b)=>new Date(a.publish_at)-new Date(b.publish_at))[0]||null;
 const live=artworks.filter(a=>new Date(a.publish_at).getTime()<=now).sort((a,b)=>new Date(b.publish_at)-new Date(a.publish_at));
 const current=live[0]||null;
 if(countdownTimer)clearInterval(countdownTimer);
 document.getElementById("next-title").innerHTML='<span class="headline-line">Następny SMACZEK</span><span class="headline-line">wkrótce</span>';
 document.getElementById("next-detail").textContent=upcoming?dateText(upcoming.publish_at):(current?"Kolejna publikacja zostanie ogłoszona wkrótce.":"Pierwsze Smaczki pojawią się tutaj już wkrótce.");
 document.getElementById("next-date").hidden=!upcoming;
 if(upcoming){const tick=()=>{const left=new Date(upcoming.publish_at)-Date.now();if(left<=0){clearInterval(countdownTimer);document.getElementById("next-date").innerHTML="Publikacja właśnie trwa…";loadGallery();return;}document.getElementById("next-date").innerHTML=countdownMarkup(left);};tick();countdownTimer=setInterval(tick,1000);}
 const a=current;
 const card=a?'<article class="art-card">'+(a.image_url?'<div class="public-art-image"><img class="public-art-photo" data-artwork-id="'+esc(a.id)+'" loading="lazy" src="'+esc(a.image_url)+'" alt="'+esc(a.title)+'"><div class="public-view-badge" aria-label="Liczba wyświetleń"><svg class="public-view-eye" viewBox="0 0 24 24" aria-hidden="true"><path d="M2.2 12s3.5-6.2 9.8-6.2 9.8 6.2 9.8 6.2-3.5 6.2-9.8 6.2S2.2 12 2.2 12Z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/><circle cx="12" cy="12" r="3.1" fill="none" stroke="currentColor" stroke-width="1.7"/></svg><span class="public-view-count">'+(Number(a.views)||0)+'</span></div></div>':'<div class="empty-state">Obraz chwilowo niedostępny</div>')+'<div class="art-info"><h3>'+esc(a.title)+'</h3>'+(a.description?'<p>'+esc(a.description)+'</p>':'')+'<div class="art-meta"><span>'+dateText(a.publish_at)+'</span></div></div></article>':'<div class="empty-state">Pierwsze Smaczki pojawią się tutaj już wkrótce.</div>';
 document.getElementById("gallery").innerHTML=card;
 document.querySelectorAll(".public-art-photo").forEach(img=>{const run=()=>updatePublicViewCounter(img);if(img.complete&&img.naturalWidth)run();else img.addEventListener("load",run,{once:true});});
}
updateLuckyNumber();setInterval(updateLuckyNumber,30000);loadGallery();refreshTimer=setInterval(loadGallery,1000);


// Przewrócenie strony po kliknięciu KLIK i odsłonięcie galerii.
document.addEventListener("DOMContentLoaded",()=>{
 const entry=document.getElementById("age-entry");
 const gallery=document.getElementById("galeria");
 if(!entry||!gallery)return;
 entry.addEventListener("click",()=>{
  if(document.body.classList.contains("age-turning")||document.body.classList.contains("age-confirmed"))return;
  const sheet=document.createElement("div");
  sheet.className="page-turn-sheet";
  sheet.setAttribute("aria-hidden","true");
  document.body.appendChild(sheet);
  document.body.classList.add("age-turning");
  entry.setAttribute("aria-pressed","true");
  window.setTimeout(()=>{
   document.body.classList.remove("age-turning");
   document.body.classList.add("age-confirmed");
   sheet.remove();
   gallery.scrollIntoView({behavior:"smooth",block:"start"});
   // Po 12 sekundach w galerii odśwież stronę i wróć do ekranu startowego.
   window.setTimeout(()=>window.location.reload(),12000);
  },900);
 });
});
