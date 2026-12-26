const publicCounterClient=window.supabase?.createClient("https://ocmgnflwxkykqsaoexrw.supabase.co","sb_publishable_lMhqr6aGQSElQ2VYABkX5A_mXTi1Zkf");

// Prywatne rozpoznawanie administratora licznika (niezależne od IP).
const OWNER_CODE_KEY="smaczki24h-counter-owner-code";
if(new URLSearchParams(location.search).get("adminCounter")==="1"){
 const code=window.prompt("Podaj prywatny kod administratora licznika odsłon:");
 if(code) localStorage.setItem(OWNER_CODE_KEY,code.trim());
 history.replaceState(null,"",location.pathname+location.hash);
}
function getCounterOwnerCode(){return localStorage.getItem(OWNER_CODE_KEY)||"";}
const OWNER_SESSION_KEY="smaczki24h-counter-owner-session";
function getCounterAuthPayload(){
 const session=localStorage.getItem(OWNER_SESSION_KEY);
 return session?{ownerToken:session}:{ownerCode:getCounterOwnerCode()};
}
function saveCounterOwnerSession(result){
 if(result?.ownerToken)localStorage.setItem(OWNER_SESSION_KEY,result.ownerToken);
}


const engagementClient=publicCounterClient;
function getVisitorId(){
 const key="smaczki24h-visitor-id";
 let id=localStorage.getItem(key);
 if(!id){id=crypto.randomUUID();localStorage.setItem(key,id);}
 return id;
}
let artworkCacheDbPromise=null;
function openArtworkCache(){
 if(!("indexedDB" in window))return Promise.reject(new Error("IndexedDB unavailable"));
 if(!artworkCacheDbPromise){
  artworkCacheDbPromise=new Promise((resolve,reject)=>{
   const request=indexedDB.open("smaczki24h-artwork-cache",1);
   request.onupgradeneeded=()=>{if(!request.result.objectStoreNames.contains("images"))request.result.createObjectStore("images");};
   request.onsuccess=()=>resolve(request.result);
   request.onerror=()=>reject(request.error);
  });
 }
 return artworkCacheDbPromise;
}
async function cacheArtworkImage(img){
 try{
  const id=img.dataset.artworkId;
  if(!id)return;
  const response=await fetch(img.currentSrc||img.src,{mode:"cors",cache:"force-cache"});
  if(!response.ok)return;
  const blob=await response.blob();
  const db=await openArtworkCache();
  await new Promise((resolve,reject)=>{
   const tx=db.transaction("images","readwrite");
   tx.objectStore("images").put(blob,id);
   tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);
  });
 }catch(error){console.warn("Nie udało się zapisać kopii obrazka do pamięci przeglądarki:",error);}
}
async function getCachedArtwork(id){
 try{
  const raw=localStorage.getItem("smaczki24h-last-seen-artwork-data");
  if(!raw)return null;
  const metadata=JSON.parse(raw);
  if(String(metadata.id)!==String(id))return null;
  const db=await openArtworkCache();
  const blob=await new Promise((resolve,reject)=>{
   const request=db.transaction("images","readonly").objectStore("images").get(id);
   request.onsuccess=()=>resolve(request.result||null);
   request.onerror=()=>reject(request.error);
  });
  metadata.image_url=blob?URL.createObjectURL(blob):null;
  return metadata;
 }catch(error){console.warn("Nie udało się odczytać kopii poprzedniego Smaczka:",error);return null;}
}
function engagementMarkup(artworkId){
 return '<div class="art-engagement" data-artwork-id="'+esc(artworkId)+'">'+
  '<div class="engagement-actions">'+
   '<div class="rating-actions"></div>'+
  '</div>'+
  '<a class="archive-footer-label" href="archiwum.html" aria-label="Otwórz archiwum Smaczków">ARCHIWUM</a>'+
  '<p class="reaction-required" role="status" hidden>Aby zobaczyć kolejny zaplanowany Smaczek, wybierz jedną z trzech buziek.</p>'+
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
 const reactionButtons=[...container.querySelectorAll(".reaction-button")];
 const list=container.querySelector(".comments-list");
 try{
  const [happy,neutral,sad,comments,mineReaction,canReact]=await Promise.all([
   engagementClient.from("artwork_reactions").select("reaction",{count:"exact",head:true}).eq("artwork_id",artworkId).eq("reaction","happy"),
   engagementClient.from("artwork_reactions").select("reaction",{count:"exact",head:true}).eq("artwork_id",artworkId).eq("reaction","neutral"),
   engagementClient.from("artwork_reactions").select("reaction",{count:"exact",head:true}).eq("artwork_id",artworkId).eq("reaction","sad"),
   engagementClient.from("artwork_comments").select("id,author_name,comment,created_at").eq("artwork_id",artworkId).order("created_at",{ascending:false}).limit(30),
   engagementClient.from("artwork_reactions").select("reaction").eq("artwork_id",artworkId).eq("visitor_id",visitorId).maybeSingle(),
   engagementClient.rpc("can_react_from_this_ip")
  ]);
  for(const result of [happy,neutral,sad])if(result.error)throw result.error;
  const happyCount=container.querySelector(".happy-count");
  const neutralCount=container.querySelector(".neutral-count");
  const sadCount=container.querySelector(".sad-count");
  if(happyCount)happyCount.textContent=String(happy.count??0);
  if(neutralCount)neutralCount.textContent=String(neutral.count??0);
  if(sadCount)sadCount.textContent=String(sad.count??0);
  if(mineReaction.error)throw mineReaction.error;
  const reactionAllowed=!canReact.error&&canReact.data===true;
  container.dataset.canReact=reactionAllowed?"true":"false";
  const reactionStatus=container.querySelector(".reaction-status");
  if(reactionStatus)reactionStatus.textContent="";
  reactionButtons.forEach(button=>button.disabled=!reactionAllowed);
  if(mineReaction.data){
   const selected=mineReaction.data.reaction;
   reactionButtons.forEach(button=>{
    button.disabled=true;
    button.classList.toggle("is-selected",button.dataset.reaction===selected);
    button.classList.toggle("is-unselected",button.dataset.reaction!==selected);
   });
  }
  const requiredNotice=container.querySelector(".reaction-required");
  if(requiredNotice)requiredNotice.hidden=container.dataset.requiresReaction!=="true";
  if(comments.error)throw comments.error;
  if(list)list.innerHTML=(comments.data||[]).map(c=>'<article class="comment-item"><strong>'+esc(c.author_name)+'</strong><p>'+esc(c.comment)+'</p><time>'+dateText(c.created_at)+'</time></article>').join("")||'<p class="no-comments">Jeszcze nie ma komentarzy. Dodaj pierwszy!</p>';
 }catch(error){console.warn("Nie udało się wczytać reakcji lub komentarzy:",error);for(const selector of [".happy-count",".neutral-count",".sad-count"]){const count=container.querySelector(selector);if(count)count.textContent="—";}if(list)list.innerHTML='<p class="no-comments">Nie udało się wczytać komentarzy.</p>';}
}
document.addEventListener("click",async event=>{
 const rating=event.target.closest(".reaction-button");
 if(rating){
  const box=rating.closest(".art-engagement");
  if(!box||rating.disabled||box.dataset.canReact==="false"||!engagementClient)return;
  const reaction=rating.dataset.reaction;
  const buttons=[...box.querySelectorAll(".reaction-button")];
  buttons.forEach(button=>button.disabled=true);
  rating.classList.add("rating-pending");
  const {data,error}=await engagementClient.rpc("record_artwork_reaction",{
   p_artwork_id:box.dataset.artworkId,p_visitor_id:getVisitorId(),p_reaction:reaction
  });
  rating.classList.remove("rating-pending");
  if(error||!data){
   buttons.forEach(button=>button.disabled=false);
   const status=box.querySelector(".reaction-status");if(status)status.textContent="Nie udało się zapisać reakcji. Spróbuj ponownie.";
   console.warn("Nie udało się zapisać reakcji:",error);return;
  }
  const count=box.querySelector("."+reaction+"-count");
  if(count)count.textContent=String((Number(count.textContent)||0)+1);
  buttons.forEach(button=>{
   button.classList.toggle("is-selected",button===rating);
   button.classList.toggle("is-unselected",button!==rating);
  });
  box.querySelector(".reaction-required")?.setAttribute("hidden","");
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

async function updatePublicViewCounter(img){
 const id=img.dataset.artworkId;
 const count=img.closest(".art-card")?.querySelector(".public-view-count");
 if(!id||!count||!publicCounterClient)return;
 try{
  // Odsłonę zapisuje już serwerowy endpoint po sprawdzeniu IP i 2-minutowego okna.
  // Przeglądarka wyłącznie odczytuje licznik, aby nie naliczyć drugiej odsłony.
  const result=await publicCounterClient.rpc("get_public_artwork_views",{p_artwork_id:id});
  if(!result.error&&result.data!==null)count.textContent=String(result.data);
  else if(result.error)console.warn("Nie udało się odczytać licznika wyświetleń:",result.error);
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
let countdownAudioContext=null,countdownAudioUnlocked=false,lastCountdownSecond=null,firstPageTickTimer=null,rockingSqueakTimer=null;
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
function playRockingSqueak(){
 if(!countdownAudioUnlocked||!countdownAudioContext||!document.getElementById("next-detail")?.dataset.current)return;
 if(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches)return;
 try{
  const ctx=countdownAudioContext,now=ctx.currentTime;
  const oscillator=ctx.createOscillator(),filter=ctx.createBiquadFilter(),gain=ctx.createGain();
  oscillator.type="sawtooth";
  oscillator.frequency.setValueAtTime(720,now);
  oscillator.frequency.exponentialRampToValueAtTime(1120,now+.12);
  oscillator.frequency.exponentialRampToValueAtTime(610,now+.34);
  filter.type="bandpass";filter.frequency.setValueAtTime(1350,now);filter.Q.value=5;
  gain.gain.setValueAtTime(.0001,now);
  gain.gain.exponentialRampToValueAtTime(.018,now+.035);
  gain.gain.exponentialRampToValueAtTime(.0001,now+.38);
  oscillator.connect(filter);filter.connect(gain);gain.connect(ctx.destination);
  oscillator.start(now);oscillator.stop(now+.4);
 }catch(error){console.warn("Dźwięk skrzypienia jest niedostępny:",error);}
}
function unlockCountdownSound(){
 if(countdownAudioUnlocked)return;
 const AudioContextClass=window.AudioContext||window.webkitAudioContext;
 if(!AudioContextClass)return;
 try{
  countdownAudioContext=new AudioContextClass();
  if(countdownAudioContext.state==="suspended")countdownAudioContext.resume();
  countdownAudioUnlocked=true;
  // Skrzypienie synchronizowane z bujaniem daty — dopiero po pierwszej interakcji użytkownika.
  if(rockingSqueakTimer===null){
   rockingSqueakTimer=window.setInterval(()=>{
    if(document.body.classList.contains("age-confirmed")){
     window.clearInterval(rockingSqueakTimer);rockingSqueakTimer=null;
    }else playRockingSqueak();
   },3200);
  }
  // Dźwięk tykania uruchamia się po pierwszym dotknięciu strony (wymóg przeglądarki).
  if(firstPageTickTimer===null){
   firstPageTickTimer=window.setInterval(()=>{
    if(!document.body.classList.contains("age-confirmed"))playCountdownTick();
    else{window.clearInterval(firstPageTickTimer);firstPageTickTimer=null;}
   },1000);
  }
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
function updateArtworkAgeState(img){
 if(!img?.isConnected)return;
 const wrapper=img.closest(".public-art-image");
 if(!wrapper)return;
 // Opublikowane Smaczki zawsze pozostają kolorowe i ostre — bez efektów zależnych od wieku.
 wrapper.classList.remove("is-age-grayscale","is-age-blurred");
 wrapper.querySelector(".age-publication-overlay")?.remove();
}
function updateRepeatNotice(){
 document.querySelectorAll(".ip-repeat-overlay").forEach(notice=>{
  if(upcomingPublicationAt&&upcomingPublicationAt>Date.now()){
   notice.innerHTML='<span class="repeat-countdown">'+countdownMarkup(upcomingPublicationAt-Date.now())+'</span>';
  }else{
   notice.innerHTML='<strong>WKRÓTCE...</strong>';
  }
 });
}
// Rejestruj odsłonę dopiero wtedy, gdy obraz rzeczywiście znalazł się w polu widzenia.
function waitForQualifiedArtworkView(img,minVisibleMs=2000){
 if(!("IntersectionObserver" in window)){
  return new Promise(resolve=>setTimeout(()=>{
   const rect=img.getBoundingClientRect();
   resolve(document.visibilityState==="visible"&&img.isConnected&&rect.width>0&&rect.height>0&&rect.bottom>0&&rect.top<window.innerHeight&&rect.right>0&&rect.left<window.innerWidth);
  },minVisibleMs));
 }
 return new Promise(resolve=>{
  let timer=null,finished=false;
  const finish=value=>{
   if(finished)return;
   finished=true;
   if(timer!==null)clearTimeout(timer);
   observer.disconnect();
   document.removeEventListener("visibilitychange",update);
   clearTimeout(maxWait);
   resolve(value);
  };
  const update=()=>{
   const rect=img.getBoundingClientRect();
   const visible=document.visibilityState==="visible"&&img.isConnected&&
    rect.width>0&&rect.height>0&&rect.bottom>0&&rect.top<window.innerHeight&&
    rect.right>0&&rect.left<window.innerWidth;
   if(visible){
    if(timer===null)timer=setTimeout(()=>finish(true),minVisibleMs);
   }else if(timer!==null){
    clearTimeout(timer);timer=null;
   }
  };
  const observer=new IntersectionObserver(entries=>{
   const entry=entries[0];
   if(entry&&entry.isIntersecting&&entry.intersectionRatio>=0.5)update();
   else if(timer!==null){clearTimeout(timer);timer=null;}
  },{threshold:[0,0.5,1]});
  const maxWait=setTimeout(()=>finish(false),1800000);
  observer.observe(img);
  document.addEventListener("visibilitychange",update);
  update();
 });
}
async function checkArtworkIpView(img){
 const wrapper=img.closest(".public-art-image");
 if(!wrapper||img.dataset.viewCheckStarted==="true")return;
 img.dataset.viewCheckStarted="true";
 if(!await waitForQualifiedArtworkView(img)){
  img.dataset.viewCheckStarted="false";
  return;
 }
 // Obraz pozostaje widoczny podczas weryfikacji licznika — poprzedni Smaczek nie znika przedwcześnie.
 img.style.visibility="visible";
 const applyViewStage=(viewCount)=>{
  if(!img.isConnected)return;
  wrapper.classList.remove("is-ip-grayscale");
  // Efekt ząbkowanej, podartej krawędzi został wyłączony.
 };
 try{
  const response=await fetch("https://ocmgnflwxkykqsaoexrw.supabase.co/functions/v1/smaczki-ip-view",{
   method:"POST",
   headers:{"Content-Type":"application/json","apikey":"sb_publishable_lMhqr6aGQSElQ2VYABkX5A_mXTi1Zkf"},
   body:JSON.stringify({artworkId:img.dataset.artworkId,artworkTitle:img.alt||"",...getCounterAuthPayload()})
  });
  if(!response.ok)throw new Error("Nie udało się policzyć wyświetlenia obrazka");
  const result=await response.json();
  saveCounterOwnerSession(result);
  const isOwner=result.isOwner===true;
  const viewCount=Number(result.viewCount);
  if(!isOwner&&(!Number.isInteger(viewCount)||viewCount<1))throw new Error("Nieprawidłowy licznik wyświetleń");
  if(isOwner)img.dataset.ownerView="true";
  else applyViewStage(viewCount);
  localStorage.setItem("smaczki24h-last-seen-artwork",img.dataset.artworkId);
  img.style.visibility="visible";
  updateArtworkAgeState(img);
  // Wyświetlaj licznik zwrócony przez ten sam zapis serwerowy.
  // Nie wykonuj drugiego, niezależnego odczytu RPC, który mógł pokazać nieaktualną wartość.
  const publicCount=img.closest(".art-card")?.querySelector(".public-view-count");
  // Publiczny licznik dotyczy wyłącznie aktualnego obrazka, nie sumy całej witryny.
  const artworkViews=Number(result.artworkViews);
  if(!Number.isInteger(artworkViews)||artworkViews<0)throw new Error("Nieprawidłowa liczba odsłon obrazka");
  if(publicCount)publicCount.textContent=String(artworkViews);
  const onImageReady=()=>{if(isOwner||viewCount<6)startChillMusic();cacheArtworkImage(img);};
  if(img.complete&&img.naturalWidth)onImageReady();
  else img.addEventListener("load",onImageReady,{once:true});
 }catch(error){
  // Awaria weryfikacji IP nie może ukrywać opublikowanego Smaczka.
  console.warn("Nie udało się zweryfikować limitu wyświetleń; pokazuję obraz mimo to:",error);
  wrapper.classList.remove("ip-view-error");
  wrapper.querySelector(".ip-repeat-overlay")?.remove();
  img.style.visibility="visible";
  updateArtworkAgeState(img);
 }
}

function warsawDateKey(){const parts=new Intl.DateTimeFormat("en-CA",{timeZone:"Europe/Warsaw",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(new Date());const p=Object.fromEntries(parts.map(x=>[x.type,x.value]));return p.year+"-"+p.month+"-"+p.day;}
function dailyLuckyNumber(key){let h=2166136261;for(let i=0;i<key.length;i++){h^=key.charCodeAt(i);h=Math.imul(h,16777619);}h^=h>>>16;h=Math.imul(h,2246822507);h^=h>>>13;return ((h>>>0)%49)+1;}
function updateLuckyNumber(){const el=document.getElementById("lucky-number-value");if(el)el.textContent=String(dailyLuckyNumber(warsawDateKey()));}
function esc(s=""){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function dateText(s){return new Date(s).toLocaleString("pl-PL",{day:"2-digit",month:"2-digit",year:"numeric",hour:"2-digit",minute:"2-digit"});}
function countdownMarkup(ms){const t=Math.max(0,Math.floor(ms/1000)),d=Math.floor(t/86400),h=Math.floor(t%86400/3600),m=Math.floor(t%3600/60),s=t%60,p=n=>String(n).padStart(2,"0"),unit=(value,label)=>`<span class="flip-unit"><span class="flip-digits">${String(value).split("").map(digit=>`<span class="flip-digit"><span>${digit}</span></span>`).join("")}</span><span class="flip-label">${label}</span></span>`;return `<span class="flip-prefix">DO PUBLIKACJI</span><span class="flip-clock">${unit(d,"DNI")}<span class="flip-separator" aria-hidden="true">:</span>${unit(p(h),"GODZ.")}<span class="flip-separator" aria-hidden="true">:</span>${unit(p(m),"MIN.")}<span class="flip-separator" aria-hidden="true">:</span>${unit(p(s),"SEK.")}</span>`;}
let administratorStatus=null;

async function isAdministrator(artworkId){
 if(administratorStatus!==null)return administratorStatus;
 try{
  const response=await fetch("https://ocmgnflwxkykqsaoexrw.supabase.co/functions/v1/smaczki-ip-view",{
   method:"POST",
   headers:{"Content-Type":"application/json","apikey":"sb_publishable_lMhqr6aGQSElQ2VYABkX5A_mXTi1Zkf"},
   body:JSON.stringify({artworkId,...getCounterAuthPayload()})
  });
  if(!response.ok)return false;
  const result=await response.json();
  saveCounterOwnerSession(result);
  administratorStatus=result.isOwner===true;
  return administratorStatus;
 }catch(error){console.warn("Nie udało się rozpoznać administratora:",error);return false;}
}
let countdownTimer=null,refreshTimer=null;
async function isArtworkImageReady(url){
 if(!url)return false;
 const probe=new Image();
 probe.src=url;
 try{
  if(typeof probe.decode==="function")await probe.decode();
  else await new Promise((resolve,reject)=>{probe.onload=resolve;probe.onerror=reject;});
  return probe.naturalWidth>0;
 }catch(_){return false;}
}
async function loadGallery(){
 const gallery=document.getElementById("gallery");
 try{
  const response=await fetch("gallery.json?v="+Date.now(),{cache:"no-store"});
  if(!response.ok)throw new Error("Nie udało się pobrać galerii");
  const payload=await response.json();await render(payload.artworks||[]);
 }catch(error){
  // Błąd chwilowego pobrania galerii nie może usuwać ostatniego wyświetlanego Smaczka.
  console.error("Nie udało się odświeżyć galerii; pozostawiam aktualny obraz:",error);
  if(!gallery.querySelector(".public-art-photo"))gallery.innerHTML='<div class="empty-state">Nie udało się wczytać galerii. Spróbuj ponownie później.</div>';
 }
}
async function render(artworks){
 const now=Date.now(),upcoming=artworks.filter(a=>new Date(a.publish_at).getTime()>now).sort((a,b)=>new Date(a.publish_at)-new Date(b.publish_at))[0]||null;
 upcomingPublicationAt=upcoming?new Date(upcoming.publish_at).getTime():null;
 const live=artworks.filter(a=>new Date(a.publish_at).getTime()<=now).sort((a,b)=>new Date(b.publish_at)-new Date(a.publish_at));
 const galleryRoot=document.getElementById("gallery");
 const existingImage=galleryRoot.querySelector(".public-art-photo");
 // Nie zastępuj widocznego Smaczka, dopóki nowy obraz nie zostanie pobrany i odkodowany.
 let a=null;
 for(const candidate of live){
  if(existingImage?.dataset.artworkId===String(candidate.id)){a=candidate;break;}
  if(await isArtworkImageReady(candidate.image_url)){a=candidate;break;}
 }
 if(!a&&existingImage){
  console.warn("Nowy obraz nie jest jeszcze dostępny; pozostawiam dotychczasowy Smaczek.");
  return;
 }
 // Każdy opublikowany Smaczek jest dostępny bez obowiązku oceniania.
 const requiresReaction=false;
 if(countdownTimer)clearInterval(countdownTimer);
 document.getElementById("next-title").innerHTML='<span class="headline-line">Następny SMACZEK</span>';
 const upcomingTitleBox=document.getElementById("upcoming-artwork-title");const upcomingTitle=String(upcoming?.description||"").trim();if(upcomingTitleBox){upcomingTitleBox.hidden=false;const titleValue=document.getElementById("upcoming-artwork-title-value");if(titleValue){titleValue.textContent=upcomingTitle||"TYTUŁ WKRÓTCE";titleValue.dataset.artworkId=String(upcoming?.id||"");titleValue.hidden=false;}}
 const upcomingThumbnail=document.getElementById("upcoming-artwork-thumbnail");
 const upcomingThumbnailImage=document.getElementById("upcoming-artwork-thumbnail-image");
 if(upcomingThumbnail&&upcomingThumbnailImage){
  // Miniaturka archiwum jest widoczna stale — także bez zaplanowanej publikacji.
  upcomingThumbnail.hidden=false;
  startArchiveThumbnailRotation(upcomingThumbnailImage,upcomingThumbnail);
 }

 // Kreskowy mężczyzna siedzi na pasku tytułu, macha nogami i popija z butelki.
 const titleBox=document.getElementById("upcoming-artwork-title");
 if(titleBox&&!titleBox.querySelector(".next-banner-man")){
  const figure=document.createElement("div");
  figure.className="next-banner-man";
  figure.setAttribute("aria-hidden","true");
  figure.innerHTML=`<svg viewBox="0 0 112 132" xmlns="http://www.w3.org/2000/svg">
   <g class="banner-man-drawing" fill="none" stroke="#fff" stroke-width="2.7" stroke-linecap="round" stroke-linejoin="round">
    <circle cx="37" cy="24" r="20" fill="#050505"/>
    <path d="M25 13q5-5 10 0M44 12l5 4M23 23q3-5 6 0M38 23q3-5 6 0M26 32q9 5 17-1"/>
    <path d="M34 44q-3 10 3 22" />
    <path d="M35 49q-10 5-18 17" />
    <path d="M37 50q11 0 21 9" />
    <path d="M37 65q-8 1-13 9" />
    <g class="banner-man-leg-a"><path d="M36 64q-9 10-12 21l-2 17"/></g>
    <g class="banner-man-leg-b"><path d="M39 64q11 8 15 20l5 17"/></g>
    <path d="M19 102l-5 2M59 102l6 2"/>
    <g class="banner-man-drink-arm">
     <path d="M57 59q10 3 15 12l7 3"/>
     <g class="banner-man-bottle" transform="translate(79 70)">
      <path d="M-4 0h8v6q0 3 4 7v32q0 4-4 4h-8q-4 0-4-4V13q4-4 4-7z" fill="#080808"/>
      <path d="M-4 0h8M-4 5h8M-8 18h16M-8 39h16" stroke-width="1.2"/>
      <rect x="-7" y="21" width="14" height="14" rx="1" fill="#111" stroke-width="1"/>
      <path d="M-5 26h10M-5 30h10" stroke-width=".8"/>
      <text x="0" y="29.5" fill="#fff" stroke="none" font-size="3.1" text-anchor="middle" font-family="serif">DZIKA</text>
      <text x="0" y="33" fill="#fff" stroke="none" font-size="3.1" text-anchor="middle" font-family="serif">KACZKA</text>
     </g>
    </g>
   </g>
  </svg>`;
  titleBox.appendChild(figure);
 }

 const nextDetail=document.getElementById("next-detail");const publishDate=upcoming?dateText(upcoming.publish_at):"";nextDetail.textContent="";if(publishDate){nextDetail.innerHTML=Array.from(publishDate).map((character,index)=>/\\d/.test(character)?`<span class="publish-date-digit" style="--digit-index:${index}">${character}</span>`:character).join("");}else{nextDetail.textContent="WKRÓTCE...";}nextDetail.dataset.current=publishDate;
 document.getElementById("next-date").hidden=!upcoming;
 if(!upcoming)updateRepeatNotice();
 if(upcoming){const tick=()=>{const left=new Date(upcoming.publish_at)-Date.now();if(left<=0){clearInterval(countdownTimer);document.getElementById("next-date").innerHTML="Publikacja właśnie trwa…";loadGallery();return;}const second=Math.floor(left/1000);if(lastCountdownSecond!==second){lastCountdownSecond=second;}document.getElementById("next-date").innerHTML=countdownMarkup(left);updateRepeatNotice();};tick();countdownTimer=setInterval(tick,1000);}
 if(a&&!requiresReaction){
  localStorage.setItem("smaczki24h-last-seen-artwork-data",JSON.stringify({
   id:a.id,title:a.title||"",description:a.description||"",publish_at:a.publish_at,views:Number(a.views)||0
  }));
 }
 // Nie przebudowuj DOM, jeśli nadal jest ten sam obraz i ten sam stan blokady.
 if((a&&existingImage?.dataset.artworkId===String(a.id)&&galleryRoot.dataset.requiresReaction===String(requiresReaction))||(!a&&galleryRoot.querySelector(".empty-state")))return;
const card=a?'<article class="art-card">'+(a.image_url?'<div class="public-art-image"><img class="public-art-photo" data-artwork-id="'+esc(a.id)+'" data-publish-at="'+esc(a.publish_at)+'" loading="lazy" src="'+esc(a.image_url)+'" alt="'+esc(a.title)+'"></div>':'<div class="empty-state">Obraz chwilowo niedostępny</div>')+engagementMarkup(a.id)+'<div class="art-info"><h3>'+esc(a.title)+'</h3>'+(a.description?'<p>'+esc(a.description)+'</p>':'')+'<div class="art-meta"><span>'+dateText(a.publish_at)+'</span></div></div></article>':'<div class="empty-state">Pierwsze Smaczki pojawią się tutaj już wkrótce.</div>';
 galleryRoot.dataset.requiresReaction=String(requiresReaction);
 galleryRoot.innerHTML=card;
 const engagement=galleryRoot.querySelector(".art-engagement");
 if(engagement)engagement.dataset.requiresReaction=String(requiresReaction);
 document.querySelectorAll(".art-engagement").forEach(box=>refreshEngagement(box));
 document.querySelectorAll(".public-art-photo").forEach(img=>checkArtworkIpView(img));
}

function createLogoCosmos(){
 const masthead=document.querySelector(".masthead");
 if(!masthead||masthead.querySelector(".logo-cosmos"))return;
 const layer=document.createElement("div");
 layer.className="logo-cosmos";
 layer.setAttribute("aria-hidden","true");
 for(let i=0;i<34;i++){
  const star=document.createElement("i");
  star.className="cosmos-star";
  star.style.left=((i*37+11)%97)+"%";
  star.style.top=((i*53+7)%94)+"%";
  star.style.setProperty("--twinkle",(2.1+(i%7)*.43)+"s");
  star.style.setProperty("--delay",(-((i*0.37)%6))+"s");
  if(i%5===0){star.style.width="3px";star.style.height="3px";}
  layer.appendChild(star);
 }
 for(let i=0;i<8;i++){
  const planet=document.createElement("i");
  planet.className="cosmos-planet";
  planet.style.setProperty("--orbit-delay",(-i*3.7)+"s");
  layer.appendChild(planet);
 }
 masthead.prepend(layer);
}
createLogoCosmos();
updateLuckyNumber();setInterval(updateLuckyNumber,30000);loadGallery();setInterval(()=>document.querySelectorAll(".public-art-photo").forEach(updateArtworkAgeState),30000);refreshTimer=setInterval(()=>{if(!document.activeElement?.closest(".comment-form")&&!document.querySelector(".comment-panel:not([hidden])"))loadGallery();},15000);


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

// Odblokuj subtelne tykanie po pierwszej interakcji, pozostając na stronie startowej.
document.addEventListener("pointerdown",()=>{if(!document.body.classList.contains("age-confirmed"))unlockCountdownSound();},{once:true,passive:true});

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


// Jednorazowe sprzątanie po wycofaniu powiadomień Web Push.
(async()=>{
 if(!("serviceWorker" in navigator))return;
 try{
  const base=new URL("./",location.href).href;
  const registrations=await navigator.serviceWorker.getRegistrations();
  for(const registration of registrations){
   if(!registration.scope.startsWith(base))continue;
   try{
    const subscription=await registration.pushManager?.getSubscription();
    if(subscription)await subscription.unsubscribe();
   }catch(error){console.warn("Nie udało się usunąć lokalnej subskrypcji powiadomień:",error);}
   await registration.unregister();
  }
 }catch(error){console.warn("Nie udało się wyczyścić rejestracji powiadomień:",error);}
})();


/* Miniaturka stale pokazuje losowe obrazki zapisane w ARCHIWUM. */
function startArchiveThumbnailRotation(image,container){
 if(!image||image.dataset.archiveRotationStarted==="true")return;
 image.dataset.archiveRotationStarted="true";
 if(container)container.hidden=false;
 image.removeAttribute("src");
 let archiveImages=[],lastIndex=-1;
 const chooseNext=()=>{
  if(!archiveImages.length)return;
  let index=Math.floor(Math.random()*archiveImages.length);
  if(archiveImages.length>1&&index===lastIndex)index=(index+1+Math.floor(Math.random()*(archiveImages.length-1)))%archiveImages.length;
  lastIndex=index;
  image.src=archiveImages[index];
 };
 image.onerror=()=>{
  if(!archiveImages.length)return;
  archiveImages=archiveImages.filter(url=>url!==image.src);
  if(archiveImages.length)chooseNext();
 };
 image.onload=()=>{if(container)container.hidden=false;};
 fetch("archive/index.json?v="+Date.now(),{cache:"no-store"})
  .then(response=>{if(!response.ok)throw new Error("Nie udało się pobrać indeksu archiwum");return response.json();})
  .then(data=>{
   const base=new URL("./",window.location.href);
   archiveImages=(Array.isArray(data.items)?data.items:[])
    .filter(item=>item&&typeof item.archivePath==="string"&&item.archivePath.trim())
    .map(item=>new URL(String(item.archivePath),base).href);
   if(!archiveImages.length)return;
   chooseNext();
   window.setInterval(chooseNext,2700);
  })
  .catch(error=>{
   console.warn("Nie udało się wczytać obrazków z ARCHIWUM do miniaturki:",error);
  });
}
function showBlurredUpcomingThumbnailOnce(container,image){
 if(!container||!image)return;
 container.hidden=false;
 image.style.filter="none";
}
