const publicCounterClient=window.supabase?.createClient("https://ocmgnflwxkykqsaoexrw.supabase.co","sb_publishable_lMhqr6aGQSElQ2VYABkX5A_mXTi1Zkf");

const engagementClient=publicCounterClient;
function getVisitorId(){
 const key="smaczki24h-visitor-id";
 let id=localStorage.getItem(key);
 if(!id){id=crypto.randomUUID();localStorage.setItem(key,id);}
 return id;
}
function engagementMarkup(artworkId){
 return '<div class="art-engagement" data-artwork-id="'+esc(artworkId)+'">'+
  '<div class="engagement-actions">'+
   '<div class="comment-actions">'+
    '<button class="comment-toggle" type="button" aria-expanded="false"><span aria-hidden="true">💬</span> KOMENTARZ DO SMACZKA</button>'+
    '<button class="comments-view-toggle" type="button" aria-expanded="false"><span aria-hidden="true">▤</span> WYŚWIETL KOMENTARZE</button>'+
   '</div>'+
   '<button class="like-button" type="button" aria-label="Polub ten Smaczek"><span class="like-heart" aria-hidden="true">♥</span><span class="like-count" aria-live="polite">…</span></button>'+
  '</div>'+
  '<section class="comment-panel" hidden>'+
   '<form class="comment-form">'+
    '<label>IMIĘ <input name="author_name" type="text" maxlength="40" autocomplete="name" required placeholder="Wpisz swoje imię"></label>'+
    '<label>KOMENTARZ <textarea name="comment" maxlength="1000" required rows="3" placeholder="Napisz komentarz do Smaczka…"></textarea></label>'+
    '<button class="comment-submit" type="submit">DODAJ KOMENTARZ</button><p class="comment-status" role="status" aria-live="polite"></p>'+
   '</form>'+
  '</section><section class="comments-panel" hidden><div class="comments-list" aria-live="polite"></div></section></div>';
}
async function refreshEngagement(container){
 if(!engagementClient||!container)return;
 const artworkId=container.dataset.artworkId,visitorId=getVisitorId();
 const likeCount=container.querySelector(".like-count"),likeButton=container.querySelector(".like-button");
 const list=container.querySelector(".comments-list");
 try{
  const [likes,mine,comments]=await Promise.all([
   engagementClient.from("artwork_likes").select("id",{count:"exact",head:true}).eq("artwork_id",artworkId),
   engagementClient.from("artwork_likes").select("id").eq("artwork_id",artworkId).eq("visitor_id",visitorId).maybeSingle(),
   engagementClient.from("artwork_comments").select("id,author_name,comment,created_at").eq("artwork_id",artworkId).order("created_at",{ascending:false}).limit(30)
  ]);
  if(likes.error)throw likes.error;
  if(likeCount)likeCount.textContent=String(likes.count??0);
  if(likeButton&&mine.data){likeButton.classList.add("is-liked");likeButton.disabled=true;likeButton.setAttribute("aria-label","Ten Smaczek został już polubiony");}
  if(comments.error)throw comments.error;
  if(list)list.innerHTML=(comments.data||[]).map(c=>'<article class="comment-item"><strong>'+esc(c.author_name)+'</strong><p>'+esc(c.comment)+'</p><time>'+dateText(c.created_at)+'</time></article>').join("")||'<p class="no-comments">Jeszcze nie ma komentarzy. Dodaj pierwszy!</p>';
 }catch(error){console.warn("Nie udało się wczytać polubień lub komentarzy:",error);if(likeCount)likeCount.textContent="—";if(list)list.innerHTML='<p class="no-comments">Nie udało się wczytać komentarzy.</p>';}
}
document.addEventListener("click",async event=>{
 const like=event.target.closest(".like-button");
 if(like){
  const box=like.closest(".art-engagement");if(!box||like.disabled)return;
  like.disabled=true;like.classList.add("like-pending");
  const {error}=await engagementClient.from("artwork_likes").insert({artwork_id:box.dataset.artworkId,visitor_id:getVisitorId()});
  like.classList.remove("like-pending");
  if(error){like.disabled=false;console.warn("Nie udało się zapisać polubienia:",error);return;}
  like.classList.add("is-liked");like.setAttribute("aria-label","Ten Smaczek został już polubiony");
  const count=box.querySelector(".like-count");if(count)count.textContent=String((Number(count.textContent)||0)+1);
 }
 const toggle=event.target.closest(".comment-toggle");
 if(toggle){
  const box=toggle.closest(".art-engagement"),panel=box?.querySelector(".comment-panel");if(!panel)return;
  panel.hidden=!panel.hidden;toggle.setAttribute("aria-expanded",String(!panel.hidden));
  if(!panel.hidden)box.querySelector('input[name="author_name"]')?.focus();
 }
 const viewComments=event.target.closest(".comments-view-toggle");
 if(viewComments){
  const box=viewComments.closest(".art-engagement"),panel=box?.querySelector(".comments-panel");if(!panel)return;
  panel.hidden=!panel.hidden;viewComments.setAttribute("aria-expanded",String(!panel.hidden));
 }
});
document.addEventListener("submit",async event=>{
 const form=event.target.closest(".comment-form");if(!form)return;
 event.preventDefault();
 const box=form.closest(".art-engagement"),status=form.querySelector(".comment-status"),button=form.querySelector(".comment-submit");
 const name=form.elements.author_name.value.trim(),comment=form.elements.comment.value.trim();
 if(!name||!comment){form.reportValidity();return;}
 button.disabled=true;status.textContent="Zapisywanie komentarza…";
 const {error}=await engagementClient.from("artwork_comments").insert({artwork_id:box.dataset.artworkId,visitor_id:getVisitorId(),author_name:name,comment});
 button.disabled=false;
 if(error){status.textContent="Nie udało się zapisać komentarza. Spróbuj ponownie.";console.warn(error);return;}
 form.elements.comment.value="";status.textContent="Dziękujemy! Komentarz został dodany.";
 await refreshEngagement(box);
});

