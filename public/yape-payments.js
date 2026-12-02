// Payment references are private. Reporting a transfer never grants Premium.
export const paymentStatusLabel=status=>({pending:'En revisión',approved:'Aprobado · Premium activado',rejected:'No aprobado'}[status]||'Estado no disponible');
const node=(tag,cls,text)=>{const el=document.createElement(tag);if(cls)el.className=cls;if(text!==undefined)el.textContent=text;return el;};
let generation=0,adminGeneration=0,admin=false,loading=false,timer,owner=null;
const account=()=>window.TurismoAccount;
const premiumNotice='Tu cuenta ya tiene Premium. No necesitas realizar otro pago.';
const sameOwner=id=>!!id&&owner===id&&account()?.getState()?.user?.id===id;
const dateLabel=value=>/^\d{4}-\d{2}-\d{2}$/.test(value||'')?value.split('-').reverse().join('/'):'';
const api=(path,options)=>account().api(path,options);
function showError(el,error){el.textContent=error?.message||'No se pudo consultar el pago. Inténtalo nuevamente.';}

function paymentCard(item,{review=false,onReview}={}){
 const card=node('article','yape-record');card.append(node('strong','',paymentStatusLabel(item.status)),node('p','',`S/10.00 · Yape · ${dateLabel(item.paymentDate)}`),node('p','',`${item.payerName} · Operación ${item.operationNumber}`));
 if(item.reviewNote)card.append(node('p','yape-note',item.reviewNote));
 if(review&&item.status==='pending'){
  const actions=node('div','yape-review-actions');
  for(const [decision,label]of [['approve','Confirmar ingreso y activar Premium'],['reject','Rechazar registro']]){
   const button=node('button','payment-copy-button',label);button.type='button';button.addEventListener('click',()=>onReview(item,decision,button));actions.append(button);
  }card.append(actions);
 }return card;
}

async function refreshPayments(){
 const user=account()?.getState()?.user,gen=++generation,status=document.getElementById('yapeRegisterStatus'),list=document.getElementById('yapeOwnPayments'),form=document.getElementById('yapeRegisterForm'),login=document.getElementById('yapeLogin'),button=document.getElementById('yapeAdminOpen');
 if(!list)return;owner=user?.id||null;form.hidden=!user||account()?.isPremium();login.hidden=!!user;button.hidden=true;list.replaceChildren();admin=false;
 if(!user){status.textContent='Inicia sesión antes de registrar un pago para asociarlo a tu cuenta.';return;}
 if(account().isPremium())status.textContent=premiumNotice;
 try{
  const data=await api('/api/payments');if(gen!==generation||account()?.getState()?.user?.id!==user.id)return;
  admin=data.isAdmin===true;button.hidden=!admin;
  const records=Array.isArray(data.paymentRequests)?data.paymentRequests:[];records.forEach(item=>list.append(paymentCard(item)));
  status.textContent=account().isPremium()?premiumNotice:records.length?'Tus pagos registrados aparecen aquí.':'Después de pagar en Yape, registra aquí la operación para su revisión.';
  if(records.some(item=>item.status==='approved')&&!account().isPremium())await account().refresh();
 }catch(error){if(gen===generation&&sameOwner(user.id))showError(status,error);}
}

async function loadAdmin(){
 const userId=account()?.getState()?.user?.id,gen=++adminGeneration;
 if(!admin||!sameOwner(userId))return;
 const list=document.getElementById('yapeAdminList'),status=document.getElementById('yapeAdminStatus');list.replaceChildren();status.textContent='Consultando registros…';
 try{
  const data=await api('/api/payments/admin');if(gen!==adminGeneration||!admin||!sameOwner(userId))return;
  const records=Array.isArray(data.paymentRequests)?data.paymentRequests:[];let reviewing=false;
  const review=async(item,decision,button)=>{
   if(reviewing||gen!==adminGeneration||!admin||!sameOwner(userId)||item.status!=='pending')return;
   const message=decision==='approve'?`¿Confirmas que comprobaste en tu aplicación Yape un ingreso real de S/10.00, de ${item.payerName}, operación ${item.operationNumber}, el ${dateLabel(item.paymentDate)}? Al aprobarlo se activará Premium en su cuenta.`:`¿Rechazar el registro de la operación ${item.operationNumber}? No se activará Premium.`;
   if(!window.confirm(message))return;reviewing=true;const buttons=[...button.parentElement.children];buttons.forEach(el=>el.disabled=true);status.textContent='Guardando revisión…';
   try{await api(`/api/payments/${encodeURIComponent(item.id)}/review`,{method:'POST',body:JSON.stringify({decision})});if(!sameOwner(userId))return;await loadAdmin();await refreshPayments();if(sameOwner(userId))await account().refresh();}
   catch(error){if(sameOwner(userId))showError(status,error);}finally{reviewing=false;buttons.forEach(el=>el.disabled=false);}
  };
  records.forEach(item=>list.append(paymentCard(item,{review:true,onReview:review})));status.textContent=records.length?`${records.length} registros recientes. Comprueba cada ingreso en tu aplicación Yape antes de aprobarlo.`:'Todavía no hay pagos registrados.';
 }catch(error){if(gen===adminGeneration&&sameOwner(userId))showError(status,error);}
}

