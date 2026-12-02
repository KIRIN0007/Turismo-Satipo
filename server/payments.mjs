// The caller validates Supabase Auth and Origin before invoking this adapter.
// callService(name, args) executes a fixed RPC using the server's service role.
const UUID=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
const STATES=new Set(['pending','approved','rejected']);
export class PaymentError extends Error {constructor(status,message){super(message);this.status=status;}}
const fail=(status,message)=>{throw new PaymentError(status,message);};
const plain=value=>value&&typeof value==='object'&&!Array.isArray(value);
const cleanText=(value,max,label)=>{if(typeof value!=='string'||value.length>max||/[\u0000-\u001f\u007f]/.test(value))fail(400,`${label} no es válido.`);return value.trim();};
const strictBody=(body,allowed)=>{if(!plain(body)||Object.keys(body).some(key=>!allowed.includes(key)))fail(400,'La solicitud de pago contiene datos no permitidos.');};
function createBody(body,now){
 strictBody(body,['method','operationNumber','payerName','paymentDate']);
 if(body.method!=='yape')fail(400,'Por ahora registra tu pago con Yape.');
 const operationNumber=cleanText(body.operationNumber,20,'El número de operación');
 if(!/^\d{6,20}$/.test(operationNumber))fail(400,'Ingresa el número de operación de Yape, de 6 a 20 dígitos.');
 const payerName=cleanText(body.payerName,80,'El nombre del remitente');if(payerName.length<2)fail(400,'Escribe el nombre de quien realizó el pago.');
 const paymentDate=body.paymentDate;
 if(typeof paymentDate!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(paymentDate))fail(400,'Selecciona una fecha válida para el pago.');
 const value=Date.parse(paymentDate+'T12:00:00Z');
 const today=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Lima',year:'numeric',month:'2-digit',day:'2-digit'}).format(now());
 if(!Number.isFinite(value)||new Date(value).toISOString().slice(0,10)!==paymentDate||paymentDate<'2000-01-01'||paymentDate>today)fail(400,'La fecha del pago debe existir y no puede estar en el futuro.');
 return {p_method:'yape',p_operation_number:operationNumber,p_payer_name:payerName,p_payment_date:paymentDate,p_amount_cents:1000,p_currency:'PEN'};
}
function requestRow(value){
 if(!plain(value)||!UUID.test(value.id)||!UUID.test(value.userId)||value.method!=='yape'||value.amountCents!==1000||value.currency!=='PEN'||!STATES.has(value.status)||typeof value.operationNumber!=='string'||!/^\d{6,20}$/.test(value.operationNumber)||typeof value.payerName!=='string'||value.payerName.length>80||typeof value.paymentDate!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value.paymentDate)||typeof value.createdAt!=='string')fail(503,'No pudimos consultar los pagos. Inténtalo nuevamente.');
 return {id:value.id,userId:value.userId,method:'yape',amountCents:1000,currency:'PEN',operationNumber:value.operationNumber,payerName:value.payerName,paymentDate:value.paymentDate,status:value.status,createdAt:value.createdAt,reviewedAt:typeof value.reviewedAt==='string'?value.reviewedAt:null,reviewNote:typeof value.reviewNote==='string'?value.reviewNote.slice(0,240):''};
}
function rows(data){if(!plain(data)||!Array.isArray(data.paymentRequests)||data.paymentRequests.length>100)fail(503,'No pudimos consultar los pagos. Inténtalo nuevamente.');return data.paymentRequests.map(requestRow);}
export async function handlePayments({path,method,user,body,callService,now=()=>new Date()}){
 if(path!=='/api/payments'&&!path.startsWith('/api/payments/'))return null;
 if(!UUID.test(user?.id||''))fail(401,'Inicia sesión para registrar o consultar tu pago.');
 if(typeof callService!=='function')fail(503,'El registro de pagos todavía no está disponible.');
 if(path==='/api/payments'&&method==='GET'){
  const data=await callService('tourism_payment_status',{p_user_id:user.id});
  const paymentRequests=rows(data);if(paymentRequests.some(item=>item.userId!==user.id))fail(503,'No pudimos consultar tus pagos.');
  return {status:200,body:{isAdmin:data?.isAdmin===true,paymentRequests}};
 }
 if(path==='/api/payments'&&method==='POST'){
  const args=createBody(body,now),data=await callService('create_tourism_payment',{p_user_id:user.id,...args});
  const paymentRequest=requestRow(data?.paymentRequest);if(paymentRequest.userId!==user.id)fail(503,'No pudimos confirmar el registro del pago.');
  return {status:201,body:{paymentRequest}};
 }
 if(path==='/api/payments/admin'&&method==='GET'){
  const data=await callService('list_tourism_payments',{p_actor_id:user.id});
  return {status:200,body:{paymentRequests:rows(data)}};
 }
 const review=path.match(/^\/api\/payments\/([a-f0-9-]{36})\/review$/i);
 if(review&&UUID.test(review[1])&&method==='POST'){
  strictBody(body,['decision','note']);if(!['approve','reject'].includes(body.decision))fail(400,'Elige aprobar o rechazar la solicitud.');
  const note=body.note===undefined?'':cleanText(body.note,240,'La observación');
  const data=await callService('review_tourism_payment',{p_actor_id:user.id,p_request_id:review[1],p_decision:body.decision,p_note:note});
  const paymentRequest=requestRow(data?.paymentRequest);
  return {status:200,body:{paymentRequest,premiumActivated:paymentRequest.status==='approved'&&data?.premiumActivated===true}};
 }
 fail(405,'Esta acción de pagos no está disponible.');
}