let bubbleOcrPromise=null;
function loadBubbleOcr(){
 if(window.Tesseract)return Promise.resolve(window.Tesseract);
 if(bubbleOcrPromise)return bubbleOcrPromise;
 bubbleOcrPromise=new Promise((resolve,reject)=>{
  const script=document.createElement("script");
  script.src="https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js";
  script.onload=()=>window.Tesseract?resolve(window.Tesseract):reject(new Error("Nie udało się uruchomić OCR"));
  script.onerror=()=>reject(new Error("Nie udało się pobrać modułu odczytu tekstu"));
  document.head.appendChild(script);
 });
 return bubbleOcrPromise;
}
async function readBubbleText(button){
 const wrapper=button.closest(".public-art-image"),img=wrapper?.querySelector(".public-art-photo");
 const status=wrapper?.querySelector(".bubble-read-status");
 if(!img||!status)return;
 if(!img.complete||!img.naturalWidth){status.textContent="Obrazek jeszcze się ładuje.";return;}
 if(!("speechSynthesis" in window)){status.textContent="Ta przeglądarka nie obsługuje czytania głosowego.";return;}
 button.disabled=true;status.textContent="Rozpoznaję tekst w dymku…";
 try{
  const canvas=document.createElement("canvas");
  canvas.width=img.naturalWidth;canvas.height=img.naturalHeight;
  const context=canvas.getContext("2d",{willReadFrequently:true});
  context.drawImage(img,0,0);
  const Tesseract=await loadBubbleOcr();
  const result=await Tesseract.recognize(canvas,"pol+eng");
  const spoken=(result.data?.text||"").replace(/\s+/g," ").trim();
  if(!spoken){status.textContent="Nie udało się rozpoznać tekstu w dymku.";return;}
  window.speechSynthesis.cancel();
  const utterance=new SpeechSynthesisUtterance(spoken);
  utterance.lang="pl-PL";utterance.rate=.92;utterance.pitch=1;
  utterance.onend=()=>{status.textContent="Odczyt zakończony.";button.disabled=false;};
  utterance.onerror=()=>{status.textContent="Nie udało się odtworzyć głosu.";button.disabled=false;};
  status.textContent="Czytam: "+spoken;
  window.speechSynthesis.speak(utterance);
 }catch(error){
  console.warn("Odczyt dymku nie powiódł się:",error);
  status.textContent="Nie udało się odczytać dymku. Sprawdź połączenie z internetem.";
 }finally{
  if(!window.speechSynthesis?.speaking)button.disabled=false;
 }
}
document.addEventListener("click",event=>{
 const button=event.target.closest(".read-bubble-button");
 if(button)readBubbleText(button);
});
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


