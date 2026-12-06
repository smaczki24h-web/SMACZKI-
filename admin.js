const cfg=window.SMACZEK_CONFIG||{},sb=window.supabase.createClient(cfg.SUPABASE_URL,cfg.SUPABASE_KEY),$=id=>document.getElementById(id);
const fn=cfg.SUPABASE_URL+"/functions/v1/smaczki-access";
async function call(action,extra={}){const {data:{session}}=await sb.auth.getSession();const r=await fetch(fn,{method:"POST",headers:{"Content-Type":"application/json","apikey":cfg.SUPABASE_KEY,...(session?{Authorization:"Bearer "+session.access_token}:{})},body:JSON.stringify({action,...extra})});const d=await r.json();if(!r.ok)throw Error(d.error||"Błąd "+r.status);return d;}
function status(t){$("admin-status").textContent=t;}
async function refresh(){const {data:{session}}=await sb.auth.getSession();if(!session){$("manager").hidden=true;$("admin-login").hidden=false;return;}const {data:yes,error}=await sb.rpc("is_site_admin");if(error||!yes){$("manager").hidden=true;$("admin-login").hidden=false;status("To konto nie ma uprawnień administratora.");return;}$("bootstrap").hidden=true;$("admin-login").hidden=true;$("manager").hidden=false;status("Zalogowano jako "+session.user.email);await listGuests();await listArtworks();}
async function listGuests(){const {data,error}=await sb.rpc("admin_list_guests");if(error){$("guest-list").textContent=error.message;return;}const rows=data||[];$("guest-list").innerHTML=rows.map(g=>'<div class="admin-item"><div><b>'+g.email.replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))+'</b><div class="art-meta">'+(g.approved?"DOSTĘP AKTYWNY":"OCZEKUJE / ZABLOKOWANY")+'</div></div><button data-email="'+g.email.replace(/"/g,"&quot;")+'">'+(g.approved?"Odbierz dostęp":"Zatwierdź ponownie")+'</button></div>').join("")||"<p>Nie ma jeszcze gości.</p>";$("guest-list").querySelectorAll("button").forEach(b=>b.onclick=async()=>{try{if(b.textContent==="Odbierz dostęp"){const {error}=await sb.rpc("admin_revoke_guest",{p_email:b.dataset.email});if(error)throw error;}else{const {error}=await sb.rpc("admin_invite_guest",{p_email:b.dataset.email});if(error)throw error;}await listGuests();}catch(e){status(e.message);}});}
$("bootstrap-btn").onclick=async()=>{try{status("Wysyłam zaproszenie…");await call("bootstrap-admin",{email:"mariuszlukomski@onet.pl"});$("bootstrap").hidden=true;$("admin-login").hidden=false;status("Zaproszenie wysłane. Otwórz wiadomość e-mail i kliknij link.");}catch(e){status("Nie udało się wysłać zaproszenia: "+e.message);}};
$("admin-login-btn").onclick=async()=>{const email=$("admin-email").value.trim();const {error}=await sb.auth.signInWithOtp({email,options:{emailRedirectTo:"https://smaczki24h.github.io/SMACZKI-/admin.html"}});status(error?error.message:"Link logowania wysłany. Sprawdź pocztę.");};
$("invite-btn").onclick=async()=>{try{const email=$("guest-email").value.trim();await call("invite-guest",{email});$("guest-email").value="";status("Zaproszenie zapisane i wysłane.");await listGuests();}catch(e){status(e.message);}};
$("migrate-btn").onclick=async()=>{try{status("Przenoszę obrazy do prywatnego magazynu…");const d=await call("migrate-gallery");status("Przeniesiono: "+d.moved.join(", ")+". Usuń teraz stare publiczne kopie z repozytorium i jego historii.");}catch(e){status("Błąd migracji: "+e.message);}};
$("logout-btn").onclick=async()=>{await sb.auth.signOut();location.reload();};
sb.auth.onAuthStateChange(()=>setTimeout(refresh,0));refresh();

async function listArtworks(){
 const {data,error}=await sb.from("artworks").select("*").order("publish_at",{ascending:false});
 if(error){$("art-list").textContent=error.message;return;}
 const rows=data||[];
 $("art-list").innerHTML=rows.map(a=>'<div class="admin-item"><div><b>'+String(a.title).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))+'</b><div class="art-meta">'+new Date(a.publish_at).toLocaleString("pl-PL",{timeZone:"Europe/Warsaw"})+'</div></div><button data-id="'+a.id+'">Usuń</button></div>').join("")||"<p>Brak publikacji.</p>";
 $("art-list").querySelectorAll("button").forEach(b=>b.onclick=async()=>{if(!confirm("Usunąć publikację i jej zdjęcie?"))return;const row=rows.find(x=>x.id===b.dataset.id);const {error:e1}=await sb.storage.from("private-gallery").remove([row.image_path]);if(e1){status(e1.message);return;}const {error:e2}=await sb.from("artworks").delete().eq("id",row.id);if(e2){status(e2.message);return;}status("Publikacja usunięta.");await listArtworks();});
}
$("save-art-btn").onclick=async()=>{
 try{
  const title=$("art-title").value.trim(),file=$("art-file").files[0],date=$("art-date").value;
  if(!title||!file||!date)throw Error("Uzupełnij tytuł, zdjęcie i termin publikacji.");
  const {data:{user}}=await sb.auth.getUser();if(!user)throw Error("Sesja wygasła — zaloguj się ponownie.");
  const ext=(file.name.split(".").pop()||"jpg").toLowerCase().replace(/[^a-z0-9]/g,"");
  const id=crypto.randomUUID(),path="gallery/"+id+"."+ext;
  const {error:up}=await sb.storage.from("private-gallery").upload(path,file,{contentType:file.type,upsert:false});if(up)throw up;
  const local=new Date(date);const {error:ins}=await sb.from("artworks").insert({id,title,description:$("art-description").value.trim(),image_path:path,publish_at:local.toISOString(),views:0});
  if(ins){await sb.storage.from("private-gallery").remove([path]);throw ins;}
  $("art-title").value="";$("art-description").value="";$("art-file").value="";$("art-date").value="";
  status("Publikacja zapisana. Pojawi się automatycznie o wybranej godzinie.");await listArtworks();
 }catch(e){status("Nie udało się zapisać: "+e.message);}
};
