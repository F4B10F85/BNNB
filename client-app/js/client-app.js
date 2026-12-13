const SERVICES = [
  {id:"manicure",name:"Manicure",description:"Cura delle unghie e trattamento estetico delle mani.",duration:45},
  {id:"semipermanente",name:"Semipermanente",description:"Colore brillante e risultato curato a lungo.",duration:60},
  {id:"ricostruzione",name:"Ricostruzione unghie",description:"Allungamento e definizione della forma desiderata.",duration:120},
  {id:"ritocco",name:"Ritocco gel",description:"Rinnovo e sistemazione della ricrescita.",duration:90},
  {id:"pedicure",name:"Pedicure",description:"Trattamento estetico dedicato alla cura dei piedi.",duration:60},
  {id:"mani-piedi",name:"Manicure + pedicure",description:"Un momento completo di cura per mani e piedi.",duration:105}
];

// Orari dimostrativi: la disponibilità reale sarà calcolata dal database condiviso.
const OPERATORS = [
  {id:"benedetta",name:"Benedetta",start:"09:00",end:"13:00",pmStart:"14:00",pmEnd:"18:00"},
  {id:"sara",name:"Sara",start:"09:00",end:"12:30",pmStart:"13:30",pmEnd:"17:00"}
];
const state = {step:1,service:null,date:null,time:null,customer:null,confirmed:[]};
const $ = id => document.getElementById(id);
const pad = n => String(n).padStart(2,"0");
const toMinutes = t => {const [h,m]=t.split(":").map(Number);return h*60+m};
const fromMinutes = n => `${pad(Math.floor(n/60))}:${pad(n%60)}`;
const dateKey = d => `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
const DEMO_BOOKINGS = (() => {
  const today = new Date(); today.setHours(0,0,0,0);
  const day = offset => { const d = new Date(today); d.setDate(d.getDate()+offset); return dateKey(d); };
  return [
    {date:day(2),operator:"benedetta",start:toMinutes("10:00"),duration:60},
    {date:day(2),operator:"sara",start:toMinutes("15:00"),duration:90},
    {date:day(4),operator:"benedetta",start:toMinutes("09:30"),duration:90},
    {date:day(6),operator:"sara",start:toMinutes("10:30"),duration:60}
  ];
})();
const fmtDate = d => new Intl.DateTimeFormat("it-IT",{weekday:"long",day:"numeric",month:"long"}).format(d);
const safe = s => String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));

function showPage(page){
  const isBooking = page === "booking";
  $("home-screen").classList.toggle("active", !isBooking);
  $("booking-screen").classList.toggle("active", isBooking);
  $("booking-screen").setAttribute("aria-hidden", String(!isBooking));
  window.scrollTo({top:0,behavior:"auto"});
}
function showStep(step){
  state.step=step;
  document.querySelectorAll(".booking-step").forEach(el=>el.classList.toggle("active",Number(el.dataset.step)===step));
  document.querySelectorAll("[data-step-indicator]").forEach(el=>el.classList.toggle("active",Number(el.dataset.stepIndicator)===Math.min(step,4)));
  if(step===2) renderDates();
  window.scrollTo({top:0,behavior:"smooth"});
}
function renderServices(){
  $("service-list").innerHTML=SERVICES.map(s=>`
    <button type="button" class="service-option ${state.service?.id===s.id?"selected":""}" data-service="${s.id}">
      <span class="duration">${s.duration} MIN</span><strong>${safe(s.name)}</strong><small>${safe(s.description)}</small>
    </button>`).join("");
  document.querySelectorAll("[data-service]").forEach(btn=>btn.addEventListener("click",()=>{
    state.service=SERVICES.find(s=>s.id===btn.dataset.service);
    state.date=null;state.time=null;renderServices();$("to-date").disabled=false;
  }));
}
function daySlots(date,service){
  const key=dateKey(date), slots=[];
  OPERATORS.forEach(op=>{
    [[op.start,op.end],[op.pmStart,op.pmEnd]].forEach(([start,end])=>{
      for(let m=toMinutes(start);m+service.duration<=toMinutes(end);m+=30){
        const finish=m+service.duration;
        const conflict=DEMO_BOOKINGS.concat(state.confirmed).some(b=>b.date===key&&b.operator===op.id&&m< b.start+b.duration&&finish>b.start);
        if(!conflict) slots.push({time:fromMinutes(m),operator:op.id,start:m});
      }
    });
  });
  const unique=new Map();
  slots.sort((a,b)=>a.start-b.start);
  slots.forEach(s=>{if(!unique.has(s.time))unique.set(s.time,s)});
  return [...unique.values()];
}
function renderDates(){
  const dates=[];
  const now=new Date();now.setHours(0,0,0,0);
  for(let i=1;i<=21;i++){const d=new Date(now);d.setDate(d.getDate()+i);if(d.getDay()!==0)dates.push(d);}
  const available=dates.filter(d=>daySlots(d,state.service).length);
  $("date-list").innerHTML=available.length?available.map(d=>`
    <button class="date-option ${state.date&&dateKey(state.date)===dateKey(d)?"selected":""}" data-date="${dateKey(d)}">
      <span class="day-name">${new Intl.DateTimeFormat("it-IT",{weekday:"short"}).format(d)}</span>
      <span class="day-number">${d.getDate()}</span>
      <span class="month-name">${new Intl.DateTimeFormat("it-IT",{month:"short"}).format(d)}</span>
    </button>`).join(""):`<p class="empty-note">Non ci sono date disponibili nel periodo dimostrativo.</p>`;
  document.querySelectorAll("[data-date]").forEach(btn=>btn.addEventListener("click",()=>{
    state.date=new Date(`${btn.dataset.date}T12:00:00`);state.time=null;
    renderDates();renderSlots();$("to-customer").disabled=true;
  }));
  if(state.date)renderSlots();
}
function renderSlots(){
  const slots=daySlots(state.date,state.service);
  $("slot-list").innerHTML=slots.length?slots.map(s=>`
    <button class="slot-option ${state.time===s.time?"selected":""}" data-time="${s.time}">${s.time}</button>`).join(""):`<p class="empty-note">Nessun orario disponibile per questa giornata.</p>`;
  document.querySelectorAll("[data-time]").forEach(btn=>btn.addEventListener("click",()=>{
    state.time=btn.dataset.time;renderSlots();$("to-customer").disabled=false;
  }));
}
function summaryMarkup(){
  const d=state.date;
  return `<div class="summary-item"><small>TRATTAMENTO</small><strong>${safe(state.service.name)}</strong></div>
  <div class="summary-item"><small>DURATA</small><strong>${state.service.duration} minuti</strong></div>
  <div class="summary-item"><small>GIORNO</small><strong>${safe(fmtDate(d))}</strong></div>
  <div class="summary-item"><small>ORARIO</small><strong>${safe(state.time)}</strong></div>
  <div class="summary-item full"><small>CLIENTE</small><strong>${safe(state.customer.firstName)} ${safe(state.customer.lastName)} · ${safe(state.customer.phone)}</strong></div>`;
}
function toast(message){const el=$("toast");el.textContent=message;el.classList.add("show");setTimeout(()=>el.classList.remove("show"),2400)}
$("start-booking").addEventListener("click",()=>{
  showPage("booking");
  showStep(state.step || 1);
});
$("back-home").addEventListener("click",()=>showPage("home"));
$("booking-brand-home").addEventListener("click",event=>{
  event.preventDefault();
  showPage("home");
});
$("to-date").addEventListener("click",()=>showStep(2));
$("to-customer").addEventListener("click",()=>showStep(3));
document.querySelectorAll("[data-back]").forEach(b=>b.addEventListener("click",()=>showStep(Number(b.dataset.back))));
$("customer-form").addEventListener("submit",e=>{
  e.preventDefault();const fd=new FormData(e.currentTarget);
  state.customer={firstName:String(fd.get("firstName")).trim(),lastName:String(fd.get("lastName")).trim(),phone:String(fd.get("phone")).trim()};
  if(!state.customer.firstName||!state.customer.lastName||state.customer.phone.replace(/\D/g,"").length<6){toast("Controlla i dati inseriti, soprattutto il numero di telefono.");return;}
  $("booking-summary").innerHTML=summaryMarkup();showStep(4);
});
$("confirm-booking").addEventListener("click",()=>{
  // Assegnazione interna dimostrativa: la cliente non sceglie l'operatrice.
  const date=dateKey(state.date),start=toMinutes(state.time),end=start+state.service.duration;
  const eligible=OPERATORS.filter(op=>{
    const inShift=[[op.start,op.end],[op.pmStart,op.pmEnd]].some(([a,b])=>start>=toMinutes(a)&&end<=toMinutes(b));
    const conflict=DEMO_BOOKINGS.concat(state.confirmed).some(b=>b.date===date&&b.operator===op.id&&start<b.start+b.duration&&end>b.start);
    return inShift&&!conflict;
  });
  if(!eligible.length){toast("Questo orario non è più disponibile. Scegli un altro orario.");showStep(2);return;}
  const operator=eligible.sort((a,b)=>state.confirmed.filter(x=>x.operator===a.id).length-state.confirmed.filter(x=>x.operator===b.id).length)[0];
  state.confirmed.push({date,operator:operator.id,start,duration:state.service.duration});
  $("success-name").textContent=`${state.customer.firstName}, ti aspettiamo!`;
  $("success-summary").innerHTML=summaryMarkup();
  showStep(5);
});
$("new-booking").addEventListener("click",()=>{
  state.step=1;state.service=null;state.date=null;state.time=null;state.customer=null;
  $("customer-form").reset();$("to-date").disabled=true;$("to-customer").disabled=true;
  renderServices();showStep(1);showPage("home");
});
renderServices();
showPage("home");
