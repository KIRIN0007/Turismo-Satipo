/**
 * SOLO QA VISUAL LOCAL. NO ES UN SERVIDOR DE PRODUCCIÓN NI UNA PRUEBA DE SUPABASE.
 * Sirve public/ sin modificarlo y simula una cuenta en memoria. No llama a APIs,
 * no utiliza credenciales reales, no envía correos y no guarda datos en disco.
 * Iniciar: node tests/browser-fixture-server.mjs
 * Premium: FIXTURE_PLAN=premium (variable del proceso, nunca parámetro de la API).
 * Usuario permitido: test@example.invalid; contraseña de prueba de 8+ caracteres.
 * No importar este archivo desde server.mjs ni public/. Reiniciar borra los datos.
 */
import http from 'node:http';
import {createReadStream} from 'node:fs';
import {realpath,stat} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {randomUUID} from 'node:crypto';

const PUBLIC_ROOT=path.resolve(fileURLToPath(new URL('../public/',import.meta.url)));
const USER={id:'f1111111-2222-4333-8444-555555555555',email:'test@example.invalid'};
const COOKIE='turismo_qa_fixture';
const PET_NAMES={squirrel:'Kiri',gallito:'Piki',toucan:'Tuki',coati:'Mishki'};
const THEMES=['selva','lavanda','rosa','oceano','atardecer'];
const TYPES={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'application/javascript; charset=utf-8','.json':'application/json; charset=utf-8','.svg':'image/svg+xml','.webp':'image/webp','.jpg':'image/jpeg','.jpeg':'image/jpeg','.png':'image/png','.gif':'image/gif','.avif':'image/avif','.ico':'image/x-icon','.pdf':'application/pdf','.woff':'font/woff','.woff2':'font/woff2','.mp3':'audio/mpeg','.webm':'video/webm'};
const MAX_BODY=3*1024*1024;