function init(){
 const panel=document.getElementById('paymentYapePanel');if(!panel)return;
 const qr=node('figure','yape-qr');const image=node('img');image.src='/assets/yape-lorena.png';image.alt='QR de Yape de Lorena Abigail Coca Ccorpa';image.width=845;image.height=1280;image.loading='lazy';
 const caption=node('figcaption','','Escanea el QR y verifica el nombre: Lorena Abigail Coca Ccorpa.');const download=node('a','','Descargar QR de Yape');download.href=image.src;download.download='Yape-Turismo-Satipo.png';qr.append(image,caption,download);panel.insertBefore(qr,panel.querySelector('.payment-yape-recipient'));
 const area=node('section','yape-register');area.innerHTML='<h3>Registra tu pago</h3><p>Tu referencia queda asociada a tu cuenta. Premium se activará después de comprobar el ingreso en Yape.</p><button id="yapeLogin" type="button" class="payment-copy-button">Iniciar sesión para registrar</button><form id="yapeRegisterForm" hidden><label>Nombre que aparece en el pago<input id="yapePayerName" maxlength="80" required autocomplete="name"></label><label>Número de operación<input id="yapeOperationNumber" minlength="6" maxlength="20" pattern="[0-9]{6,20}" inputmode="numeric" required autocomplete="off"></label><label>Fecha del pago<input id="yapePaymentDate" type="date" required></label><p>No escribas tu clave de Yape, códigos de autorización ni datos de tarjetas.</p><label class="yape-ack"><input id="yapePaidAck" type="checkbox" required> Confirmo que realicé el pago de S/10.00 al destinatario indicado.</label><button type="submit" class="payment-copy-button">Enviar pago a revisión</button></form><p id="yapeRegisterStatus" role="status" aria-live="polite"></p><button id="yapeRefresh" type="button" class="journey-button outlined">Actualizar estado</button><div id="yapeOwnPayments"></div>';
 panel.append(area);
 const adminButton=node('button','journey-button outlined','Revisar pagos de Yape');adminButton.id='yapeAdminOpen';adminButton.type='button';adminButton.hidden=true;document.getElementById('memberPanel').append(adminButton);
 const dialog=node('dialog','account-dialog yape-admin');dialog.id='yapeAdminDialog';dialog.setAttribute('aria-labelledby','yapeAdminTitle');dialog.innerHTML='<div class="account-dialog-head"><span class="tier-label">ADMINISTRACIÓN PRIVADA</span><button id="yapeAdminClose" class="close-round" type="button" aria-label="Cerrar revisión de pagos">×</button></div><h2 id="yapeAdminTitle">Revisión de pagos</h2><p>Compara el número de operación, fecha, importe y nombre con el ingreso recibido en tu aplicación Yape. Un registro enviado por una persona todavía no confirma el pago.</p><button id="yapeAdminRefresh" type="button" class="journey-button outlined">Actualizar registros</button><p id="yapeAdminStatus" role="status" aria-live="polite"></p><div id="yapeAdminList"></div>';document.body.append(dialog);
 const today=new Date().toLocaleDateString('sv-SE',{timeZone:'America/Lima'});document.getElementById('yapePaymentDate').value=today;document.getElementById('yapePaymentDate').max=today;
 document.getElementById('yapeLogin').onclick=()=>{document.getElementById('premiumModal').close();account()?.openAccount();};
 document.getElementById('yapeRefresh').onclick=refreshPayments;
 document.getElementById('yapeRegisterForm').addEventListener('submit',async event=>{
  event.preventDefault();if(loading)return;const user=account()?.getState()?.user;if(!user)return refreshPayments();const status=document.getElementById('yapeRegisterStatus');if(account().isPremium()){event.target.hidden=true;status.textContent=premiumNotice;return;}const button=event.target.querySelector('button[type=submit]');loading=true;button.disabled=true;status.textContent='Registrando tu referencia…';
  try{await api('/api/payments',{method:'POST',body:JSON.stringify({method:'yape',operationNumber:document.getElementById('yapeOperationNumber').value.trim(),payerName:document.getElementById('yapePayerName').value.trim(),paymentDate:document.getElementById('yapePaymentDate').value})});if(account()?.getState()?.user?.id!==user.id)return;event.target.reset();document.getElementById('yapePaymentDate').value=today;await refreshPayments();status.textContent='Pago registrado. Queda en revisión; recibirás Premium cuando se confirme el ingreso.';}
  catch(error){if(sameOwner(user.id))showError(status,error);}finally{loading=false;button.disabled=false;}
 });
 adminButton.onclick=()=>{if(!admin)return;document.getElementById('accountModal').close();dialog.showModal();void loadAdmin();};document.getElementById('yapeAdminClose').onclick=()=>dialog.close();document.getElementById('yapeAdminRefresh').onclick=loadAdmin;
 document.addEventListener('turismo:account',()=>{if(owner!==account()?.getState()?.user?.id){adminGeneration++;dialog.close();document.getElementById('yapeAdminList').replaceChildren();}void refreshPayments();});
 document.getElementById('premiumModal').addEventListener('close',()=>{clearInterval(timer);timer=null;});
 const observer=new MutationObserver(()=>{if(!document.getElementById('premiumModal').open)return;void refreshPayments();clearInterval(timer);timer=setInterval(()=>{if(!document.hidden&&account()?.getState()?.user)void refreshPayments();},20000);});observer.observe(document.getElementById('premiumModal'),{attributes:true,attributeFilter:['open']});
 void account()?.ready?.then(refreshPayments);
}
if(typeof window!=='undefined'&&typeof document!=='undefined'){if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();}