function makePuzzle(img,wrapper){
 if(!img.isConnected||!img.naturalWidth)return;
 wrapper.querySelector(".artwork-puzzle")?.remove();
 const overlay=document.createElement("div");
 overlay.className="artwork-puzzle";
 overlay.setAttribute("role","img");
 overlay.setAttribute("aria-label","Obrazek rozrzucony na 16 pomieszanych elementów.");
 const instruction=document.createElement("div");
 instruction.className="puzzle-instruction";
 instruction.textContent="SMACZEK ROZBITY NA POMIESZANE ELEMENTY";
 overlay.appendChild(instruction);
 const grid=document.createElement("div");
 grid.className="puzzle-grid";
 overlay.appendChild(grid);
 const pieces=Array.from({length:16},(_,i)=>i);
 for(let i=pieces.length-1;i>0;i--){
  const j=Math.floor(Math.random()*(i+1));
  [pieces[i],pieces[j]]=[pieces[j],pieces[i]];
 }
 if(pieces.every((value,index)=>value===index)){
  [pieces[0],pieces[1]]=[pieces[1],pieces[0]];
 }
 pieces.forEach((source)=>{
  const piece=document.createElement("div");
  piece.className="puzzle-piece";
  piece.setAttribute("aria-hidden","true");
  piece.style.backgroundImage='url("'+(img.currentSrc||img.src)+'")';
  piece.style.backgroundPosition=((source%4)/3*100)+"% "+(Math.floor(source/4)/3*100)+"%";
  grid.appendChild(piece);
 });
 wrapper.appendChild(overlay);
 wrapper.classList.add("is-puzzle");
}
let countdownAudioContext=null,countdownAudioUnlocked=false,lastCountdownSecond=null;
let chillMusicNodes=[],chillMusicStarted=false;
function startChillMusic(){
 if(!countdownAudioUnlocked||!countdownAudioContext||chillMusicStarted)return;
 try{
  const ctx=countdownAudioContext;
  if(ctx.state==="suspended")ctx.resume();
  const master=ctx.createGain();
  master.gain.setValueAtTime(.0001,ctx.currentTime);
  master.gain.exponentialRampToValueAtTime(.035,ctx.currentTime+3);
  master.connect(ctx.destination);
  // Oryginalna, delikatna ambientowa harmonia chill — generowana lokalnie.
  const chord=[130.81,164.81,196.00,246.94,293.66];
  chord.forEach((frequency,index)=>{
   const osc=ctx.createOscillator(),gain=ctx.createGain(),pan=ctx.createStereoPanner();
   osc.type=index===0?"triangle":"sine";
   osc.frequency.value=frequency;
   gain.gain.value=index===0?.12:.055;
   pan.pan.value=(index%2?1:-1)*.28;
   osc.connect(gain);gain.connect(pan);pan.connect(master);
   osc.start();
   chillMusicNodes.push(osc,gain,pan);
  });
  chillMusicNodes.push(master);
  chillMusicStarted=true;
 }catch(error){console.warn("Muzyka chill jest niedostępna:",error);}
}
function stopChillMusic(){
 if(!chillMusicStarted||!countdownAudioContext)return;
 const ctx=countdownAudioContext;
 const master=chillMusicNodes[chillMusicNodes.length-1];
 try{
  if(master?.gain){master.gain.cancelScheduledValues(ctx.currentTime);master.gain.setTargetAtTime(.0001,ctx.currentTime,.5);}
  const nodes=[...chillMusicNodes];
  window.setTimeout(()=>nodes.forEach(node=>{try{if(node.stop)node.stop();node.disconnect();}catch(_){}}),2200);
 }catch(error){console.warn(error);}
 chillMusicNodes=[];chillMusicStarted=false;
}
function unlockCountdownSound(){
 if(countdownAudioUnlocked)return;
 const AudioContextClass=window.AudioContext||window.webkitAudioContext;
 if(!AudioContextClass)return;
 try{
  countdownAudioContext=new AudioContextClass();
  if(countdownAudioContext.state==="suspended")countdownAudioContext.resume();
  countdownAudioUnlocked=true;
 }catch(error){console.warn("Dźwięk zegara jest niedostępny:",error);}
}
function playCountdownTick(){
 if(!countdownAudioUnlocked||!countdownAudioContext)return;
 try{
  const oscillator=countdownAudioContext.createOscillator();
  const gain=countdownAudioContext.createGain();
  oscillator.type="sine";
  oscillator.frequency.setValueAtTime(880,countdownAudioContext.currentTime);
  gain.gain.setValueAtTime(.0001,countdownAudioContext.currentTime);
  gain.gain.exponentialRampToValueAtTime(.035,countdownAudioContext.currentTime+.006);
  gain.gain.exponentialRampToValueAtTime(.0001,countdownAudioContext.currentTime+.055);
  oscillator.connect(gain);gain.connect(countdownAudioContext.destination);
  oscillator.start();oscillator.stop(countdownAudioContext.currentTime+.06);
 }catch(error){console.warn("Nie udało się odtworzyć tykania zegara:",error);}
}
let upcomingPublicationAt=null;
function updateRepeatNotice(){
 document.querySelectorAll(".ip-repeat-overlay").forEach(notice=>{
  if(upcomingPublicationAt&&upcomingPublicationAt>Date.now()){
   notice.innerHTML='<strong>NASTĘPNY SMACZEK</strong><span class="repeat-countdown">'+countdownMarkup(upcomingPublicationAt-Date.now())+'</span>';
  }else{
   notice.innerHTML='<strong>NASTĘPNY SMACZEK WKRÓTCE...</strong>';
  }
 });
}
async function checkArtworkIpView(img){
 const wrapper=img.closest(".public-art-image");
 if(!wrapper)return;
 img.style.visibility="hidden";
 const restrictImage=()=>{
  if(!img.isConnected)return;
  wrapper.classList.add("is-ip-restricted");
  stopChillMusic();
  if(!wrapper.querySelector(".ip-repeat-overlay")){
   wrapper.insertAdjacentHTML("beforeend",'<div class="ip-repeat-overlay" role="status"></div>');
  }
  updateRepeatNotice();
 };
 try{
  const response=await fetch("https://ocmgnflwxkykqsaoexrw.supabase.co/functions/v1/smaczki-ip-view",{
   method:"POST",
   headers:{"Content-Type":"application/json","apikey":"sb_publishable_lMhqr6aGQSElQ2VYABkX5A_mXTi1Zkf"},
   body:JSON.stringify({artworkId:img.dataset.artworkId})
  });
  if(!response.ok)throw new Error("Weryfikacja adresu IP nie powiodła się");
  const result=await response.json();
  const expiresAt=Date.parse(result.expiresAt);
  if(!Number.isFinite(expiresAt))throw new Error("Nieprawidłowy termin wygaśnięcia dostępu");
  const remainingMs=expiresAt-Date.now();
  if(remainingMs<=0){
   restrictImage();
  }else{
   window.setTimeout(restrictImage,remainingMs);
  }
  img.style.visibility="visible";
  if(img.complete&&img.naturalWidth){updatePublicViewCounter(img);startChillMusic();}
  else img.addEventListener("load",()=>{updatePublicViewCounter(img);startChillMusic();},{once:true});
 }catch(error){
  console.warn("Nie udało się zweryfikować limitu wyświetleń:",error);
  wrapper.classList.add("ip-view-error");
  wrapper.insertAdjacentHTML("beforeend",'<div class="ip-repeat-overlay">NIE MOŻNA ZWERYFIKOWAĆ WYŚWIETLENIA</div>');
 }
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
 upcomingPublicationAt=upcoming?new Date(upcoming.publish_at).getTime():null;
 const live=artworks.filter(a=>new Date(a.publish_at).getTime()<=now).sort((a,b)=>new Date(b.publish_at)-new Date(a.publish_at));
 const current=live[0]||null;
 if(countdownTimer)clearInterval(countdownTimer);
 document.getElementById("next-title").innerHTML='<span class="headline-line">Następny SMACZEK</span><span class="headline-line">wkrótce</span>';
 document.getElementById("next-detail").textContent=upcoming?dateText(upcoming.publish_at):(current?"NASTĘPNY SMACZEK WKRÓTCE...":"NASTĘPNY SMACZEK WKRÓTCE...");
 document.getElementById("next-date").hidden=!upcoming;
 if(!upcoming)updateRepeatNotice();
 if(upcoming){const tick=()=>{const left=new Date(upcoming.publish_at)-Date.now();if(left<=0){clearInterval(countdownTimer);document.getElementById("next-date").innerHTML="Publikacja właśnie trwa…";loadGallery();return;}const second=Math.floor(left/1000);if(lastCountdownSecond!==second){if(lastCountdownSecond!==null)playCountdownTick();lastCountdownSecond=second;}document.getElementById("next-date").innerHTML=countdownMarkup(left);updateRepeatNotice();};tick();countdownTimer=setInterval(tick,1000);}
 const a=current;
 const card=a?'<article class="art-card">'+(a.image_url?'<div class="public-art-image"><img class="public-art-photo" data-artwork-id="'+esc(a.id)+'" loading="lazy" crossorigin="anonymous" src="'+esc(a.image_url)+'" alt="'+esc(a.title)+'"><button class="read-bubble-button" type="button">🔊 ODCZYTAJ DYMek</button><span class="bubble-read-status" role="status" aria-live="polite"></span><div class="public-view-badge" aria-label="Liczba wyświetleń"><svg class="public-view-eye" viewBox="0 0 24 24" aria-hidden="true"><path d="M2.2 12s3.5-6.2 9.8-6.2 9.8 6.2 9.8 6.2-3.5 6.2-9.8 6.2S2.2 12 2.2 12Z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/><circle cx="12" cy="12" r="3.1" fill="none" stroke="currentColor" stroke-width="1.7"/></svg><span class="public-view-count">'+(Number(a.views)||0)+'</span></div></div>':'<div class="empty-state">Obraz chwilowo niedostępny</div>')+engagementMarkup(a.id)+'<div class="art-info"><h3>'+esc(a.title)+'</h3>'+(a.description?'<p>'+esc(a.description)+'</p>':'')+'<div class="art-meta"><span>'+dateText(a.publish_at)+'</span></div></div></article>':'<div class="empty-state">Pierwsze Smaczki pojawią się tutaj już wkrótce.</div>';
 document.getElementById("gallery").innerHTML=card;
 document.querySelectorAll(".art-engagement").forEach(box=>refreshEngagement(box));
 document.querySelectorAll(".public-art-photo").forEach(img=>checkArtworkIpView(img));
}
updateLuckyNumber();setInterval(updateLuckyNumber,30000);loadGallery();refreshTimer=setInterval(()=>{if(!document.activeElement?.closest(".comment-form")&&!document.querySelector(".comment-panel:not([hidden])"))loadGallery();},15000);


