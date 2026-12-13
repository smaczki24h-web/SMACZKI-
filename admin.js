(()=> {
const OWNER="smaczki24h-web",REPO="SMACZKI-",BRANCH="main",API="https://api.github.com";
const $=id=>document.getElementById(id);let token="",artworks=[],gallerySha="";const sb=window.supabase?.createClient("https://ocmgnflwxkykqsaoexrw.supabase.co","sb_publishable_lMhqr6aGQSElQ2VYABkX5A_mXTi1Zkf");
const status=t=>{$("admin-status").textContent=t;};
const headers=()=>({Accept:"application/vnd.github+json",Authorization:"Bearer "+token,"X-GitHub-Api-Version":"2022-11-28"});
async function api(path,options={}){const r=await fetch(API+path,{...options,headers:{...headers(),...(options.headers||{})}});const d=r.status===204?null:await r.json().catch(()=>({}));if(!r.ok)throw Error(d.message||("GitHub API: "+r.status));return d;}
async function getGallery(){const d=await api("/repos/"+OWNER+"/"+REPO+"/contents/gallery.json?ref="+BRANCH);gallerySha=d.sha;const bytes=Uint8Array.from(atob(d.content.replace(/\n/g,"")),c=>c.charCodeAt(0));const text=new TextDecoder().decode(bytes);const data=JSON.parse(text);artworks=Array.isArray(data.artworks)?data.artworks:[];render();$("editor").hidden=false;status("Połączono. Wczytano "+artworks.length+" publikacji.");}
async function putFile(path,content,message,sha){const body={message,content,branch:BRANCH};if(sha)body.sha=sha;return api("/repos/"+OWNER+"/"+REPO+"/contents/"+path,{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});}
async function saveGallery(message){const data=btoa(unescape(encodeURIComponent(JSON.stringify({artworks},null,2)+"\n")));const result=await putFile("gallery.json",data,message,gallerySha);gallerySha=result.content.sha;}
function esc(s){return String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
async function loadViewStats(){
 const status=$("view-stats-status"),summary=$("view-stats-summary");
 if(!status||!summary)return;
 const code=$("view-owner-code")?.value.trim()||localStorage.getItem("smaczki24h-counter-owner-code")||"";
 if(!code){status.textContent="Wpisz prywatny kod administratora licznika.";return;}
 const now=Date.now();
 const current=artworks.filter(a=>new Date(a.publish_at).getTime()<=now).sort((a,b)=>new Date(b.publish_at)-new Date(a.publish_at))[0]||null;
 status.textContent="Pobieram aktualne statystyki z serwera…";
 try{
  const response=await fetch("https://ocmgnflwxkykqsaoexrw.supabase.co/functions/v1/smaczki-ip-view",{
   method:"POST",headers:{"Content-Type":"application/json","apikey":"sb_publishable_lMhqr6aGQSElQ2VYABkX5A_mXTi1Zkf"},
   body:JSON.stringify({artworkId:current?.id||"__site_total__",artworkTitle:current?.title||"",ownerCode:code})
  });
  const result=await response.json().catch(()=>({}));
  if(!response.ok||result.isOwner!==true||!Number.isInteger(Number(result.totalViews))||!Number.isInteger(Number(result.artworkViews)))throw new Error(result.error||"Brak dostępu. Sprawdź kod administratora.");
  localStorage.setItem("smaczki24h-counter-owner-code",code);
  summary.innerHTML='<div class="admin-item"><div><b>Odsłony strony — TOTAL</b><div class="view-stat-number">'+Number(result.totalViews).toLocaleString("pl-PL")+'</div><div class="art-meta">Suma odsłon wszystkich obrazków zapisanych w liczniku</div></div></div>'+
   '<div class="admin-item">'+(current?'<img src="'+esc(current.image_url)+'" alt="" loading="lazy">':'')+'<div><b>Aktualny obrazek</b><div class="view-stat-number">'+Number(result.artworkViews).toLocaleString("pl-PL")+'</div><div class="art-meta">'+(current?esc(current.title):"Brak aktualnie opublikowanego obrazka")+'</div></div></div>';
  status.textContent="Statystyki pobrane. Ostatnia aktualizacja: "+new Date().toLocaleTimeString("pl-PL");
 }catch(e){status.textContent="Nie udało się pobrać statystyk: "+e.message;}
}
function render(){
 const root=$("art-list");
 const now=Date.now();
 const live=artworks.filter(a=>new Date(a.publish_at).getTime()<=now).sort((a,b)=>new Date(b.publish_at)-new Date(a.publish_at));
 const future=artworks.filter(a=>new Date(a.publish_at).getTime()>now).sort((a,b)=>new Date(a.publish_at)-new Date(b.publish_at));
 const visible=[...live.slice(0,1),...future];
 if(!visible.length){root.innerHTML="<p>Brak publikacji.</p>";return;}
 root.innerHTML=visible.map(a=>'<div class="admin-item"><img src="'+esc(a.image_url)+'" alt="" loading="lazy"><div><b>'+esc(a.title)+'</b><div class="art-meta">'+new Date(a.publish_at).toLocaleString("pl-PL")+' · '+(new Date(a.publish_at)>new Date()?"ZAPLANOWANA":"AKTUALNA — zastąpi ją kolejna publikacja")+'</div></div><button type="button" data-id="'+esc(a.id)+'">Usuń</button></div>').join("");
 root.querySelectorAll("button[data-id]").forEach(b=>b.addEventListener("click",()=>removeArtwork(b.dataset.id)));
 
}
$("refresh-view-stats")?.addEventListener("click",()=>loadViewStats());
$("sync-mega-btn")?.addEventListener("click",async()=>{
 const out=$("mega-sync-status"),button=$("sync-mega-btn");
 if(!token){out.textContent="Najpierw połącz panel z GitHub.";return;}
 if(!confirm("Uruchomić teraz synchronizację folderu MEGA z archiwum?"))return;
 button.disabled=true;out.textContent="Wysyłam żądanie uruchomienia synchronizacji…";
 try{
  await api("/repos/"+OWNER+"/"+REPO+"/actions/workflows/mega-archive-sync.yml/dispatches",{
   method:"POST",headers:{"Content-Type":"application/json"},
   body:JSON.stringify({ref:BRANCH})
  });
  out.textContent="Synchronizacja została uruchomiona w GitHub Actions. Wynik pojawi się po zakończeniu zadania; archiwum opublikuje się automatycznie.";
 }catch(e){
  out.textContent="Nie udało się wysłać żądania synchronizacji: "+e.message+". Sprawdź, czy token ma uprawnienie Contents: Read and write oraz czy repozytorium przyjmuje zapisy z tokenu."
 }finally{button.disabled=false;}
});
$("connect-btn").addEventListener("click",async()=>{token=$("gh-token").value.trim();if(!token){status("Wklej token GitHub.");return;}try{status("Sprawdzam uprawnienia i pobieram galerię…");await api("/repos/"+OWNER+"/"+REPO);await getGallery();const savedCode=localStorage.getItem("smaczki24h-counter-owner-code")||"";if(savedCode&&$("view-owner-code"))$("view-owner-code").value=savedCode;await loadViewStats();}catch(e){token="";status("Nie udało się połączyć: "+e.message+". Sprawdź token i uprawnienie Contents: Read and write.");}});
$("save-art-btn").addEventListener("click",async()=>{try{if(!token)throw Error("Najpierw połącz się z GitHub.");const title=$("art-title").value.trim(),file=$("art-file").files[0],date=$("art-date").value;if(!title||!file||!date)throw Error("Uzupełnij tytuł, wybierz obraz i ustaw datę publikacji.");if(!/^image\/(jpeg|png|webp|gif)$/.test(file.type))throw Error("Nieobsługiwany format obrazu.");if(file.size>8*1024*1024)throw Error("Obraz jest większy niż 8 MB. Zmniejsz plik przed dodaniem.");status("Wysyłam obraz do repozytorium…");const id=crypto.randomUUID(),ext=({ "image/jpeg":"jpg","image/png":"png","image/webp":"webp","image/gif":"gif"})[file.type],path="gallery/"+id+"."+ext;const b64=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result).split(",")[1]);reader.onerror=reject;reader.readAsDataURL(file);});await putFile(path,b64,"Add scheduled image: "+title);const publishAt=new Date(date);if(Number.isNaN(publishAt.getTime()))throw Error("Nieprawidłowa data publikacji.");artworks.push({id,title,description:$("art-description").value.trim(),image_url:"https://raw.githubusercontent.com/"+OWNER+"/"+REPO+"/"+BRANCH+"/"+path,image_path:path,publish_at:publishAt.toISOString(),views:0});try{await saveGallery("Schedule gallery image: "+title);}catch(e){try{const f=await api("/repos/"+OWNER+"/"+REPO+"/contents/"+path+"?ref="+BRANCH);await api("/repos/"+OWNER+"/"+REPO+"/contents/"+path,{method:"DELETE",headers:{"Content-Type":"application/json"},body:JSON.stringify({message:"Rollback failed gallery update",sha:f.sha,branch:BRANCH})});}catch(_){}throw e;}$("art-title").value="";$("art-description").value="";$("art-file").value="";$("art-date").value="";render();status("Zapisano publikację. Obraz pojawi się na stronie o wybranej godzinie.");}catch(e){status("Błąd: "+e.message);}});
async function removeArtwork(id){const item=artworks.find(x=>x.id===id);if(!item||!confirm('Usunąć "'+item.title+'" wraz z plikiem obrazu?'))return;try{status("Usuwam publikację…");artworks=artworks.filter(x=>x.id!==id);await saveGallery("Remove gallery image: "+item.title);if(item.image_path){try{const f=await api("/repos/"+OWNER+"/"+REPO+"/contents/"+item.image_path+"?ref="+BRANCH);await api("/repos/"+OWNER+"/"+REPO+"/contents/"+item.image_path,{method:"DELETE",headers:{"Content-Type":"application/json"},body:JSON.stringify({message:"Delete gallery image: "+item.title,sha:f.sha,branch:BRANCH})});}catch(e){status("Publikacja usunięta z galerii, ale nie udało się usunąć pliku: "+e.message);render();return;}}render();status("Usunięto publikację i plik obrazu.");}catch(e){status("Nie udało się usunąć: "+e.message);try{await getGallery();}catch(_){}}}
})();
