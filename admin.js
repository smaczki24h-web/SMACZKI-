(()=> {
const OWNER="smaczki24h-web",REPO="SMACZKI-",BRANCH="main",API="https://api.github.com";
const $=id=>document.getElementById(id);let token="",artworks=[],gallerySha="";const sb=window.supabase?.createClient("https://ocmgnflwxkykqsaoexrw.supabase.co","sb_publishable_lMhqr6aGQSElQ2VYABk");let viewEvents=[];
const status=t=>{$("admin-status").textContent=t;};
const headers=()=>({Accept:"application/vnd.github+json",Authorization:"Bearer "+token,"X-GitHub-Api-Version":"2022-11-28"});
async function api(path,options={}){const r=await fetch(API+path,{...options,headers:{...headers(),...(options.headers||{})}});const d=r.status===204?null:await r.json().catch(()=>({}));if(!r.ok)throw Error(d.message||("GitHub API: "+r.status));return d;}
async function getGallery(){const d=await api("/repos/"+OWNER+"/"+REPO+"/contents/gallery.json?ref="+BRANCH);gallerySha=d.sha;const bytes=Uint8Array.from(atob(d.content.replace(/\n/g,"")),c=>c.charCodeAt(0));const text=new TextDecoder().decode(bytes);const data=JSON.parse(text);artworks=Array.isArray(data.artworks)?data.artworks:[];render();$("editor").hidden=false;status("Połączono. Wczytano "+artworks.length+" publikacji.");}
async function putFile(path,content,message,sha){const body={message,content,branch:BRANCH};if(sha)body.sha=sha;return api("/repos/"+OWNER+"/"+REPO+"/contents/"+path,{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});}
async function saveGallery(message){const data=btoa(unescape(encodeURIComponent(JSON.stringify({artworks},null,2)+"\n")));const result=await putFile("gallery.json",data,message,gallerySha);gallerySha=result.content.sha;}
function esc(s){return String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function renderViewStats(){
 const summary=$("view-stats-summary"),root=$("view-stats-list");if(!summary||!root)return;
 const counts=new Map();for(const e of viewEvents)counts.set(e.artwork_id,(counts.get(e.artwork_id)||0)+1);
 summary.innerHTML='<div class="admin-item"><div><b>Zarejestrowane odsłony</b><div class="art-meta">Łącznie: '+viewEvents.length+' · Ostatnie 300 zdarzeń</div></div></div>';
 const now=Date.now(),live=artworks.filter(a=>new Date(a.publish_at).getTime()<=now).sort((a,b)=>new Date(b.publish_at)-new Date(a.publish_at)),future=artworks.filter(a=>new Date(a.publish_at).getTime()>now).sort((a,b)=>new Date(a.publish_at)-new Date(b.publish_at));const visible=[...live.slice(0,1),...future];root.innerHTML=visible.map(a=>'<div class="admin-item"><img src="'+esc(a.image_url)+'" alt="" loading="lazy"><div><b>'+esc(a.title)+'</b><div class="art-meta">Licznik na karcie: '+(Number(a.views)||0)+' · Zdarzenia w historii: '+(counts.get(a.id)||0)+'</div></div></div>').join("")+'<h3>Ostatni odwiedzający</h3>'+(viewEvents.length?'<div style="overflow-x:auto"><table class="view-events-table"><thead><tr><th>Obrazek</th><th>Data i godzina</th><th>Kto oglądał</th><th>Urządzenie / przeglądarka</th></tr></thead><tbody>'+viewEvents.map(e=>'<tr><td>'+esc(e.artwork_title||"—")+'</td><td>'+new Date(e.viewed_at).toLocaleString("pl-PL")+'</td><td>'+esc(e.viewer_email||e.viewer_type||"Anonimowy odwiedzający")+'</td><td>'+esc(e.user_agent||"Nieznane")+'</td></tr>').join("")+'</tbody></table></div>':'<p>Brak zarejestrowanych odsłon.</p>');
}
async function loadViewStats(){
 const status=$("view-stats-status");if(!sb||!status)return;
 status.textContent="Sprawdzam sesję administratora Supabase…";
 const {data:{session}}=await sb.auth.getSession();
 if(!session){status.textContent="Historia odsłon jest zapisywana, ale logowanie do prywatnego panelu zostało wyłączone w trybie publicznym.";return;}
 const {data:isAdmin,error:roleError}=await sb.rpc("is_site_admin");
 if(roleError||!isAdmin){status.textContent="Brak potwierdzonych uprawnień administratora Supabase. Zaloguj się właściwym kontem.";return;}
 const {data,error}=await sb.rpc("admin_list_artwork_view_events",{p_limit:300});
 if(error){status.textContent="Historia nie jest jeszcze skonfigurowana. Uruchom migrację SQL w Supabase. "+error.message;return;}
 viewEvents=data||[];status.textContent="Historia odsłon załadowana. Odśwież stronę, aby pobrać nowsze zdarzenia.";renderViewStats();
}
function render(){
 const root=$("art-list");
 const now=Date.now();
 const live=artworks.filter(a=>new Date(a.publish_at).getTime()<=now).sort((a,b)=>new Date(b.publish_at)-new Date(a.publish_at));
 const future=artworks.filter(a=>new Date(a.publish_at).getTime()>now).sort((a,b)=>new Date(a.publish_at)-new Date(b.publish_at));
 const visible=[...live.slice(0,1),...future];
 if(!visible.length){root.innerHTML="<p>Brak publikacji.</p>";renderViewStats();return;}
 root.innerHTML=visible.map(a=>'<div class="admin-item"><img src="'+esc(a.image_url)+'" alt="" loading="lazy"><div><b>'+esc(a.title)+'</b><div class="art-meta">'+new Date(a.publish_at).toLocaleString("pl-PL")+' · '+(new Date(a.publish_at)>new Date()?"ZAPLANOWANA":"AKTUALNA — zastąpi ją kolejna publikacja")+'</div></div><button type="button" data-id="'+esc(a.id)+'">Usuń</button></div>').join("");
 root.querySelectorAll("button[data-id]").forEach(b=>b.addEventListener("click",()=>removeArtwork(b.dataset.id)));
 renderViewStats();
}
$("refresh-view-stats")?.addEventListener("click",()=>loadViewStats().catch(e=>{$("view-stats-status").textContent="Błąd odświeżania: "+e.message;}));
$("connect-btn").addEventListener("click",async()=>{token=$("gh-token").value.trim();if(!token){status("Wklej token GitHub.");return;}try{status("Sprawdzam uprawnienia i pobieram galerię…");await api("/repos/"+OWNER+"/"+REPO);await getGallery();await loadViewStats();}catch(e){token="";status("Nie udało się połączyć: "+e.message+". Sprawdź token i uprawnienie Contents: Read and write.");}});
$("save-art-btn").addEventListener("click",async()=>{try{if(!token)throw Error("Najpierw połącz się z GitHub.");const title=$("art-title").value.trim(),file=$("art-file").files[0],date=$("art-date").value;if(!title||!file||!date)throw Error("Uzupełnij tytuł, wybierz obraz i ustaw datę publikacji.");if(!/^image\/(jpeg|png|webp|gif)$/.test(file.type))throw Error("Nieobsługiwany format obrazu.");if(file.size>8*1024*1024)throw Error("Obraz jest większy niż 8 MB. Zmniejsz plik przed dodaniem.");status("Wysyłam obraz do repozytorium…");const id=crypto.randomUUID(),ext=({ "image/jpeg":"jpg","image/png":"png","image/webp":"webp","image/gif":"gif"})[file.type],path="gallery/"+id+"."+ext;const b64=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result).split(",")[1]);reader.onerror=reject;reader.readAsDataURL(file);});await putFile(path,b64,"Add scheduled image: "+title);const publishAt=new Date(date);if(Number.isNaN(publishAt.getTime()))throw Error("Nieprawidłowa data publikacji.");artworks.push({id,title,description:$("art-description").value.trim(),image_url:"https://raw.githubusercontent.com/"+OWNER+"/"+REPO+"/"+BRANCH+"/"+path,image_path:path,publish_at:publishAt.toISOString(),views:0});try{await saveGallery("Schedule gallery image: "+title);}catch(e){try{const f=await api("/repos/"+OWNER+"/"+REPO+"/contents/"+path+"?ref="+BRANCH);await api("/repos/"+OWNER+"/"+REPO+"/contents/"+path,{method:"DELETE",headers:{"Content-Type":"application/json"},body:JSON.stringify({message:"Rollback failed gallery update",sha:f.sha,branch:BRANCH})});}catch(_){}throw e;}$("art-title").value="";$("art-description").value="";$("art-file").value="";$("art-date").value="";render();status("Zapisano publikację. Obraz pojawi się na stronie o wybranej godzinie.");}catch(e){status("Błąd: "+e.message);}});
async function removeArtwork(id){const item=artworks.find(x=>x.id===id);if(!item||!confirm('Usunąć "'+item.title+'" wraz z plikiem obrazu?'))return;try{status("Usuwam publikację…");artworks=artworks.filter(x=>x.id!==id);await saveGallery("Remove gallery image: "+item.title);if(item.image_path){try{const f=await api("/repos/"+OWNER+"/"+REPO+"/contents/"+item.image_path+"?ref="+BRANCH);await api("/repos/"+OWNER+"/"+REPO+"/contents/"+item.image_path,{method:"DELETE",headers:{"Content-Type":"application/json"},body:JSON.stringify({message:"Delete gallery image: "+item.title,sha:f.sha,branch:BRANCH})});}catch(e){status("Publikacja usunięta z galerii, ale nie udało się usunąć pliku: "+e.message);render();return;}}render();status("Usunięto publikację i plik obrazu.");}catch(e){status("Nie udało się usunąć: "+e.message);try{await getGallery();}catch(_){}}}
})();
