const cfg=window.SMACZEK_CONFIG||{};
const sb=window.supabase.createClient(cfg.SUPABASE_URL,cfg.SUPABASE_KEY);
const $=id=>document.getElementById(id);
const gate=$("access-gate"),site=$("site-content"),message=$("access-message"),form=$("login-form");
function showGate(text,showLogout=false){gate.hidden=false;site.hidden=true;message.textContent=text;$("logout-access").hidden=!showLogout;form.hidden=showLogout;}
async function checkAccess(){
 const {data:{session}}=await sb.auth.getSession();
 if(!session){showGate("Wpisz zatwierdzony adres e-mail. Wyślemy Ci bezpieczny link logowania.");return;}
 const {data:approved,error}=await sb.rpc("is_guest_approved");
 if(error||!approved){showGate("To konto nie ma aktywnego zaproszenia. Poproś administratora o dostęp.",true);return;}
 gate.hidden=true;site.hidden=false;initSite();
}
form.addEventListener("submit",async e=>{e.preventDefault();const email=$("login-email").value.trim();message.textContent="Wysyłamy link…";const {error}=await sb.auth.signInWithOtp({email,options:{emailRedirectTo:"https://smaczki24h.github.io/SMACZKI-/"}});message.textContent=error?("Nie udało się wysłać linku: "+error.message):"Jeśli adres jest zatwierdzony, otrzymasz e-mail z linkiem logowania.";});
async function logout(){await sb.auth.signOut();showGate("Wylogowano. Zaloguj się ponownie, aby otworzyć galerię.");}
$("logout-access").onclick=logout;$("site-logout").onclick=logout;
sb.auth.onAuthStateChange(()=>setTimeout(checkAccess,0));
function warsawDateKey(){const parts=new Intl.DateTimeFormat("en-CA",{timeZone:"Europe/Warsaw",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(new Date());const p=Object.fromEntries(parts.map(x=>[x.type,x.value]));return p.year+"-"+p.month+"-"+p.day;}
function dailyLuckyNumber(key){let h=2166136261;for(let i=0;i<key.length;i++){h^=key.charCodeAt(i);h=Math.imul(h,16777619);}h^=h>>>16;h=Math.imul(h,2246822507);h^=h>>>13;return ((h>>>0)%49)+1;}
function updateLuckyNumber(){const el=$("lucky-number-value");if(el)el.textContent=String(dailyLuckyNumber(warsawDateKey()));}
function esc(s=""){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function dateText(s){return new Date(s).toLocaleString("pl-PL",{day:"2-digit",month:"2-digit",year:"numeric",hour:"2-digit",minute:"2-digit"});}
function countdownText(ms){const t=Math.max(0,Math.floor(ms/1000)),d=Math.floor(t/86400),h=Math.floor(t%86400/3600),m=Math.floor(t%3600/60),s=t%60,p=n=>String(n).padStart(2,"0");return "DO PUBLIKACJI: "+d+" dni · "+p(h)+":"+p(m)+":"+p(s);}
let countdownTimer=null,currentUpcoming=null,refreshTimer=null;
async function signedImage(path){const {data,error}=await sb.functions.invoke("smaczki-image",{body:{path}});if(error||!data?.url)throw error||new Error("Nie można pobrać obrazu");return data.url;}
async function loadGallery(){const {data,error}=await sb.from("artworks").select("*").order("publish_at",{ascending:false});if(error){$("gallery").innerHTML='<div class="empty-state">Nie udało się wczytać galerii.</div>';return;}render(data||[]);}
async function render(artworks){
 const now=Date.now(),upcoming=artworks.filter(a=>new Date(a.publish_at).getTime()>now).sort((a,b)=>new Date(a.publish_at)-new Date(b.publish_at))[0]||null,live=artworks.filter(a=>new Date(a.publish_at).getTime()<=now).sort((a,b)=>new Date(b.publish_at)-new Date(a.publish_at));
 currentUpcoming=upcoming;if(countdownTimer)clearInterval(countdownTimer);
 $("next-title").innerHTML='<span class="headline-line">Następny SMACZEK</span><span class="headline-line">wkrótce</span>';
 $("next-detail").textContent=upcoming?dateText(upcoming.publish_at):(live.length?"Kolejna publikacja zostanie ogłoszona wkrótce.":"Pierwsze Smaczki pojawią się tutaj już wkrótce.");
 $("next-date").hidden=!upcoming;
 if(upcoming){const tick=()=>{const left=new Date(upcoming.publish_at)-Date.now();$("next-date").textContent=left<=0?"Publikacja właśnie trwa…":countdownText(left);};tick();countdownTimer=setInterval(tick,1000);}
 const cards=await Promise.all(live.map(async a=>{let src="";try{src=await signedImage(a.image_path);}catch(e){console.error(e);}return '<article class="art-card">'+(src?'<img loading="lazy" src="'+esc(src)+'" alt="'+esc(a.title)+'">':'<div class="empty-state">Obraz chwilowo niedostępny</div>')+'<div class="art-info"><h3>'+esc(a.title)+'</h3>'+(a.description?'<p>'+esc(a.description)+'</p>':'')+'<div class="art-meta"><span>'+dateText(a.publish_at)+'</span></div></div></article>';}));
 $("gallery").innerHTML=cards.join("")||'<div class="empty-state">Pierwsze Smaczki pojawią się tutaj już wkrótce.</div>';
}
let initialized=false;function initSite(){if(initialized)return;initialized=true;updateLuckyNumber();setInterval(updateLuckyNumber,30000);loadGallery();refreshTimer=setInterval(loadGallery,60000);}
checkAccess();
