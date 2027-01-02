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

const UPDATE_NOTICE_PATH="app-control.json";
async function loadUpdateNotice(){
 const toggle=$("app-update-notice"),label=$("app-update-notice-label"),out=$("app-update-notice-status");
 if(!toggle||!label||!out)return;
 try{
  const data=await api("/repos/"+OWNER+"/"+REPO+"/contents/"+UPDATE_NOTICE_PATH+"?ref="+BRANCH);
  const bytes=Uint8Array.from(atob(data.content.replace(/\n/g,"")),c=>c.charCodeAt(0));
  const config=JSON.parse(new TextDecoder().decode(bytes));
  toggle.checked=config.showUpdateNotice===true;
  label.textContent=toggle.checked?"Włączone":"Wyłączone";
  out.textContent="Ustawienie wczytane z repozytorium.";
 }catch(e){out.textContent="Nie udało się odczytać ustawienia: "+e.message;}
}
async function saveUpdateNotice(enabled){
 const toggle=$("app-update-notice"),label=$("app-update-notice-label"),out=$("app-update-notice-status");
 toggle.disabled=true;out.textContent="Zapisuję ustawienie…";
 const config={showUpdateNotice:enabled,noticeId:enabled?String(Date.now()):"",downloadUrl:"https://smaczki24h-web.github.io/SMACZKI-/"};
 const content=btoa(unescape(encodeURIComponent(JSON.stringify(config,null,2)+"\n")));
 let lastError=null;
 try{
  for(let attempt=1;attempt<=4;attempt++){
   try{
    // Always read the latest file SHA immediately before writing.
    const current=await api("/repos/"+OWNER+"/"+REPO+"/contents/"+UPDATE_NOTICE_PATH+"?ref="+BRANCH+"&_="+Date.now());
    await api("/repos/"+OWNER+"/"+REPO+"/contents/"+UPDATE_NOTICE_PATH,{
     method:"PUT",headers:{"Content-Type":"application/json"},
     body:JSON.stringify({message:enabled?"Enable in-app update notice":"Disable in-app update notice",content,sha:current.sha,branch:BRANCH})
    });
    label.textContent=enabled?"Włączone":"Wyłączone";
    out.textContent=enabled?"Powiadomienie systemowe będzie wysyłane w tle; kliknięcie otworzy stronę SMACZKI24h z aktualnym APK.":"Komunikat został wyłączony.";
    return;
   }catch(e){
    lastError=e;
    const message=String(e.message||e);
    const conflict=/sha|does not match|409|422|already exists/i.test(message);
    if(!conflict||attempt===4)throw e;
    await new Promise(resolve=>setTimeout(resolve,250*attempt));
   }
  }
  throw lastError||Error("Nie udało się zapisać ustawienia.");
 }catch(e){
  toggle.checked=!enabled;label.textContent=toggle.checked?"Włączone":"Wyłączone";
  out.textContent="Nie udało się zapisać ustawienia. Spróbuj ponownie. Szczegóły: "+e.message;
 }finally{toggle.disabled=false;}
}
$("app-update-notice")?.addEventListener("change",e=>saveUpdateNotice(e.target.checked));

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
$("connect-btn").addEventListener("click",async()=>{token=$("gh-token").value.trim();if(!token){status("Wklej token GitHub.");return;}try{status("Sprawdzam uprawnienia i pobieram galerię…");await api("/repos/"+OWNER+"/"+REPO);await getGallery();await loadUpdateNotice();}catch(e){token="";status("Nie udało się połączyć: "+e.message+". Sprawdź token i uprawnienie Contents: Read and write.");}});
$("save-art-btn").addEventListener("click",async()=>{try{if(!token)throw Error("Najpierw połącz się z GitHub.");const title=$("art-title").value.trim(),file=$("art-file").files[0],date=$("art-date").value;if(!title||!file||!date)throw Error("Uzupełnij tytuł, wybierz obraz i ustaw datę publikacji.");if(!/^image\/(jpeg|png|webp|gif)$/.test(file.type))throw Error("Nieobsługiwany format obrazu.");if(file.size>8*1024*1024)throw Error("Obraz jest większy niż 8 MB. Zmniejsz plik przed dodaniem.");status("Wysyłam obraz do repozytorium…");const id=crypto.randomUUID(),ext=({ "image/jpeg":"jpg","image/png":"png","image/webp":"webp","image/gif":"gif"})[file.type],path="gallery/"+id+"."+ext;const b64=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result).split(",")[1]);reader.onerror=reject;reader.readAsDataURL(file);});await putFile(path,b64,"Add scheduled image: "+title);const publishAt=new Date(date);if(Number.isNaN(publishAt.getTime()))throw Error("Nieprawidłowa data publikacji.");artworks.push({id,title,description:$("art-description").value.trim(),image_url:"https://raw.githubusercontent.com/"+OWNER+"/"+REPO+"/"+BRANCH+"/"+path,image_path:path,publish_at:publishAt.toISOString(),views:0});try{await saveGallery("Schedule gallery image: "+title);}catch(e){try{const f=await api("/repos/"+OWNER+"/"+REPO+"/contents/"+path+"?ref="+BRANCH);await api("/repos/"+OWNER+"/"+REPO+"/contents/"+path,{method:"DELETE",headers:{"Content-Type":"application/json"},body:JSON.stringify({message:"Rollback failed gallery update",sha:f.sha,branch:BRANCH})});}catch(_){}throw e;}$("art-title").value="";$("art-description").value="";$("art-file").value="";$("art-date").value="";render();status("Zapisano publikację. Obraz pojawi się na stronie o wybranej godzinie.");}catch(e){status("Błąd: "+e.message);}});
async function removeArtwork(id){const item=artworks.find(x=>x.id===id);if(!item||!confirm('Usunąć "'+item.title+'" wraz z plikiem obrazu?'))return;try{status("Usuwam publikację…");artworks=artworks.filter(x=>x.id!==id);await saveGallery("Remove gallery image: "+item.title);if(item.image_path){try{const f=await api("/repos/"+OWNER+"/"+REPO+"/contents/"+item.image_path+"?ref="+BRANCH);await api("/repos/"+OWNER+"/"+REPO+"/contents/"+item.image_path,{method:"DELETE",headers:{"Content-Type":"application/json"},body:JSON.stringify({message:"Delete gallery image: "+item.title,sha:f.sha,branch:BRANCH})});}catch(e){status("Publikacja usunięta z galerii, ale nie udało się usunąć pliku: "+e.message);render();return;}}render();status("Usunięto publikację i plik obrazu.");}catch(e){status("Nie udało się usunąć: "+e.message);try{await getGallery();}catch(_){}}}
})();
