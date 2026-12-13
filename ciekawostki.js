// SMACZKI24h — redakcyjna baza ciekawostek, losowanie osobno dla każdego odwiedzającego.
(function(){
 const facts=[
  "Serce płetwala błękitnego jest tak duże, że człowiek mógłby przecisnąć się przez jego największe naczynia krwionośne.",
  "Ośmiornice mają trzy serca, a ich krew ma niebieskawy kolor.",
  "Na Wenus obrót planety wokół własnej osi trwa dłużej niż jej obieg wokół Słońca.",
  "Miód przechowywany w szczelnym naczyniu może zachować trwałość przez tysiące lat.",
  "Banany są jagodami w sensie botanicznym, natomiast truskawki nimi nie są.",
  "Rekiny pojawiły się na Ziemi wcześniej niż drzewa.",
  "Wieża Eiffla latem może być nieco wyższa z powodu rozszerzalności cieplnej metalu.",
  "Niektóre gatunki bambusa potrafią rosnąć niemal metr w ciągu doby.",
  "Motyle smakują pokarm za pomocą receptorów znajdujących się na stopach.",
  "Wombaty wytwarzają charakterystyczne, sześcienne odchody.",
  "Na Ziemi istnieją jeziora, których woda ma różowy kolor dzięki mikroorganizmom i wysokiemu zasoleniu.",
  "Największą pustynią świata jest Antarktyda, a nie Sahara.",
  "Ślady stóp astronautów na Księżycu mogą przetrwać bardzo długo, ponieważ nie ma tam wiatru ani deszczu.",
  "Niektóre żółwie potrafią pobierać tlen przez tkanki znajdujące się w okolicy kloaki.",
  "Kolibry potrafią zawisać w powietrzu i latać także do tyłu.",
  "Drzewo sekwoi olbrzymiej może żyć ponad trzy tysiące lat.",
  "Najgłębsze znane miejsce oceaniczne znajduje się w Rowie Mariańskim.",
  "Ślimaki mają tysiące mikroskopijnych zębów ułożonych na specjalnej tarce.",
  "Kruki potrafią rozpoznawać ludzkie twarze i zapamiętywać osoby.",
  "Niektóre rośliny mięsożerne wykorzystują liście w kształcie pułapek do chwytania owadów.",
  "Na Marsie znajduje się największy znany wulkan Układu Słonecznego – Olympus Mons.",
  "Saturn ma średnią gęstość mniejszą niż gęstość wody.",
  "Światło słoneczne potrzebuje około ośmiu minut, aby dotrzeć do Ziemi.",
  "Księżyc oddala się od Ziemi średnio o kilka centymetrów rocznie.",
  "Jedna doba na Merkurym trwa dłużej niż jego rok.",
  "Woda może wrzeć w temperaturze niższej niż 100°C, jeśli ciśnienie jest odpowiednio małe.",
  "Lód jest mniej gęsty od ciekłej wody, dlatego unosi się na jej powierzchni.",
  "Największym organem ludzkiego ciała jest skóra.",
  "Kości człowieka są żywą tkanką, która nieustannie ulega przebudowie.",
  "Rogówka oka nie ma własnych naczyń krwionośnych; tlen pobiera między innymi z powietrza.",
  "Każdy człowiek ma niepowtarzalny układ bruzd na języku, choć nie służy on do identyfikacji tak powszechnie jak odciski palców.",
  "Mruganie pomaga rozprowadzać film łzowy, który chroni i nawilża powierzchnię oka.",
  "Organizm człowieka zawiera więcej komórek bakteryjnych i innych mikroorganizmów niż dawniej sądzono, a ich proporcje zależą od osoby.",
  "DNA wszystkich ludzi jest do siebie w ogromnej większości podobne.",
  "Największą kością ludzkiego ciała jest kość udowa.",
  "U człowieka najmniejszą kością jest strzemiączko w uchu środkowym.",
  "Papier został wynaleziony w Chinach, a jego produkcja stopniowo rozprzestrzeniła się na inne regiony świata.",
  "Uniwersytet Oksfordzki istniał już w średniowieczu, zanim powstało imperium Azteków.",
  "Cleopatra żyła bliżej czasów lądowania człowieka na Księżycu niż budowy Wielkiej Piramidy w Gizie.",
  "Najstarsze znane zapisy pisma klinowego pochodzą z Mezopotamii.",
  "Pierwsza wiadomość e-mail została wysłana na początku lat 70. XX wieku.",
  "Pierwsza fotografia przedstawiająca trwały obraz powstała w XIX wieku i wymagała wielogodzinnego naświetlania.",
  "Biblioteka Aleksandryjska była jednym z najważniejszych ośrodków nauki starożytnego świata.",
  "Papierowe banknoty pojawiły się w Chinach wiele stuleci przed upowszechnieniem się ich w Europie.",
  "Na fladze Nepalu znajdują się dwa trójkątne proporce, a nie prostokąt.",
  "Język polski należy do zachodniosłowiańskiej grupy języków słowiańskich.",
  "Najdłuższa rzeka Europy to Wołga.",
  "Jezioro Bajkał jest najgłębszym jeziorem świata i zawiera znaczną część niezamarzniętej słodkiej wody powierzchniowej Ziemi.",
  "Islandia nie ma naturalnie występujących komarów w takim sensie jak większość krajów świata.",
  "Na pustyni Atakama w Chile znajdują się jedne z najsuchszych obszarów na Ziemi.",
  "Największą wyspą świata, jeśli nie liczyć kontynentów, jest Grenlandia.",
  "Antarktyda jest jedynym kontynentem bez stałej rdzennej ludności.",
  "Język migowy nie jest uniwersalny – różne kraje i społeczności mają własne języki migowe.",
  "Alfabet Braille’a umożliwia odczytywanie tekstu za pomocą wypukłych punktów.",
  "Fale dźwiękowe nie rozchodzą się w próżni, ponieważ potrzebują ośrodka materialnego.",
  "Diament i grafit składają się z węgla, ale różnią się ułożeniem atomów.",
  "Grafen to pojedyncza warstwa atomów węgla ułożonych w sześciokątną sieć.",
  "Stal nierdzewna zawdzięcza odporność na korozję między innymi zawartości chromu.",
  "Błyskawica może rozgrzać otaczające powietrze do temperatury wyższej niż powierzchnia Słońca.",
  "Magnes nie przyciąga wszystkich metali – na przykład miedź i aluminium nie są ferromagnetykami.",
  "Niektóre gatunki grzybów świecą w ciemności dzięki zjawisku bioluminescencji.",
  "Największym znanym organizmem pod względem powierzchni może być rozległa grzybnia opieńki w Oregonie.",
  "Drzewa mogą przekazywać sobie sygnały chemiczne i współdziałać z grzybami mikoryzowymi w glebie.",
  "Liście jesienią zmieniają barwę, gdy rozkłada się chlorofil i ujawniają się inne barwniki.",
  "Nie wszystkie kaktusy rosną na pustyniach; część gatunków żyje w wilgotnych lasach.",
  "Storczyki należą do jednej z największych rodzin roślin kwiatowych.",
  "Największym kwiatostanem świata jest kwiatostan palmy talipot, a pojedynczy kwiat raflezji olbrzymiej należy do największych kwiatów.",
  "Pingwiny cesarskie rozmnażają się podczas antarktycznej zimy.",
  "Nietoperze są jedynymi ssakami zdolnymi do aktywnego, długotrwałego lotu.",
  "Niektóre delfiny używają charakterystycznych sygnałów dźwiękowych przypominających indywidualne imiona.",
  "Żyrafy mają tyle samo kręgów szyjnych co człowiek – zwykle siedem.",
  "Koale mają odciski palców, które mogą przypominać ludzkie.",
  "Samce koników morskich noszą rozwijające się młode w specjalnej torbie lęgowej.",
  "Niektóre gatunki meduz nie mają mózgu, a mimo to reagują na bodźce z otoczenia.",
  "Mrówki nie mają płuc; wymiana gazowa zachodzi u nich przez system drobnych rurek.",
  "Pszczoły przekazują innym osobnikom informacje o położeniu pokarmu za pomocą tańca.",
  "Flamingi uzyskują różowe zabarwienie piór z barwników obecnych w pożywieniu.",
  "Strusie mają największe oczy spośród współczesnych ptaków lądowych.",
  "Największym zwierzęciem żyjącym obecnie na Ziemi jest płetwal błękitny.",
  "Największym współczesnym gryzoniem jest kapibara.",
  "Niektóre jaszczurki potrafią odrzucić ogon, aby odwrócić uwagę drapieżnika.",
  "Salamandra aksolotl potrafi regenerować utracone kończyny i niektóre tkanki.",
  "Ziemniaki pochodzą z obszaru Andów w Ameryce Południowej.",
  "Kakao było wykorzystywane przez cywilizacje Mezoameryki na długo przed pojawieniem się czekolady w Europie.",
  "Marchew nie zawsze była pomarańczowa – dawniej uprawiano także odmiany fioletowe, żółte i białe.",
  "Ananas jest złożonym owocostanem powstałym z wielu drobnych owoców.",
  "Orzeszki ziemne nie są prawdziwymi orzechami – należą do roślin strączkowych.",
  "Kawa pochodzi z roślin z rodzaju Coffea, a jej ziarna są w rzeczywistości nasionami owocu.",
  "Szafran pozyskuje się z wysuszonych znamion krokusa uprawnego.",
  "Popcorn pęka, ponieważ woda uwięziona wewnątrz ziarna zamienia się w parę i zwiększa ciśnienie.",
  "Chleb na zakwasie rośnie dzięki współpracy drożdży i bakterii kwasu mlekowego.",
  "Czekolada biała zawiera masło kakaowe, ale nie zawiera stałych cząstek kakao.",
  "Najdroższą przyprawą świata jest zwykle szafran, ponieważ zbiera się go ręcznie z delikatnych kwiatów."
];
 const root=document.getElementById("daily-curiosity");
 const output=document.getElementById("daily-curiosity-text");
 if(!root||!output||!facts.length)return;

 // Historia jest zapisywana osobno u każdego odwiedzającego.
 const HISTORY_KEY="smaczki24h-curiosity-history-v2";
 const LAST_KEY="smaczki24h-curiosity-last-v2";
 const readHistory=()=>{try{return JSON.parse(localStorage.getItem(HISTORY_KEY)||"[]")}catch(e){return []}};
 const saveHistory=a=>{try{localStorage.setItem(HISTORY_KEY,JSON.stringify(a.slice(-6000)))}catch(e){}};
 const seen=new Set(readHistory());
 let bag=[];
 let last=localStorage.getItem(LAST_KEY)||"";
 let remoteBusy=false;

 function refillBag(){
  bag=facts.map((_,i)=>i).filter(i=>!seen.has("local:"+i));
  // Po pokazaniu całej polskiej puli zaczyna się nowy cykl.
  if(!bag.length){facts.forEach((_,i)=>seen.delete("local:"+i));bag=facts.map((_,i)=>i)}
  for(let i=bag.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[bag[i],bag[j]]=[bag[j],bag[i]]}
 }
 function showLocalFact(){
  if(!bag.length)refillBag();
  let idx=bag.pop();
  if(facts.length>1&&"local:"+idx===last&&bag.length){bag.unshift(idx);idx=bag.pop()}
  const id="local:"+idx;
  seen.add(id);saveHistory([...seen]);last=id;
  try{localStorage.setItem(LAST_KEY,id)}catch(e){}
  output.textContent=facts[idx];
  root.setAttribute("aria-label","Ciekawostka: "+facts[idx]);
 }
 async function fetchFreshPolishFact(){
  if(remoteBusy)return false;
  remoteBusy=true;
  try{
   const url="https://pl.wikipedia.org/w/api.php?action=query&list=random&rnnamespace=0&rnlimit=1&prop=extracts&exintro=1&explaintext=1&format=json&origin=*";
   const response=await fetch(url,{headers:{"Accept":"application/json"}});
   if(!response.ok)throw new Error("Źródło niedostępne");
   const data=await response.json();
   const page=data?.query?.random?.[0];
   const title=page?.title;
   if(!title||seen.has("wiki:"+title))return false;
   const extract=String(page.extract||"").replace(/\s+/g," ").trim();
   const sentence=(extract.match(/^.*?[.!?](?=\s|$)/)||[])[0]||extract;
   if(sentence.length<55||sentence.length>360)return false;
   seen.add("wiki:"+title);saveHistory([...seen]);last="wiki:"+title;
   try{localStorage.setItem(LAST_KEY,last)}catch(e){}
   output.textContent=sentence;
   root.setAttribute("aria-label","Ciekawostka z Wikipedii: "+title);
   return true;
  }catch(e){return false}
  finally{remoteBusy=false}
 }
 async function showNext(){
  // Najpierw próbujemy znaleźć nowy polskojęzyczny temat, potem korzystamy z puli redakcyjnej.
  const got=await fetchFreshPolishFact();
  if(!got)showLocalFact();
 }
 showNext();
 window.setInterval(showNext,5*60*1000);
})();