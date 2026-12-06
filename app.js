const cfg=window.SMACZEK_CONFIG||{};
// Ten sam szczęśliwy numer dla wszystkich: zmienia się o północy w strefie Europe/Warsaw.
function warsawDateKey(){const parts=new Intl.DateTimeFormat("en-CA",{timeZone:"Europe/Warsaw",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(new Date());const p=Object.fromEntries(parts.map(x=>[x.type,x.value]));return p.year+"-"+p.month+"-"+p.day;}
function dailyLuckyNumber(key){let h=2166136261;for(let i=0;i<key.length;i++){h^=key.charCodeAt(i);h=Math.imul(h,16777619);}h^=h>>>16;h=Math.imul(h,2246822507);h^=h>>>13;return ((h>>>0)%49)+1;}
function updateLuckyNumber(){const el=document.getElementById("lucky-number-value");if(el)el.textContent=String(dailyLuckyNumber(warsawDateKey()));}
updateLuckyNumber();setInterval(updateLuckyNumber,30000);

const gallery=document.getElementById("gallery");
const nextTitle=document.getElementById("next-title");
const nextDetail=document.getElementById("next-detail");
const nextDate=document.getElementById("next-date");
const year=document.getElementById("year");
if(year) year.textContent=new Date().getFullYear();
function esc(s=""){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function dateText(s){return new Date(s).toLocaleString("pl-PL",{day:"2-digit",month:"2-digit",year:"numeric",hour:"2-digit",minute:"2-digit"});}
function countdownText(ms){const total=Math.max(0,Math.floor(ms/1000));const days=Math.floor(total/86400);const hours=Math.floor((total%86400)/3600);const minutes=Math.floor((total%3600)/60);const seconds=total%60;const pad=n=>String(n).padStart(2,"0");return "DO PUBLIKACJI: "+days+" dni · "+pad(hours)+":"+pad(minutes)+":"+pad(seconds);}
let countdownTimer=null;let currentUpcoming=null;
function updateCountdown(){if(!currentUpcoming)return;const remaining=new Date(currentUpcoming.publish_at).getTime()-Date.now();if(remaining<=0){nextDate.textContent="Publikacja właśnie trwa…";if(countdownTimer){clearInterval(countdownTimer);countdownTimer=null;}load();return;}nextDate.textContent=countdownText(remaining);}
function render(artworks){
 const now=Date.now();
 const upcoming=artworks.filter(a=>Number.isFinite(new Date(a.publish_at).getTime())&&new Date(a.publish_at).getTime()>now).sort((a,b)=>new Date(a.publish_at)-new Date(b.publish_at))[0]||null;
 currentUpcoming=upcoming;if(countdownTimer){clearInterval(countdownTimer);countdownTimer=null;}
 const live=artworks.filter(a=>Number.isFinite(new Date(a.publish_at).getTime())&&new Date(a.publish_at).getTime()<=now).sort((a,b)=>new Date(b.publish_at)-new Date(a.publish_at));
 if(upcoming){nextTitle.innerHTML='<span class="headline-line">Następny SMACZEK</span><span class="headline-line">wkrótce</span>';nextDetail.textContent=dateText(upcoming.publish_at);nextDate.hidden=false;updateCountdown();countdownTimer=setInterval(updateCountdown,1000);}
 else if(live.length){nextTitle.innerHTML='<span class="headline-line">Następny SMACZEK</span><span class="headline-line">wkrótce</span>';nextDetail.textContent="Kolejna publikacja zostanie ogłoszona wkrótce.";nextDate.hidden=true;nextDate.textContent="";}
 else{nextTitle.innerHTML='<span class="headline-line">Następny SMACZEK</span><span class="headline-line">wkrótce</span>';nextDetail.textContent="Pierwsze Smaczki pojawią się tutaj już wkrótce.";nextDate.hidden=true;nextDate.textContent="";}
 gallery.innerHTML=live.length?live.map(a=>{const k="smaczek-view-"+a.id;let localViews=0;try{if(sessionStorage.getItem(k)!=="1"){localViews=Number(localStorage.getItem(k)||0)+1;localStorage.setItem(k,String(localViews));sessionStorage.setItem(k,"1");}else localViews=Number(localStorage.getItem(k)||0);}catch(e){}const views=Number(a.views||0)+localViews;return '<article class="art-card"><img loading="lazy" src="'+esc(a.image_url)+'" alt="'+esc(a.title)+'"><div class="art-info"><h3>'+esc(a.title)+'</h3>'+(a.description?'<p>'+esc(a.description)+'</p>':'')+'<div class="art-meta"><span>'+dateText(a.publish_at)+'</span><span class="views" title="Licznik lokalny na tym urządzeniu">◉ '+views+'</span></div></div></article>';}).join(""):'<div class="empty-state">Pierwsze Smaczki pojawią się tutaj już wkrótce.</div>';
}
async function load(){try{const r=await fetch("gallery.json?v="+Date.now(),{cache:"no-store"});if(!r.ok)throw Error("Nie można pobrać galerii ("+r.status+")");const data=await r.json();render(Array.isArray(data.artworks)?data.artworks:[]);}catch(e){gallery.innerHTML='<div class="empty-state">Nie udało się wczytać galerii. Odśwież stronę za chwilę.</div>';console.error("SMACZKI gallery:",e);}}
load();setInterval(load,60000);
