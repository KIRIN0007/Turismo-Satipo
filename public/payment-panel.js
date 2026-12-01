// Presentation and an entirely local card demonstration. No payment requests,
// card collection, persistence, or account entitlement changes belong here.
export const DEMO_CARD_NUMBER='4000000000009995';
export const DEMO_CARD_RESULT='Simulación: fondos insuficientes. Pago por realizar: S/10.00. No se realizó ningún cargo.';
const BCRP_SOURCE='https://estadisticas.bcrp.gob.pe/estadisticas/series/diarias/PD04640PD/html';
const DEMO_HOLDERS=['Viajera de prueba','Explorador demo'];
const DEFAULT_ESTIMATE={amount:2.89,rate:3.465,asOf:'2026-11-27',source:BCRP_SOURCE};

export function paymentPresentation(options={}){
 const estimate=options?.usdEstimate||{},validDate=/^\d{4}-\d{2}-\d{2}$/.test(estimate.asOf||'')&&!Number.isNaN(Date.parse(estimate.asOf));
 const usd=Number.isFinite(estimate.amount)&&estimate.amount>0&&Number.isFinite(estimate.rate)&&estimate.rate>0&&validDate?estimate:DEFAULT_ESTIMATE;
 const [year,month,day]=usd.asOf.split('-');
 // The current offer is S/10 in PEN. USD is dated information, not a charge
 // currency, and a payment option can never set an account's Premium flag.
 return {price:'S/10.00',usd:`US$ ${usd.amount.toFixed(2)}`,rate:usd.rate.toFixed(3),date:`${day}/${month}/${year}`,source:BCRP_SOURCE,yapeNumber:'995451667',status:'Pago por realizar'};
}

export function simulateCardDemo(values={}){
 const allowed=['holder','expiry','cvc'];
 if(Object.keys(values).some(key=>!allowed.includes(key))||!DEMO_HOLDERS.includes(values.holder)||values.expiry!=='12/30'||values.cvc!=='123')return {status:'invalid',message:'Usa únicamente los datos de prueba prefijados. Esta demostración no admite datos reales.'};
 return {status:'insufficient-funds',message:DEMO_CARD_RESULT};
}

let selectedMethod='card',currentOptions={},bound=false;
const element=id=>typeof document==='undefined'?null:document.getElementById(id);
function selectMethod(method,{focus=false}={}){
 const panel=element('premiumPaymentPanel');if(!panel||!['card','yape','plin'].includes(method))return false;
 selectedMethod=method;
 panel.querySelectorAll('[data-payment]').forEach(button=>{
  const active=button.dataset.payment===method;button.setAttribute('aria-selected',String(active));button.tabIndex=active?0:-1;if(active&&focus)button.focus();
 });
 panel.querySelectorAll('[data-payment-panel]').forEach(section=>section.hidden=section.dataset.paymentPanel!==method);
 return true;
}

export function render(options={}){
 currentOptions=options||{};const panel=element('premiumPaymentPanel');if(!panel)return false;
 const view=paymentPresentation(currentOptions);
 element('paymentPrice').textContent=view.price;element('paymentUsd').textContent=`≈ ${view.usd} de referencia`;
 element('paymentExchangeDate').textContent=view.date;element('paymentExchangeRate').textContent=view.rate;
 element('paymentExchangeSource').href=view.source;element('paymentYapeNumber').textContent=view.yapeNumber;
 element('premiumPaymentStatus').textContent=`${view.status} · ${view.price}`;
 selectMethod(selectedMethod);return true;
}

export function reset(){
 selectedMethod='card';const form=element('paymentDemoForm');if(form)form.reset();
 const result=element('paymentDemoResult');if(result){result.textContent='';result.hidden=true;result.removeAttribute('data-result');}
 const copyStatus=element('paymentCopyStatus');if(copyStatus)copyStatus.textContent='';
 return render(currentOptions);
}

function bind(){
 const panel=element('premiumPaymentPanel');if(!panel||bound)return;bound=true;
 panel.addEventListener('click',event=>{const button=event.target.closest('button[data-payment]');if(button&&panel.contains(button))selectMethod(button.dataset.payment);});
 panel.querySelector('[role="tablist"]').addEventListener('keydown',event=>{
  const buttons=[...panel.querySelectorAll('[data-payment]')],index=buttons.indexOf(event.target);if(index<0)return;
  let next;if(event.key==='ArrowRight')next=(index+1)%buttons.length;else if(event.key==='ArrowLeft')next=(index+buttons.length-1)%buttons.length;else if(event.key==='Home')next=0;else if(event.key==='End')next=buttons.length-1;else return;
  event.preventDefault();selectMethod(buttons[next].dataset.payment,{focus:true});
 });
 element('paymentDemoForm').addEventListener('submit',event=>{
  event.preventDefault();
  // PAN is never read. Name choices, expiry and CVC are restricted fixtures;
  // the form also uses method=dialog, so it cannot submit to a server.
  const result=simulateCardDemo({holder:element('paymentDemoHolder').value,expiry:element('paymentDemoExpiry').value,cvc:element('paymentDemoCvc').value});
  const status=element('paymentDemoResult');status.textContent=result.message;status.dataset.result=result.status;status.hidden=false;
 });
 element('paymentCopyYape').addEventListener('click',async()=>{
  const status=element('paymentCopyStatus');
  try{if(!navigator.clipboard?.writeText)throw Error();await navigator.clipboard.writeText('995451667');status.textContent='Número de Yape copiado.';}catch{status.textContent='Selecciona y copia el número 995451667.';}
 });
 element('premiumModal').addEventListener('close',reset);
 render(window.TurismoPaymentOptions||{});
}

if(typeof window!=='undefined'&&typeof document!=='undefined'){
 window.TurismoPayments={render,reset};
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',bind,{once:true});else bind();
}
