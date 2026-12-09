const publicCounterClient=window.supabase?.createClient("https://ocmgnflwxkykqsaoexrw.supabase.co","sb_publishable_lMhqr6aGQSElQ2VYABkX5A_mXTi1Zkf");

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
   '<div class="comment-actions">'+
    '<button class="comment-toggle" type="button" aria-expanded="false"><span aria-hidden="true">💬</span> KOMENTARZ DO SMACZKA</button>'+
    '<button class="comments-view-toggle" type="button" aria-expanded="false"><span aria-hidden="true">▤</span> WYŚWIETL KOMENTARZE</button>'+
   '</div>'+
   '<div class="rating-actions">'+
    '<button class="like-button" type="button" aria-label="Polub ten Smaczek" title="Podoba mi się"><span class="like-heart" aria-hidden="true">♥</span><span class="like-count" aria-live="polite">…</span></button>'+
    '<button class="dislike-button" type="button" aria-label="Jestem niezadowolony z tego Smaczka" title="Nie podoba mi się"><span class="axe-icon" aria-hidden="true">🪓</span><span class="dislike-count" aria-live="polite">…</span></button>'+
    '<span class="public-view-badge" title="Liczba wyświetleń" aria-label="Liczba wyświetleń"><svg class="public-view-eye" viewBox="0 0 24 24" aria-hidden="true"><path d="M2.2 12s3.5-6.2 9.8-6.2 9.8 6.2 9.8 6.2-3.5 6.2-9.8 6.2S2.2 12 2.2 12Z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/><circle cx="12" cy="12" r="3.1" fill="none" stroke="currentColor" stroke-width="1.7"/></svg><span class="public-view-count" aria-live="polite">0</span></span>'+
   '</div>'+
  '</div>'+
  '<p class="reaction-required" role="status" hidden>Aby zobaczyć kolejny zaplanowany Smaczek, wybierz serce albo siekierę.</p>'+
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
  const axeButton=container.querySelector(".dislike-button");
  const axeCount=container.querySelector(".dislike-count");
  const requiredNotice=container.querySelector(".reaction-required");
  const [likes,mine,comments,dislikes,mineReaction]=await Promise.all([
   engagementClient.from("artwork_likes").select("id",{count:"exact",head:true}).eq("artwork_id",artworkId),
   engagementClient.from("artwork_likes").select("id").eq("artwork_id",artworkId).eq("visitor_id",visitorId).maybeSingle(),
   engagementClient.from("artwork_comments").select("id,author_name,comment,created_at").eq("artwork_id",artworkId).order("created_at",{ascending:false}).limit(30),
   engagementClient.from("artwork_reactions").select("reaction",{count:"exact",head:true}).eq("artwork_id",artworkId).eq("reaction","dislike"),
   engagementClient.from("artwork_reactions").select("reaction").eq("artwork_id",artworkId).eq("visitor_id",visitorId).maybeSingle()
  ]);
  if(likes.error)throw likes.error;
  if(likeCount)likeCount.textContent=String(likes.count??0);
  if(likeButton)likeButton.dataset.alreadyLiked=mine.data?"true":"false";
  if(dislikes.error)throw dislikes.error;
  if(axeCount)axeCount.textContent=String(dislikes.count??0);
  if(mineReaction.error)throw mineReaction.error;
  if(mineReaction.data){
   const selected=mineReaction.data.reaction;
   if(likeButton){likeButton.disabled=true;likeButton.classList.toggle("is-liked",selected==="like");likeButton.classList.toggle("is-unselected",selected!=="like");}
   if(axeButton){axeButton.disabled=true;axeButton.classList.toggle("is-disliked",selected==="dislike");axeButton.classList.toggle("is-unselected",selected!=="dislike");}
  }
  if(requiredNotice)requiredNotice.hidden=container.dataset.requiresReaction!=="true";
  if(comments.error)throw comments.error;
  if(list)list.innerHTML=(comments.data||[]).map(c=>'<article class="comment-item"><strong>'+esc(c.author_name)+'</strong><p>'+esc(c.comment)+'</p><time>'+dateText(c.created_at)+'</time></article>').join("")||'<p class="no-comments">Jeszcze nie ma komentarzy. Dodaj pierwszy!</p>';
 }catch(error){console.warn("Nie udało się wczytać polubień lub komentarzy:",error);if(likeCount)likeCount.textContent="—";if(list)list.innerHTML='<p class="no-comments">Nie udało się wczytać komentarzy.</p>';}
}
document.addEventListener("click",async event=>{
 const rating=event.target.closest(".like-button,.dislike-button");
 if(rating){
  const box=rating.closest(".art-engagement");if(!box||rating.disabled||!engagementClient)return;
  const reaction=rating.classList.contains("dislike-button")?"dislike":"like";
  const likeButton=box.querySelector(".like-button"),axeButton=box.querySelector(".dislike-button");
  likeButton.disabled=true;axeButton.disabled=true;
  rating.classList.add("rating-pending");
  const {data,error}=await engagementClient.rpc("record_artwork_reaction",{
   p_artwork_id:box.dataset.artworkId,p_visitor_id:getVisitorId(),p_reaction:reaction
  });
  rating.classList.remove("rating-pending");
  if(error||!data){
   likeButton.disabled=false;axeButton.disabled=false;
   console.warn("Nie udało się zapisać oceny:",error);return;
  }
  if(reaction==="like"){
   if(likeButton.dataset.alreadyLiked!=="true"){
    const {error:likeError}=await engagementClient.from("artwork_likes").insert({artwork_id:box.dataset.artworkId,visitor_id:getVisitorId()});
    if(!likeError){
     const count=box.querySelector(".like-count");
     if(count)count.textContent=String((Number(count.textContent)||0)+1);
    }
   }
   likeButton.classList.add("is-liked");
   axeButton.classList.add("is-unselected");
  }else{
   axeButton.classList.add("is-disliked");
   likeButton.classList.add("is-unselected");
   const count=box.querySelector(".dislike-count");
   if(count)count.textContent=String((Number(count.textContent)||0)+1);
  }
  box.querySelector(".reaction-required")?.setAttribute("hidden","");
  if(box.dataset.requiresReaction==="true"){
   box.dataset.requiresReaction="false";
   await loadGallery();
  }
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
  let result;
  if(img.dataset.ownerView==="true"||img.dataset.publicViewRecorded==="true"){
   result=await publicCounterClient.rpc("get_public_artwork_views",{p_artwork_id:id});
  }else{
   result=await publicCounterClient.rpc("record_public_artwork_view",{p_artwork_id:id});
   if(!result.error)img.dataset.publicViewRecorded="true";
   else{
    console.warn("Nie udało się zwiększyć licznika wyświetleń:",result.error);
    result=await publicCounterClient.rpc("get_public_artwork_views",{p_artwork_id:id});
   }
  }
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
 const publishedAt=new Date(img.dataset.publishAt||"").getTime();
 if(!Number.isFinite(publishedAt))return;
 const age=Date.now()-publishedAt;
 const grayscale=age>=24*60*60*1000;
 const blurred=age>=25*60*60*1000;
 wrapper.classList.toggle("is-age-grayscale",grayscale);
 wrapper.classList.toggle("is-age-blurred",blurred);
 let notice=wrapper.querySelector(".age-publication-overlay");
 if(!blurred){notice?.remove();return;}
 if(!notice){
  notice=document.createElement("div");
  notice.className="age-publication-overlay";
  notice.setAttribute("role","status");
  wrapper.appendChild(notice);
 }
 notice.replaceChildren();
 const heading=document.createElement("strong");
 heading.textContent="NASTĘPNY SMACZEK";
 const detail=document.createElement("span");
 if(upcomingPublicationAt&&upcomingPublicationAt>Date.now()){
  detail.textContent=dateText(upcomingPublicationAt);
 }else{
  heading.textContent="KOLEJNY SMACZEK";
  detail.textContent="Data publikacji nie została jeszcze podana.";
 }
 notice.append(heading,detail);
}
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
 const applyViewStage=(viewCount)=>{
  if(!img.isConnected)return;
  if(viewCount>=4)wrapper.classList.add("is-ip-grayscale");
  if(viewCount>=5){
   wrapper.classList.add("is-torn");
  }
 };
 try{
  const response=await fetch("https://ocmgnflwxkykqsaoexrw.supabase.co/functions/v1/smaczki-ip-view",{
   method:"POST",
   headers:{"Content-Type":"application/json","apikey":"sb_publishable_lMhqr6aGQSElQ2VYABkX5A_mXTi1Zkf"},
   body:JSON.stringify({artworkId:img.dataset.artworkId})
  });
  if(!response.ok)throw new Error("Nie udało się policzyć wyświetlenia obrazka");
  const result=await response.json();
  const isOwner=result.isOwner===true;
  const viewCount=Number(result.viewCount);
  if(!isOwner&&(!Number.isInteger(viewCount)||viewCount<1))throw new Error("Nieprawidłowy licznik wyświetleń");
  if(isOwner)img.dataset.ownerView="true";
  else applyViewStage(viewCount);
  localStorage.setItem("smaczki24h-last-seen-artwork",img.dataset.artworkId);
  img.style.visibility="visible";
  updateArtworkAgeState(img);
  // Rejestruj odsłonę w liczniku oka w tym samym momencie co odsłonę IP,
  // niezależnie od tego, czy przeglądarka zdążyła już pobrać obraz (lazy loading).
  await updatePublicViewCounter(img);
  const onImageReady=()=>{if(isOwner||viewCount<6)startChillMusic();cacheArtworkImage(img);};
  if(img.complete&&img.naturalWidth)onImageReady();
  else img.addEventListener("load",onImageReady,{once:true});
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
let administratorStatus=null;

async function isAdministrator(artworkId){
 if(administratorStatus!==null)return administratorStatus;
 try{
  const response=await fetch("https://ocmgnflwxkykqsaoexrw.supabase.co/functions/v1/smaczki-ip-view",{
   method:"POST",
   headers:{"Content-Type":"application/json","apikey":"sb_publishable_lMhqr6aGQSElQ2VYABkX5A_mXTi1Zkf"},
   body:JSON.stringify({artworkId})
  });
  if(!response.ok)return false;
  const result=await response.json();
  administratorStatus=result.isOwner===true;
  return administratorStatus;
 }catch(error){console.warn("Nie udało się rozpoznać administratora:",error);return false;}
}
let countdownTimer=null,refreshTimer=null;
async function loadGallery(){
 const gallery=document.getElementById("gallery");
 try{
  const response=await fetch("gallery.json?v="+Date.now(),{cache:"no-store"});
  if(!response.ok)throw new Error("Nie udało się pobrać galerii");
  const payload=await response.json();await render(payload.artworks||[]);
 }catch(error){console.error(error);gallery.innerHTML='<div class="empty-state">Nie udało się wczytać galerii. Spróbuj ponownie później.</div>';}
}
async function render(artworks){
 const now=Date.now(),upcoming=artworks.filter(a=>new Date(a.publish_at).getTime()>now).sort((a,b)=>new Date(a.publish_at)-new Date(b.publish_at))[0]||null;
 upcomingPublicationAt=upcoming?new Date(upcoming.publish_at).getTime():null;
 const live=artworks.filter(a=>new Date(a.publish_at).getTime()<=now).sort((a,b)=>new Date(b.publish_at)-new Date(a.publish_at));
 const current=live[0]||null;
 let a=current,requiresReaction=false;
 const lastSeenId=localStorage.getItem("smaczki24h-last-seen-artwork");
 const adminView=current?await isAdministrator(current.id):false;
 if(current&&!adminView&&lastSeenId&&lastSeenId!==String(current.id)&&engagementClient){
  const previous=live.find(item=>String(item.id)===lastSeenId);
  if(previous){
   const {data,error}=await engagementClient.from("artwork_reactions").select("reaction")
    .eq("artwork_id",lastSeenId).eq("visitor_id",getVisitorId()).maybeSingle();
   if(error||!data){a=previous;requiresReaction=true;}
  }else{
   const cached=await getCachedArtwork(lastSeenId);
   if(cached){a=cached;requiresReaction=true;}
   else localStorage.removeItem("smaczki24h-last-seen-artwork");
  }
 }
 if(countdownTimer)clearInterval(countdownTimer);
 document.getElementById("next-title").innerHTML='<span class="headline-line">Następny SMACZEK</span><span class="headline-line">wkrótce</span>';
 const upcomingTitleBox=document.getElementById("upcoming-artwork-title");const upcomingTitle=String(upcoming?.description||"").trim();if(upcomingTitleBox){upcomingTitleBox.hidden=false;const titleValue=document.getElementById("upcoming-artwork-title-value");if(titleValue){titleValue.textContent=upcomingTitle||"TYTUŁ WKRÓTCE";titleValue.hidden=false;}}
 const nextDetail=document.getElementById("next-detail");const publishDate=upcoming?dateText(upcoming.publish_at):"";nextDetail.textContent="";if(publishDate){nextDetail.innerHTML=Array.from(publishDate).map((character,index)=>/\\d/.test(character)?`<span class="publish-date-digit" style="--digit-index:${index}">${character}</span>`:character).join("");}else{nextDetail.textContent=current?"NASTĘPNY SMACZEK WKRÓTCE...":"NASTĘPNY SMACZEK WKRÓTCE...";}nextDetail.dataset.current=publishDate;
 document.getElementById("next-date").hidden=!upcoming;
 if(!upcoming)updateRepeatNotice();
 if(upcoming){const tick=()=>{const left=new Date(upcoming.publish_at)-Date.now();if(left<=0){clearInterval(countdownTimer);document.getElementById("next-date").innerHTML="Publikacja właśnie trwa…";loadGallery();return;}const second=Math.floor(left/1000);if(lastCountdownSecond!==second){lastCountdownSecond=second;}document.getElementById("next-date").innerHTML=countdownMarkup(left);updateRepeatNotice();};tick();countdownTimer=setInterval(tick,1000);}
 if(a&&!requiresReaction){
  localStorage.setItem("smaczki24h-last-seen-artwork-data",JSON.stringify({
   id:a.id,title:a.title||"",description:a.description||"",publish_at:a.publish_at,views:Number(a.views)||0
  }));
 }
 const galleryRoot=document.getElementById("gallery");
 // Nie przebudowuj DOM, jeśli nadal jest ten sam obraz i ten sam stan blokady.
 const existingImage=galleryRoot.querySelector(".public-art-photo");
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


// Zgoda przeglądarki oraz rejestracja rzeczywistej subskrypcji Web Push.
const SMACZKI_PUSH_PUBLIC_KEY = "BMY3qoEFdATg-fRx9__sG_wzz2VKVfyvSWMs6e0aFN6igEJEhywWkzcKOBRP9iw_P9FdeYgRlF745eIans05rxc";
const SMACZKI_PUSH_ENDPOINT = "https://ocmgnflwxkykqsaoexrw.supabase.co/functions/v1/smaczki-push";

function smaczkiBase64UrlToBytes(base64String) {
 const padding = "=".repeat((4 - base64String.length % 4) % 4);
 const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
 const raw = atob(base64);
 return Uint8Array.from([...raw].map(char => char.charCodeAt(0)));
}

async function saveSmaczkiPushSubscription(subscription, action = "subscribe") {
 const response = await fetch(SMACZKI_PUSH_ENDPOINT, {
  method: "POST",
  headers: { "Content-Type": "application/json", "apikey": "sb_publishable_lMhqr6aGQSElQ2VYABkX5A_mXTi1Zkf" },
  body: JSON.stringify({ action, subscription: subscription.toJSON ? subscription.toJSON() : subscription })
 });
 if (!response.ok) {
  const result = await response.json().catch(() => ({}));
  throw new Error(result.error || "Nie udało się zapisać subskrypcji.");
 }
 return response.json();
}

async function enableSmaczkiPush() {
 if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
  throw new Error("Ta przeglądarka nie obsługuje powiadomień Push.");
 }
 const registration = await navigator.serviceWorker.register("./service-worker.js?v=20261209-push-1", { scope: "./" });
 await navigator.serviceWorker.ready;
 let subscription = await registration.pushManager.getSubscription();
 if (!subscription) {
  subscription = await registration.pushManager.subscribe({
   userVisibleOnly: true,
   applicationServerKey: smaczkiBase64UrlToBytes(SMACZKI_PUSH_PUBLIC_KEY)
  });
 }
 await saveSmaczkiPushSubscription(subscription, "subscribe");
 return subscription;
}

function setupSmaczkiNotificationConsent(){
 const button=document.getElementById("notification-opt-in");
 if(!button)return;
 const status=document.getElementById("notification-opt-in-status");
 const label=button.querySelector("span:last-child");
 const showStatus=(message)=>{if(status)status.textContent=message;};
 const showState=()=>{
  if(!("Notification" in window)){
   button.disabled=true;label.textContent="POWIADOMIENIA NIEDOSTĘPNE";
   showStatus("Ta przeglądarka nie obsługuje powiadomień.");
   return;
  }
  if(Notification.permission==="granted"){
   label.textContent="POWIADOMIENIA WŁĄCZONE";
  }else if(Notification.permission==="denied"){
   label.textContent="POWIADOMIENIA ZABLOKOWANE";
   showStatus("Zmienisz zgodę w ustawieniach witryny w przeglądarce.");
  }
 };
 showState();
 button.addEventListener("click",async()=>{
  if(!("Notification" in window)){
   showStatus("Twoja przeglądarka nie obsługuje powiadomień.");
   return;
  }
  if(!window.isSecureContext){
   showStatus("Powiadomienia wymagają bezpiecznego połączenia HTTPS.");
   return;
  }
  if(Notification.permission==="denied"){
   showStatus("Przeglądarka wcześniej zablokowała zgodę. Odblokuj powiadomienia w ustawieniach witryny.");
   return;
  }
  button.disabled=true;
  try{
   let permission=Notification.permission;
   if(permission!=="granted"){
    showStatus("Oczekiwanie na Twoją decyzję w oknie przeglądarki…");
    permission=await Notification.requestPermission();
   }
   if(permission!=="granted"){
    label.textContent="POWIADOMIENIA NIEAKTYWNE";
    showStatus("Nie udzielono zgody na powiadomienia.");
    return;
   }
   showStatus("Rejestrowanie powiadomień na tym urządzeniu…");
   await enableSmaczkiPush();
   label.textContent="POWIADOMIENIA WŁĄCZONE";
   showStatus("Subskrypcja tego urządzenia została zapisana. Kończymy konfigurację wysyłania nowych Smaczków.");
  }catch(error){
   console.warn("Nie udało się uruchomić powiadomień Push:",error);
   showStatus(error.message || "Nie udało się włączyć powiadomień. Spróbuj ponownie.");
  }finally{
   button.disabled=false;
   showState();
  }
 });
}
setupSmaczkiNotificationConsent();
