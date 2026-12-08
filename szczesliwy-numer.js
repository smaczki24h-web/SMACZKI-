/* SZCZĘŚLIWY NUMER: jeden wspólny wynik dla wszystkich odwiedzających, zmieniany o północy czasu polskiego. */
(function(){
  const output=document.getElementById('daily-lucky-value');
  if(!output)return;
  const formatter=new Intl.DateTimeFormat('en-CA',{
    timeZone:'Europe/Warsaw',year:'numeric',month:'2-digit',day:'2-digit'
  });
  function numberForToday(){
    const parts=formatter.formatToParts(new Date());
    const date=parts.filter(p=>p.type==='year'||p.type==='month'||p.type==='day')
      .map(p=>p.value).join('-');
    let seed=2166136261;
    for(let i=0;i<date.length;i++){
      seed^=date.charCodeAt(i);
      seed=Math.imul(seed,16777619);
    }
    seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;
    return (seed>>>0)%49+1;
  }
  let shown='';
  function refresh(){
    const next=String(numberForToday());
    if(next!==shown){
      shown=next;
      output.textContent=next;
      output.parentElement.setAttribute('aria-label','Szczęśliwy numer dnia: '+next);
    }
  }
  refresh();
  window.setInterval(refresh,10000);
})();