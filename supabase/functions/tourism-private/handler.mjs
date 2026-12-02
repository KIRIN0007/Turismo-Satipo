import {Buffer} from 'node:buffer';

const MAX_BODY=3*1024*1024;
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
class RequestError extends Error{constructor(status,message){super(message);this.status=status;}}
const reply=(body,status)=>new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','Vary':'Authorization'}});
const nonempty=value=>typeof value==='string'&&value.trim()?value.trim():undefined;

function dictionaryDefault(value){
 try{const keys=JSON.parse(value||'null');return keys&&!Array.isArray(keys)&&typeof keys==='object'?nonempty(keys.default):undefined;}catch{return undefined;}
}

// Read only the runtime variables needed by the local core. In particular the
// Render delegation URL is never copied here, so the function cannot recurse.
export function edgeEnvironment(get){
 const env={SUPABASE_URL:nonempty(get('SUPABASE_URL')),NODE_ENV:'production'};
 const publishable=nonempty(get('SUPABASE_PUBLISHABLE_KEY'))||dictionaryDefault(get('SUPABASE_PUBLISHABLE_KEYS'));
 const secret=nonempty(get('SUPABASE_SECRET_KEY'))||dictionaryDefault(get('SUPABASE_SECRET_KEYS'));
 if(publishable)env.SUPABASE_PUBLISHABLE_KEY=publishable;
 else env.SUPABASE_ANON_KEY=nonempty(get('SUPABASE_ANON_KEY'));
 if(secret)env.SUPABASE_SECRET_KEY=secret;
 else env.SUPABASE_SERVICE_ROLE_KEY=nonempty(get('SUPABASE_SERVICE_ROLE_KEY'));
 return env;
}

function targetFor(request){
 const url=new URL(request.url),method=request.method;
 if(!/^\/(?:functions\/v1\/)?tourism-private\/?$/.test(url.pathname))throw new RequestError(404,'No encontrado.');
 if(!['GET','POST','PATCH','DELETE'].includes(method))throw new RequestError(405,'Método no permitido.');
 if([...url.searchParams.keys()].some(key=>!['resource','id'].includes(key))||url.searchParams.getAll('resource').length!==1||url.searchParams.getAll('id').length>1)throw new RequestError(400,'Los parámetros no son válidos.');
 const resource=url.searchParams.get('resource'),id=url.searchParams.get('id');
 if(resource==='payments'&&['GET','POST'].includes(method)&&!url.searchParams.has('id'))return '/api/payments';
 if(resource==='payment-admin'&&method==='GET'&&!url.searchParams.has('id'))return '/api/payments/admin';
 if(resource==='payment-review'&&method==='POST'&&UUID.test(id||''))return '/api/payments/'+id+'/review';
 if(resource==='profile'&&method==='PATCH'&&!url.searchParams.has('id'))return '/api/account/profile';
 if(resource==='memories'){
  if(['GET','POST'].includes(method)&&!url.searchParams.has('id'))return '/api/memories';
  if(method==='DELETE'){
   if(!UUID.test(id||''))throw new RequestError(400,'El recuerdo no es válido.');
   return '/api/memories/'+id;
  }
 }
 throw new RequestError(404,'No encontrado.');
}

function sessionFor(request,env){
 const authorization=request.headers.get('authorization')||'';
 if(authorization.length>5007)throw new RequestError(401,'Inicia sesión para continuar.');
 const token=/^Bearer ([A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)$/i.exec(authorization)?.[1];
 if(!token||token.length>=5000||Object.values(env).some(value=>typeof value==='string'&&value===token))throw new RequestError(401,'Inicia sesión para continuar.');
 // This is only an early rejection of API-key JWTs, never authentication.
 // Auth GetUser below must validate the token before any private operation.
 let claims;try{claims=JSON.parse(Buffer.from(token.split('.')[1],'base64url').toString());}catch{throw new RequestError(401,'Inicia sesión para continuar.');}
 if(claims?.role!=='authenticated'||!UUID.test(claims?.sub||''))throw new RequestError(401,'Inicia sesión para continuar.');
 const encoded=Buffer.from(JSON.stringify({a:token,r:''})).toString('base64url');
 if(encoded.length>5000)throw new RequestError(401,'La sesión no es válida. Vuelve a iniciar sesión.');
 return 'ts_session='+encoded;
}

async function boundedBody(request){
 const length=request.headers.get('content-length');
 if(length!==null&&(!/^\d+$/.test(length)||Number(length)>MAX_BODY))throw new RequestError(/^\d+$/.test(length)?413:400,'El archivo o mensaje es demasiado grande o no es válido.');
 if(!request.body)return new Uint8Array();
 const reader=request.body.getReader(),chunks=[];let size=0;
 try{
  while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>MAX_BODY){await reader.cancel().catch(()=>{});throw new RequestError(413,'El archivo o mensaje es demasiado grande.');}chunks.push(value);}
 }finally{reader.releaseLock();}
 const result=new Uint8Array(size);let offset=0;for(const chunk of chunks){result.set(chunk,offset);offset+=chunk.byteLength;}return result;
}

// The injected function is always the real accountAPI in production and tests.
// Keeping its Web Request/Response boundary makes the wrapper Node-testable.
export function createTourismPrivateHandler(accountAPI,env){
 return async function tourismPrivate(request){
  try{
   const target=targetFor(request),cookie=sessionFor(request,env);
   let base;try{base=new URL(env.SUPABASE_URL);}catch{throw new RequestError(503,'El servicio privado no está disponible.');}
   if(!['https:','http:'].includes(base.protocol)||base.username||base.password||!base.hostname||!(env.SUPABASE_PUBLISHABLE_KEY||env.SUPABASE_ANON_KEY)||!(env.SUPABASE_SECRET_KEY||env.SUPABASE_SERVICE_ROLE_KEY))throw new RequestError(503,'El servicio privado no está disponible.');
   const headers=new Headers({'Cookie':cookie,'Origin':base.origin,'Content-Type':'application/json'});
   // Revalidate using Auth GetUser and the owner-only RLS profile query before
   // reading an upload body or invoking any operation that uses a server key.
   const checked=await accountAPI(new Request(base.origin+'/api/account',{headers}),env);
   const account=await checked.json();
   if(!checked.ok)return reply({error:checked.status===401?'Inicia sesión para continuar.':'No pudimos comprobar tu cuenta.'},checked.status===401?401:503);
   if(!account?.user?.id||account.profile?.id!==account.user.id)throw new RequestError(401,'Inicia sesión para continuar.');
   const init={method:request.method,headers};
   if(['POST','PATCH'].includes(request.method))init.body=await boundedBody(request);
   const result=await accountAPI(new Request(base.origin+target,init),env);
   // The function never forwards session cookies or CORS headers to its caller.
   return new Response(result.body,{status:result.status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','Vary':'Authorization'}});
  }catch(error){return reply({error:error instanceof RequestError?error.message:'El servicio privado no respondió. Inténtalo nuevamente.'},error instanceof RequestError?error.status:503);}
 };
}