// Przewrócenie strony po kliknięciu KLIK i odsłonięcie galerii.
document.addEventListener("DOMContentLoaded",()=>{
 const entry=document.getElementById("age-entry");
 const gallery=document.getElementById("galeria");
 if(!entry||!gallery)return;
 entry.addEventListener("click",()=>{
  unlockCountdownSound();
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
   window.setTimeout(()=>window.location.reload(),300000);
  },900);
 });
});

// Ochrona obrazu przed prostym kopiowaniem i zapisem z menu kontekstowego.
// To utrudnienie dla zwykłego użytkownika, nie zabezpieczenie przed zrzutami ekranu.
document.addEventListener("contextmenu",event=>{
 if(event.target.closest(".public-art-image,.public-art-photo"))event.preventDefault();
});
document.addEventListener("dragstart",event=>{
 if(event.target.closest(".public-art-image,.public-art-photo"))event.preventDefault();
});
document.addEventListener("copy",event=>{
 if(window.getSelection()?.anchorNode?.parentElement?.closest(".public-art-image,.public-art-photo"))event.preventDefault();
});
document.addEventListener("keydown",event=>{
 const key=event.key.toLowerCase(),modifier=event.ctrlKey||event.metaKey;
 if(modifier&&["s","u","p"].includes(key)){event.preventDefault();return;}
 if(modifier&&key==="c"&&window.getSelection()?.anchorNode?.parentElement?.closest(".public-art-image,.public-art-photo"))event.preventDefault();
});
