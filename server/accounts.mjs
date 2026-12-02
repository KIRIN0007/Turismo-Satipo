import {randomUUID} from 'node:crypto';
import {Buffer} from 'node:buffer';
import {readFile} from 'node:fs/promises';
import {handlePayments,PaymentError} from './payments.mjs';

const PETS=['squirrel','gallito','toucan','coati','capybara'];
const THEMES=['selva','lavanda','rosa','oceano','atardecer'];
const COOKIE='ts_session';
const MAX_IMAGE=2*1024*1024;
const MAX_BODY=3*1024*1024;
const attempts=new Map();
class APIError extends Error { constructor(status,message){super(message);this.status=status;} }
const json=(body,status=200,cookies=[])=>{const headers=new Headers({'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','Vary':'Cookie'});for(const c of cookies)headers.append('Set-Cookie',c);return new Response(JSON.stringify(body),{status,headers});};
const publicKey=e=>e.SUPABASE_PUBLISHABLE_KEY||e.SUPABASE_ANON_KEY;
const secretKey=e=>e.SUPABASE_SECRET_KEY||e.SUPABASE_SERVICE_ROLE_KEY;
const modernKey=key=>/^sb_(?:publishable|secret)_/.test(key);
const configured=e=>Boolean(e.SUPABASE_URL&&publicKey(e));
const localServiceConfigured=e=>Boolean(e.SUPABASE_URL&&secretKey(e));
function privateFunctionURL(env){
 try{const target=new URL(env.SUPABASE_PRIVATE_FUNCTION_URL),project=new URL(env.SUPABASE_URL);return target.protocol==='https:'&&target.origin===project.origin&&target.pathname==='/functions/v1/tourism-private'&&!target.username&&!target.password&&!target.search&&!target.hash?target:null;}catch{return null;}
}
const serviceConfigured=e=>Boolean(privateFunctionURL(e)||localServiceConfigured(e));
function requireService(env){if(!localServiceConfigured(env))throw new APIError(503,'Tu cuenta está disponible. Guardar mascotas y recuerdos privados está pendiente de configuración en el servidor.');}
const normalize=s=>String(s??'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]/g,'');
function cookieOptions(request,env){return `Path=/; HttpOnly; SameSite=Lax${new URL(request.url).protocol==='https:'||env.NODE_ENV==='production'?'; Secure':''}`;}
function clearCookie(request,env){return `${COOKIE}=; Max-Age=0; ${cookieOptions(request,env)}`;}
function sessionCookie(session,request,env){
 const value=Buffer.from(JSON.stringify({a:session.access_token,r:session.refresh_token||''})).toString('base64url');
 if(value.length>3800)throw new APIError(503,'No se pudo guardar la sesión de forma segura.');
 return `${COOKIE}=${value}; Max-Age=2592000; ${cookieOptions(request,env)}`;
}
function readSession(request){
 const value=(request.headers.get('cookie')||'').split(';').map(x=>x.trim()).find(x=>x.startsWith(COOKIE+'='))?.slice(COOKIE.length+1);
 if(!value||value.length>5000)return null;
 try{const data=JSON.parse(Buffer.from(value,'base64url').toString());return typeof data.a==='string'&&data.a.length<5000&&typeof data.r==='string'&&data.r.length<2000?data:null;}catch{return null;}
}
async function bodyJSON(request){
 const length=Number(request.headers.get('content-length')||0);if(length>MAX_BODY)throw new APIError(413,'El archivo o mensaje es demasiado grande.');
 const text=await request.text();if(Buffer.byteLength(text)>MAX_BODY)throw new APIError(413,'El archivo o mensaje es demasiado grande.');
 try{const body=JSON.parse(text);if(!body||Array.isArray(body)||typeof body!=='object')throw Error();return body;}catch{throw new APIError(400,'Los datos enviados no son válidos.');}
}
function ensureOrigin(request){
 if(request.headers.get('origin')!==new URL(request.url).origin)throw new APIError(403,'La solicitud debe realizarse desde Turismo Satipo.');
 if(request.headers.get('sec-fetch-site')==='cross-site')throw new APIError(403,'Origen no permitido.');
}
function limit(request){
 const now=Date.now(),ip=request.headers.get('cf-connecting-ip')||'visitor';
 if(attempts.size>3000)for(const [key,v]of attempts)if(now-v.at>600000)attempts.delete(key);
 const value=attempts.get(ip);if(value&&now-value.at<600000&&value.count>=20)throw new APIError(429,'Demasiados intentos. Espera unos minutos.');
 attempts.set(ip,value&&now-value.at<600000?{at:value.at,count:value.count+1}:{at:now,count:1});
}
async function call(env,path,{method='GET',body,service=false,token,headers={}}={}){
 if(service)requireService(env);
 const key=service?secretKey(env):publicKey(env),bearer=token||(!modernKey(key)?key:null);
 const requestHeaders=new Headers({...(body instanceof Uint8Array?{}:{'Content-Type':'application/json'}),...headers});
 requestHeaders.set('apikey',key);requestHeaders.delete('Authorization');
 // Modern API keys identify the application via apikey; only user JWTs and
 // legacy JWT API keys belong in the Authorization bearer header.
 if(bearer&&!modernKey(bearer))requestHeaders.set('Authorization','Bearer '+bearer);
 return fetch(env.SUPABASE_URL.replace(/\/$/,'')+path,{method,headers:requestHeaders,...(body!==undefined?{body:body instanceof Uint8Array?body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(15000)});
}
async function getJSON(response){try{return await response.json();}catch{return null;}}
async function delegatePrivate(env,auth,method,resource,body,id,cookies){
 const target=privateFunctionURL(env);if(!target||!auth.token||modernKey(auth.token))throw new APIError(503,'Los servicios privados no están disponibles.');
 target.searchParams.set('resource',resource);if(id)target.searchParams.set('id',id);
 let response;try{response=await fetch(target.href,{method,headers:{'Content-Type':'application/json',apikey:publicKey(env),Authorization:'Bearer '+auth.token},...(body===undefined?{}:{body:JSON.stringify(body)}),redirect:'error',signal:AbortSignal.timeout(55000)});}catch{throw new APIError(503,'No pudimos conectar con los servicios privados. Inténtalo nuevamente.');}
 const data=await getJSON(response);if(!data||Array.isArray(data)||typeof data!=='object')throw new APIError(503,'Los servicios privados no pudieron responder.');
 // The trusted Edge adapter runs accountAPI again. Forward its public JSON
 // contract, never its cookies, headers, environment, or additional fields.
 const allowed=['configured','serviceConfigured','profile','memories','memory','ok','error','retryable','isAdmin','paymentRequests','paymentRequest','premiumActivated'];
 const payload=Object.fromEntries(Object.entries(data).filter(([key])=>allowed.includes(key)));
 if(!Object.keys(payload).length)throw new APIError(503,'Los servicios privados no pudieron responder.');
 return json(payload,response.status,cookies);
}
async function userForToken(env,token){
 if(!token)return null;
 const response=await call(env,'/auth/v1/user',{token});
 if(response.status===401||response.status===403)return null;
 if(!response.ok)throw new APIError(503,'No pudimos comprobar la sesión. Inténtalo nuevamente.');
 const user=await getJSON(response);return typeof user?.id==='string'&&user.id?user:null;
}
async function authenticate(request,env){
 const stored=readSession(request);if(!stored)return {user:null,cookies:[]};
 const user=await userForToken(env,stored.a);if(user)return {user,token:stored.a,cookies:[]};
 if(stored.r){
  const response=await call(env,'/auth/v1/token?grant_type=refresh_token',{method:'POST',body:{refresh_token:stored.r}});
  if(response.ok){const session=await getJSON(response);const refreshed=await userForToken(env,session?.access_token);if(refreshed)return {user:refreshed,token:session.access_token,cookies:[sessionCookie(session,request,env)]};}
 }
 return {user:null,cookies:[clearCookie(request,env)]};
}
function publicUser(user){return {id:user.id,email:user.email||''};}
async function profileFor(env,user,token){
 if(!token||modernKey(token))throw new APIError(401,'Inicia sesión para consultar tu perfil.');
 const response=await call(env,'/rest/v1/profiles?id=eq.'+encodeURIComponent(user.id)+'&select=id,display_name,pet_id,pet_name,theme,voice,is_premium&limit=1',{token});
 if(!response.ok)throw new APIError(503,'No pudimos consultar tu perfil.');
 const rows=await getJSON(response);if(!rows?.[0]||rows[0].id!==user.id)throw new APIError(503,'Tu perfil aún se está preparando. Intenta de nuevo en un momento.');
 return rows[0];
}
function cleanText(value,max,field){if(typeof value!=='string'||value.length>max||/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(value))throw new APIError(400,`${field} no es válido.`);return value.trim();}
function credentials(body){
 const email=cleanText(body.email,254,'El correo').toLowerCase();
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||typeof body.password!=='string'||body.password.length<8||body.password.length>128)throw new APIError(400,'Usa un correo válido y una contraseña de 8 a 128 caracteres.');
 return {email,password:body.password};
}
async function authResponse(session,request,env,status=200){
 const user=await userForToken(env,session?.access_token);if(!user)throw new APIError(401,'La sesión no pudo validarse.');
 return json({configured:true,serviceConfigured:serviceConfigured(env),user:publicUser(user),profile:await profileFor(env,user,session.access_token)},status,[sessionCookie(session,request,env)]);
}
function validateProfile(body){
 if(Object.keys(body).some(key=>!['petId','petName','theme','voice'].includes(key)))throw new APIError(400,'Hay opciones de perfil no permitidas.');
 if(!Object.keys(body).length)throw new APIError(400,'Selecciona una opción para guardar.');
 const result={};
 if('petId'in body){if(!PETS.includes(body.petId))throw new APIError(400,'Elige una mascota del catálogo.');result.petId=body.petId;}
 if('petName'in body){result.petName=cleanText(body.petName,40,'El nombre de tu mascota');if(!result.petName)throw new APIError(400,'Escribe un nombre para la mascota.');}
 if('theme'in body){if(!THEMES.includes(body.theme))throw new APIError(400,'Elige una paleta del catálogo.');result.theme=body.theme;}
 if('voice'in body)result.voice=cleanText(body.voice,200,'La voz');
 return result;
}
// WGS84 GeoJSON, [longitude, latitude]. A polygon's interior rings are holes.
function inRing(point,ring){
 let inside=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){
  const a=ring[j],b=ring[i],cross=(point[1]-a[1])*(b[0]-a[0])-(point[0]-a[0])*(b[1]-a[1]);
  if(Math.abs(cross)<1e-10&&point[0]>=Math.min(a[0],b[0])-1e-10&&point[0]<=Math.max(a[0],b[0])+1e-10&&point[1]>=Math.min(a[1],b[1])-1e-10&&point[1]<=Math.max(a[1],b[1])+1e-10)return true;
  if(((a[1]>point[1])!==(b[1]>point[1]))&&(point[0]<(b[0]-a[0])*(point[1]-a[1])/(b[1]-a[1])+a[0]))inside=!inside;
 }return inside;
}
function inPolygon(point,polygon){return polygon.length&&inRing(point,polygon[0])&&!polygon.slice(1).some(r=>inRing(point,r));}
export function districtFromGeoJSON(geography,lat,lng){
 for(const feature of geography.features||[]){const geometry=feature.geometry||{},polygons=geometry.type==='Polygon'?[geometry.coordinates]:geometry.type==='MultiPolygon'?geometry.coordinates:[];
  if(polygons.some(p=>inPolygon([lng,lat],p))){const properties=feature.properties||{};return {configured:true,inside:true,district:properties.district||properties.name||properties.NOMBDIST||properties.NOMB_DIST||properties.distrito||''};}}
 return {configured:true,inside:false};
}
export async function locateDistrict(lat,lng,env={}){
 if(typeof env.SATIPO_GEOFENCE==='function')return env.SATIPO_GEOFENCE(lat,lng);
 if(env.SATIPO_GEOGRAPHY!==undefined){const geography=env.SATIPO_GEOGRAPHY;if(geography?.type!=='FeatureCollection'||!Array.isArray(geography.features)||!geography.features.length)return {configured:false,inside:false};return districtFromGeoJSON(geography,lat,lng);}
 let geography;try{geography=JSON.parse(await readFile(new URL('../public/data/satipo-geography.json',import.meta.url),'utf8'));}catch{return {configured:false,inside:false};}
 return districtFromGeoJSON(geography,lat,lng);
}
function memoryView(row,imageUrl){return {id:row.id,lat:row.lat,lng:row.lng,accuracy:row.accuracy,district:row.district,placeId:row.place_id||null,caption:row.caption||'',createdAt:row.created_at,imageUrl};}
async function signedImage(env,path){
 const response=await call(env,'/storage/v1/object/sign/recuerdos/'+path.split('/').map(encodeURIComponent).join('/'),{method:'POST',service:true,body:{expiresIn:900}});
 if(!response.ok)return null;const data=await getJSON(response),signed=data?.signedURL||data?.signedUrl;if(!signed)return null;
 const base=env.SUPABASE_URL.replace(/\/$/,'');if(signed.startsWith('https://'))return new URL(signed).origin===new URL(base).origin?signed:null;
 return base+'/storage/v1'+(signed.startsWith('/')?'':'/')+signed;
}
async function removeObject(env,path){const response=await call(env,'/storage/v1/object/recuerdos',{method:'DELETE',service:true,body:{prefixes:[path]}});if(!response.ok&&response.status!==404)throw new APIError(503,'No se pudo eliminar la imagen. Inténtalo de nuevo.');}
async function memoryList(env,user){
 const response=await call(env,'/rest/v1/memories?user_id=eq.'+encodeURIComponent(user.id)+'&select=id,object_path,lat,lng,accuracy,district,place_id,caption,created_at&order=created_at.desc&limit=200',{service:true});
 if(!response.ok)throw new APIError(503,'No pudimos cargar tus recuerdos.');
 const rows=await getJSON(response);if(!Array.isArray(rows))throw new APIError(503,'No pudimos cargar tus recuerdos.');
 return Promise.all(rows.map(async row=>memoryView(row,await signedImage(env,row.object_path))));
}
async function createMemory(body,env,user,profile){
 if(!profile.is_premium)throw new APIError(403,'La cámara y los recuerdos en tu cuenta están disponibles con Premium.');
 requireService(env);
 if(typeof body.image!=='string'||!/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(body.image))throw new APIError(400,'La fotografía debe ser una imagen JPEG.');
 const image=Buffer.from(body.image.split(',')[1],'base64');
 if(image.length>MAX_IMAGE)throw new APIError(413,'Reduce la fotografía a un máximo de 2 MB.');
 if(image.length<4||image[0]!==255||image[1]!==216||image[2]!==255||image.at(-2)!==255||image.at(-1)!==217)throw new APIError(400,'El archivo no contiene una imagen JPEG válida.');
 const {lat,lng,accuracy}=body;
 if(![lat,lng,accuracy].every(v=>typeof v==='number'&&Number.isFinite(v))||Math.abs(lat)>90||Math.abs(lng)>180||accuracy<=0||accuracy>200)throw new APIError(400,'Necesitamos una ubicación GPS con precisión de 200 metros o mejor.');
 const location=await locateDistrict(lat,lng,env);
 if(location?.configured===false)throw new APIError(503,'La validación cartográfica todavía no está configurada.');
 if(!location?.inside||!location.district)throw new APIError(422,'La ubicación debe estar dentro de la provincia de Satipo.');
 if(body.district&&normalize(body.district)!==normalize(location.district))throw new APIError(422,'El distrito elegido no coincide con la ubicación GPS.');
 const caption=body.caption===undefined?'':cleanText(body.caption,500,'La descripción');
 const placeId=body.placeId===undefined||body.placeId===null||body.placeId===''?null:cleanText(body.placeId,100,'El lugar');
 if(placeId&&!/^[a-zA-Z0-9:_-]+$/.test(placeId))throw new APIError(400,'El lugar seleccionado no es válido.');
 const id=randomUUID(),path=user.id+'/'+id+'.jpg';
 const uploaded=await call(env,'/storage/v1/object/recuerdos/'+path,{method:'POST',service:true,body:image,headers:{'Content-Type':'image/jpeg','x-upsert':'false'}});
 if(!uploaded.ok)throw new APIError(503,'No pudimos guardar la fotografía. Inténtalo de nuevo.');
 const row={id,user_id:user.id,object_path:path,lat,lng,accuracy,district:location.district,place_id:placeId,caption};
 let response;try{response=await call(env,'/rest/v1/memories',{method:'POST',service:true,body:row,headers:{Prefer:'return=representation'}});}catch{await removeObject(env,path).catch(()=>{});throw new APIError(503,'No pudimos registrar el recuerdo.');}
 if(!response.ok){await removeObject(env,path).catch(()=>{});throw new APIError(503,'No pudimos registrar el recuerdo.');}
 const data=await getJSON(response);return memoryView(data?.[0]||row,await signedImage(env,path));
}
export async function accountAPI(request,env={}){
 const url=new URL(request.url),path=url.pathname.replace(/\/$/,''),method=request.method,cookies=[];
 try{
  if(!['GET','POST','PATCH','DELETE'].includes(method))throw new APIError(405,'Método no permitido.');
  if(method!=='GET')ensureOrigin(request);
  if(path==='/api/payments/options'&&method==='GET')return json({configured:false,price:10,currency:'PEN',status:'pending',usdEstimate:{amount:2.89,rate:3.465,asOf:'2026-11-27',source:'https://estadisticas.bcrp.gob.pe/estadisticas/series/diarias/PD04640PD/html'},methods:[{id:'card',name:'Tarjeta',mode:'demo',available:true},{id:'yape',name:'Yape',mode:'manual',number:'995451667',available:true}],message:'Yape: registra tu operación para verificación manual. La aprobación del ingreso activa Premium. La tarjeta es una demostración sin cargos. Elegir un método no activa Premium.'});
  if(path==='/api/account/signout'&&method==='POST'){
   const stored=readSession(request);
   if(configured(env)&&stored?.a)await call(env,'/auth/v1/logout?scope=local',{method:'POST',token:stored.a}).catch(()=>{});
   return json({ok:true},200,[clearCookie(request,env)]);
  }
  if(!configured(env)){if(path==='/api/account'&&method==='GET')return json({configured:false,user:null,profile:null});throw new APIError(503,'El registro de cuentas todavía no está configurado.');}
  if(path==='/api/account/signup'&&method==='POST'){
   limit(request);const body=await bodyJSON(request),credentialsBody=credentials(body),displayName=cleanText(body.displayName||'',80,'El nombre');
   const redirect=(env.PUBLIC_URL||url.origin).replace(/\/$/,'')+'/';
   const response=await call(env,'/auth/v1/signup?redirect_to='+encodeURIComponent(redirect),{method:'POST',body:{...credentialsBody,data:{display_name:displayName}}});
   if(!response.ok)throw new APIError(response.status===429?429:400,response.status===429?'Espera unos minutos antes de solicitar otro correo.':'No pudimos completar el registro. Comprueba los datos o intenta iniciar sesión.');
   const session=await getJSON(response);if(!session?.access_token)return json({configured:true,serviceConfigured:serviceConfigured(env),confirmationRequired:true,message:'Revisa tu correo para confirmar la cuenta. Si ya tenías una cuenta, inicia sesión.'},202);
   return await authResponse(session,request,env,201);
  }
  if(path==='/api/account/signin'&&method==='POST'){
   limit(request);const body=credentials(await bodyJSON(request)),response=await call(env,'/auth/v1/token?grant_type=password',{method:'POST',body});
   if(!response.ok)throw new APIError(response.status===429?429:401,'No pudimos iniciar sesión. Comprueba el correo, la contraseña y la confirmación del correo.');
   return await authResponse(await getJSON(response),request,env);
  }
  if(path==='/api/account/confirm'&&method==='POST'){
   limit(request);const body=await bodyJSON(request);
   if(typeof body.accessToken!=='string'||body.accessToken.length>5000||typeof body.refreshToken!=='string'||body.refreshToken.length>2000)throw new APIError(400,'El enlace de confirmación no es válido.');
   return await authResponse({access_token:body.accessToken,refresh_token:body.refreshToken},request,env);
  }
  const auth=await authenticate(request,env);cookies.push(...auth.cookies);
  if(!auth.user){if(path==='/api/account'&&method==='GET')return json({configured:true,serviceConfigured:serviceConfigured(env),user:null,profile:null},200,cookies);throw new APIError(401,'Inicia sesión para continuar.');}
  const user=auth.user;
  if(path==='/api/account'&&method==='GET')return json({configured:true,serviceConfigured:serviceConfigured(env),user:publicUser(user),profile:await profileFor(env,user,auth.token)},200,cookies);
  if(path==='/api/payments'||path.startsWith('/api/payments/')){
   const review=/^\/api\/payments\/([0-9a-f-]{36})\/review$/i.exec(path);
   const resource=path==='/api/payments'&&['GET','POST'].includes(method)?'payments':path==='/api/payments/admin'&&method==='GET'?'payment-admin':review&&method==='POST'?'payment-review':null;
   if(!resource)throw new APIError(405,'Esta acción de pagos no está disponible.');
   const body=method==='POST'?await bodyJSON(request):undefined;
   if(privateFunctionURL(env))return await delegatePrivate(env,auth,method,resource,body,review?.[1],cookies);
   const result=await handlePayments({path,method,user,body,callService:async(name,args)=>{
    const response=await call(env,'/rest/v1/rpc/'+name,{method:'POST',service:true,body:args}),data=await getJSON(response);
    if(!response.ok){const status={'42501':403,'23505':409,'22023':400,'54000':429,'P0002':404}[data?.code]||503;throw new APIError(status,status===403?'Solo la administradora puede revisar pagos.':status===409?'Esta operación ya se utilizó para activar Premium.':status===429?'Ya tienes varias solicitudes pendientes. Espera su revisión.':status===404?'No encontramos ese registro.':status===400?'Revisa los datos. Tu cuenta puede tener Premium o el registro ya fue revisado.':'El registro de pagos no pudo responder.');}
    return data;
   }});return json(result.body,result.status,cookies);
  }
  if(path==='/api/account/profile'&&method==='PATCH'){
   const changes=validateProfile(await bodyJSON(request));
   if(privateFunctionURL(env))return await delegatePrivate(env,auth,method,'profile',changes,undefined,cookies);
   const response=await call(env,'/rest/v1/rpc/update_tourism_profile',{method:'POST',service:true,body:{p_user_id:user.id,p_changes:changes}});
   if(!response.ok){const error=await getJSON(response);throw new APIError(['42501','PT403'].includes(error?.code)?403:400,['42501','PT403'].includes(error?.code)?'El plan básico conserva la primera mascota. Los cambios de mascota, nombre, colores y voz requieren Premium.':'No se pudo guardar la configuración. Revisa las opciones.');}
   const profile=await getJSON(response);return json({configured:true,serviceConfigured:serviceConfigured(env),profile:Array.isArray(profile)?profile[0]:profile},200,cookies);
  }
  if(path==='/api/memories'&&method==='GET'){if(privateFunctionURL(env))return await delegatePrivate(env,auth,method,'memories',undefined,undefined,cookies);return json({memories:await memoryList(env,user)},200,cookies);}
  if(path==='/api/memories'&&method==='POST'){
   const body=await bodyJSON(request),profile=await profileFor(env,user,auth.token);
   if(privateFunctionURL(env)){
    if(!profile.is_premium)throw new APIError(403,'La cámara y los recuerdos en tu cuenta están disponibles con Premium.');
    const fields=['image','lat','lng','accuracy','district','placeId','caption'];
    return await delegatePrivate(env,auth,method,'memories',Object.fromEntries(Object.entries(body).filter(([key])=>fields.includes(key))),undefined,cookies);
   }
   return json({memory:await createMemory(body,env,user,profile)},201,cookies);
  }
  if((path==='/api/memories'||/^\/api\/memories\/[^/]+$/.test(path))&&method==='DELETE'){
   const id=path==='/api/memories'?url.searchParams.get('id'):path.split('/').at(-1);
   if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id||''))throw new APIError(400,'El recuerdo no es válido.');
   if(privateFunctionURL(env))return await delegatePrivate(env,auth,method,'memories',undefined,id,cookies);
   const response=await call(env,'/rest/v1/memories?id=eq.'+id+'&user_id=eq.'+encodeURIComponent(user.id)+'&select=id,object_path&limit=1',{service:true});
   if(!response.ok)throw new APIError(503,'No pudimos consultar el recuerdo.');
   const rows=await getJSON(response);if(!rows?.[0])throw new APIError(404,'No encontramos ese recuerdo en tu cuenta.');
   await removeObject(env,rows[0].object_path);
   const removed=await call(env,'/rest/v1/memories?id=eq.'+id+'&user_id=eq.'+encodeURIComponent(user.id),{method:'DELETE',service:true});
   if(!removed.ok)throw new APIError(503,'La foto se eliminó pero falta actualizar el registro. Intenta de nuevo.');
   return json({ok:true},200,cookies);
  }
  throw new APIError(404,'No encontrado.');
 }catch(error){const known=error instanceof APIError||error instanceof PaymentError;return json({error:known?error.message:'El servicio de cuentas no respondió. Inténtalo nuevamente.'},known?error.status:503,cookies);}
}
