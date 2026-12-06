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
 const now=Date.now(),upcoming=artworks.filter(a=>new Date(a.publish_at).getTime()>now).sort((a,b)=>new Date(a.publish_at)-new Date(b.publish_at))[0]||null,live=artworks.filter(a=>new Date(a.publish_at).getTime()<=now).sort((a,b)=>new Date(b.publish_at)-new Date(a.publish_at));
 if(countdownTimer)clearInterval(countdownTimer);
 document.getElementById("next-title").innerHTML='<span class="headline-line">Następny SMACZEK</span><span class="headline-line">wkrótce</span>';
 document.getElementById("next-detail").textContent=upcoming?dateText(upcoming.publish_at):(live.length?"Kolejna publikacja zostanie ogłoszona wkrótce.":"Pierwsze Smaczki pojawią się tutaj już wkrótce.");
 document.getElementById("next-date").hidden=!upcoming;
 if(upcoming){const tick=()=>{const left=new Date(upcoming.publish_at)-Date.now();document.getElementById("next-date").innerHTML=left<=0?"Publikacja właśnie trwa…":countdownMarkup(left);};tick();countdownTimer=setInterval(tick,1000);}
 const cards=live.map(a=>'<article class="art-card">'+(a.image_url?'<img loading="lazy" src="'+esc(a.image_url)+'" alt="'+esc(a.title)+'">':'<div class="empty-state">Obraz chwilowo niedostępny</div>')+'<div class="art-info"><h3>'+esc(a.title)+'</h3>'+(a.description?'<p>'+esc(a.description)+'</p>':'')+'<div class="art-meta"><span>'+dateText(a.publish_at)+'</span></div></div></article>');
 document.getElementById("gallery").innerHTML=cards.join("")||'<div class="empty-state">Pierwsze Smaczki pojawią się tutaj już wkrótce.</div>';
}
updateLuckyNumber();setInterval(updateLuckyNumber,30000);loadGallery();refreshTimer=setInterval(loadGallery,60000);