export function createFixtureServer({plan='basic'}={}){
 if(!['basic','premium'].includes(plan))throw Error('FIXTURE_PLAN debe ser basic o premium.');
 const premium=plan==='premium',sessions=new Set(),memories=new Map(),images=new Map();
 const profile={id:USER.id,display_name:'Vista de prueba',pet_id:premium?'coati':null,pet_name:premium?'Mishki':'Mi guía',theme:premium?'lavanda':'selva',voice:'',is_premium:premium};
 if(premium){
  const id='a1111111-2222-4333-8444-555555555555';
  memories.set(id,{id,lat:-11.25553,lng:-74.63824,accuracy:12,district:'Satipo',placeId:null,caption:'Recuerdo simulado para revisar la galería',createdAt:'2026-11-30T12:00:00Z',imageUrl:'/assets/resistencia-hd-v2.webp'});
 }
 const send=(res,status,body,headers={})=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store',...headers});res.end(JSON.stringify(body));};
 const session=req=>(req.headers.cookie||'').split(';').map(item=>item.trim()).find(item=>item.startsWith(COOKIE+'='))?.slice(COOKIE.length+1);
 const authenticated=req=>sessions.has(session(req));
 const account=req=>({configured:true,user:authenticated(req)?{...USER}:null,profile:authenticated(req)?{...profile}:null,fixture:true});
 const cookie=value=>`${COOKIE}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${value?3600:0}`;
 async function body(req){
  const chunks=[];let size=0;
  for await(const chunk of req){size+=chunk.length;if(size>MAX_BODY)throw Object.assign(Error('Mensaje de prueba demasiado grande.'),{status:413});chunks.push(chunk);}
  if(!size)return {};
  try{const value=JSON.parse(Buffer.concat(chunks).toString());if(!value||Array.isArray(value)||typeof value!=='object')throw Error();return value;}catch{throw Object.assign(Error('JSON de prueba no válido.'),{status:400});}
 }
 const server=http.createServer(async(req,res)=>{
  res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Cache-Control','no-store');res.setHeader('X-Turismo-Fixture','local-visual-qa');res.setHeader('Referrer-Policy','no-referrer');
  try{
   const host=req.headers.host||'';
   if(!/^(?:127\.0\.0\.1|localhost)(?::\d{1,5})?$/.test(host))return send(res,403,{error:'Este servidor de QA solo acepta localhost.'});
   const origin='http://'+host,url=new URL(req.url,origin),method=req.method||'GET',pathname=url.pathname.replace(/\/$/,'')||'/';
   if(!['GET','HEAD','POST','PATCH','DELETE'].includes(method))return send(res,405,{error:'Método no permitido.'});
   if(!['GET','HEAD'].includes(method)&&(req.headers.origin!==origin||req.headers['sec-fetch-site']==='cross-site'))return send(res,403,{error:'La acción de prueba debe realizarse desde esta web local.'});
   if(pathname==='/health'&&method==='GET')return send(res,200,{ok:true,fixture:true,plan});
   if(pathname==='/api/account'&&method==='GET')return send(res,200,account(req));
   if(['/api/account/signup','/api/account/signin'].includes(pathname)&&method==='POST'){
    const data=await body(req);
    if(data.email?.trim().toLowerCase()!==USER.email||typeof data.password!=='string'||data.password.length<8||data.password.length>128)return send(res,401,{error:'QA local: usa test@example.invalid y una contraseña de prueba de 8 a 128 caracteres. No uses tus datos reales.'});
    const token=randomUUID();sessions.add(token);return send(res,pathname.endsWith('/signup')?201:200,{configured:true,user:{...USER},profile:{...profile},fixture:true},{'Set-Cookie':cookie(token)});
   }
   if(pathname==='/api/account/signout'&&method==='POST'){sessions.delete(session(req));return send(res,200,{ok:true,fixture:true},{'Set-Cookie':cookie('')});}
   if(pathname==='/api/account/confirm'&&method==='POST')return send(res,400,{error:'QA local no envía ni confirma correos. Usa el usuario de prueba para iniciar sesión.'});
   if(pathname==='/api/payments/options'&&method==='GET')return send(res,200,{configured:false,price:null,currency:null,methods:[{id:'card',name:'Tarjeta',available:false},{id:'paypal',name:'PayPal',available:false},{id:'plin',name:'Plin',available:false}],message:'QA local: no se realizan pagos ni se activa Premium desde la web.',fixture:true});
   if(pathname==='/api/chat'){
    if(method==='GET')return send(res,200,{examples:{es:[{question:'¿Qué puedo visitar en Satipo?'},{question:'¿Cómo guardo mi recuerdo?'}],en:[{question:'What can I visit in Satipo?'}],ashaninka:[],quechua:[]},fixture:true});
    if(method==='POST'){const data=await body(req);const language=data.language==='en'?'en':'es';return send(res,200,{answer:language==='en'?'Visual QA response. This is a simulated answer, not a live AI connection. Explore the bulletin and review your travel map.':'Respuesta simulada de QA visual. Esta vista permite revisar el chat, la mascota y la voz; no conecta con una IA real. Explora el boletín y revisa tu mapa de recuerdos.',mode:'reference',language,fixture:true});}
    return send(res,405,{error:'Método no permitido.'});
   }
   const imageMatch=/^\/api\/memories\/([0-9a-f-]+)\/image$/.exec(pathname);
   if(imageMatch&&method==='GET'){
    const image=images.get(imageMatch[1]);if(!image||url.searchParams.get('token')!==image.token)return send(res,404,{error:'Fotografía de prueba no disponible.'});
    res.writeHead(200,{'Content-Type':'image/jpeg','Content-Length':image.bytes.length});res.end(image.bytes);return;
   }
   if(pathname.startsWith('/api/account/')||pathname==='/api/memories'||pathname.startsWith('/api/memories/')){
    if(!authenticated(req))return send(res,401,{error:'Inicia sesión con la cuenta local de prueba.'});
    if(pathname==='/api/account/profile'&&method==='PATCH'){
     const data=await body(req),keys=Object.keys(data);
     if(!keys.length||keys.some(key=>!['petId','petName','theme','voice'].includes(key)))return send(res,400,{error:'Opción de prueba no permitida. El plan se fija al arrancar el servidor.'});
     if('petId'in data&&!Object.hasOwn(PET_NAMES,data.petId))return send(res,400,{error:'Elige una mascota del catálogo.'});
     if('theme'in data&&!THEMES.includes(data.theme))return send(res,400,{error:'Elige una paleta del catálogo.'});
     if('petName'in data&&(typeof data.petName!=='string'||!data.petName.trim()||data.petName.trim().length>40))return send(res,400,{error:'Nombre de mascota no válido.'});
     if('voice'in data&&(typeof data.voice!=='string'||data.voice.length>200))return send(res,400,{error:'Voz no válida.'});
     if(!premium&&((profile.pet_id&&data.petId&&data.petId!==profile.pet_id)||('petName'in data&&data.petName.trim()!==profile.pet_name)||('theme'in data&&data.theme!==profile.theme)||('voice'in data&&data.voice!==profile.voice)))return send(res,403,{error:'El plan básico conserva la primera mascota. Los cambios de mascota, nombre, colores y voz requieren Premium.'});
     if(!profile.pet_id&&data.petId)profile.pet_name=PET_NAMES[data.petId];
     if(data.petId)profile.pet_id=data.petId;if('petName'in data)profile.pet_name=data.petName.trim();if(data.theme)profile.theme=data.theme;if('voice'in data)profile.voice=data.voice;
     return send(res,200,{profile:{...profile},fixture:true});
    }
    if(pathname==='/api/memories'&&method==='GET')return send(res,200,{memories:[...memories.values()],fixture:true});
    if(pathname==='/api/memories'&&method==='POST'){
     const data=await body(req);if(!premium)return send(res,403,{error:'La cámara y los recuerdos de cuenta requieren Premium.'});
     if(![data.lat,data.lng,data.accuracy].every(value=>typeof value==='number'&&Number.isFinite(value))||Math.abs(data.lat)>90||Math.abs(data.lng)>180||data.accuracy<=0||data.accuracy>200)return send(res,400,{error:'Necesitamos una ubicación de prueba con precisión de 200 metros o mejor.'});
     if(typeof data.image!=='string'||!/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(data.image))return send(res,400,{error:'La foto de prueba debe ser JPEG.'});
     const bytes=Buffer.from(data.image.split(',')[1],'base64');if(bytes.length>2*1024*1024)return send(res,413,{error:'La foto de prueba supera 2 MB.'});
     if(bytes.length<4||bytes[0]!==255||bytes[1]!==216||bytes[2]!==255||bytes.at(-2)!==255||bytes.at(-1)!==217)return send(res,400,{error:'La foto de prueba no contiene bytes JPEG.'});
     const id=randomUUID(),token=randomUUID(),memory={id,lat:data.lat,lng:data.lng,accuracy:data.accuracy,district:typeof data.district==='string'?data.district.slice(0,100):'Satipo',placeId:typeof data.placeId==='string'?data.placeId.slice(0,100):null,caption:typeof data.caption==='string'?data.caption.slice(0,500):'Recuerdo simulado',createdAt:new Date().toISOString(),imageUrl:`/api/memories/${id}/image?token=${token}`};
     images.set(id,{bytes,token});memories.set(id,memory);return send(res,201,{memory,fixture:true});
    }
    if((pathname==='/api/memories'||/^\/api\/memories\/[^/]+$/.test(pathname))&&method==='DELETE'){
     const id=pathname==='/api/memories'?url.searchParams.get('id'):pathname.split('/').at(-1);if(!memories.has(id))return send(res,404,{error:'Recuerdo de prueba no encontrado.'});memories.delete(id);images.delete(id);return send(res,200,{ok:true,fixture:true});
    }
    return send(res,404,{error:'Ruta de prueba no disponible.'});
   }
   if(pathname.startsWith('/api/'))return send(res,404,{error:'La fixture no implementa esta API.'});
   if(!['GET','HEAD'].includes(method))return send(res,405,{error:'Método no permitido.'});
   let relative;try{relative=decodeURIComponent(url.pathname);}catch{return send(res,400,{error:'Dirección no válida.'});}
   if(relative.includes('\0')||relative.split(/[\\/]/).some(part=>part.startsWith('.')))return send(res,403,{error:'Ruta no permitida.'});
   if(['/','/guide','/guide.html'].includes(relative))relative='/guide.html';
   const filename=path.resolve(PUBLIC_ROOT,'.'+relative),within=path.relative(PUBLIC_ROOT,filename);
   if(path.isAbsolute(within)||within==='..'||within.startsWith('..'+path.sep))return send(res,403,{error:'Ruta no permitida.'});
   // realpath also prevents a symlink under public/ from exposing an outside file.
   const canonical=await realpath(filename),resolved=path.relative(await realpath(PUBLIC_ROOT),canonical);
   if(path.isAbsolute(resolved)||resolved==='..'||resolved.startsWith('..'+path.sep))return send(res,403,{error:'Ruta no permitida.'});
   const info=await stat(canonical);if(!info.isFile())return send(res,404,{error:'Archivo público no encontrado.'});
   res.writeHead(200,{'Content-Type':TYPES[path.extname(canonical).toLowerCase()]||'application/octet-stream','Content-Length':info.size});
   if(method==='HEAD'){res.end();return;}createReadStream(canonical).on('error',()=>res.destroy()).pipe(res);
  }catch(error){if(!res.headersSent)send(res,error.status||404,{error:error.status?error.message:'Archivo o fixture no disponible.'});else res.destroy();}
 });
 server.requestTimeout=15000;server.headersTimeout=10000;
 return server;
}

if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const plan=process.env.FIXTURE_PLAN||'basic',port=Number(process.env.FIXTURE_PORT||10004);
 if(!Number.isInteger(port)||port<1||port>65535)throw Error('FIXTURE_PORT debe estar entre 1 y 65535.');
 const server=createFixtureServer({plan});
 server.listen(port,'127.0.0.1',()=>console.log(`SOLO QA VISUAL LOCAL (${plan}): http://127.0.0.1:${port} · test@example.invalid · sin datos ni servicios reales.`));
 for(const signal of ['SIGINT','SIGTERM'])process.on(signal,()=>server.close(()=>process.exit(0)));
}
