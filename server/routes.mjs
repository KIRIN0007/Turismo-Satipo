import {readFile} from 'node:fs/promises';
import {readPlaces,verifiedCoordinates} from '../public/place-catalog.js';

const PROVIDER='https://routing.openstreetmap.de/routed-car/route/v1/driving/';
const SOURCE='https://routing.openstreetmap.de/about.html';
const point=p=>p&&Number.isFinite(p.lat)&&typeof p.lat==='number'&&Math.abs(p.lat)<=90&&Number.isFinite(p.lng)&&typeof p.lng==='number'&&Math.abs(p.lng)<=180;
const json=(body,status=200,extra={})=>new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store',...extra}});
class RouteError extends Error{constructor(status,code,message){super(message);this.status=status;this.code=code;}}
let catalogPromise;
async function catalog(){
 if(!catalogPromise)catalogPromise=Promise.all([readFile(new URL('../public/data/places.json',import.meta.url),'utf8'),readFile(new URL('../public/data/place-details.json',import.meta.url),'utf8')]).then(([places,details])=>readPlaces(JSON.parse(places),JSON.parse(details))).catch(error=>{catalogPromise=null;throw error;});
 return catalogPromise;
}
async function providerJSON(response){
 if(!response.body)throw new RouteError(502,'provider_unavailable','El servicio de rutas no pudo responder. Puedes continuar en Google Maps.');
 const reader=response.body.getReader(),chunks=[];let size=0;
 try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>2*1024*1024){await reader.cancel();throw new RouteError(502,'route_too_large','Esta ruta es demasiado extensa para mostrarla aquí. Ábrela en Google Maps.');}chunks.push(value);}}finally{reader.releaseLock();}
 const bytes=new Uint8Array(size);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.byteLength;}
 try{return JSON.parse(new TextDecoder().decode(bytes));}catch{throw new RouteError(502,'provider_unavailable','El servicio de rutas no pudo responder. Puedes continuar en Google Maps.');}
}
function cleanRoute(data,destination){
 const route=data?.routes?.[0],geometry=route?.geometry;
 if(data?.code!=='Ok'||!route)throw new RouteError(422,'no_road_route','No encontramos una ruta por carretera hasta este lugar. Consulta el acceso con un operador o abre Google Maps.');
 if(geometry?.type!=='LineString'||!Array.isArray(geometry.coordinates)||geometry.coordinates.length<2||geometry.coordinates.length>25000||!geometry.coordinates.every(p=>Array.isArray(p)&&p.length>=2&&point({lng:p[0],lat:p[1]}))||!Number.isFinite(route.distance)||route.distance<0||!Number.isFinite(route.duration)||route.duration<0)throw new RouteError(502,'invalid_route','El servicio devolvió una ruta no válida. Puedes continuar en Google Maps.');
 const waypoints=(Array.isArray(data.waypoints)?data.waypoints:[]).slice(0,2).map(p=>({location:Array.isArray(p?.location)&&point({lng:p.location[0],lat:p.location[1]})?p.location.slice(0,2):null,distance:Number.isFinite(p?.distance)&&p.distance>=0?p.distance:null,name:typeof p?.name==='string'?p.name.slice(0,150):''}));
 return {geometry:{type:'LineString',coordinates:geometry.coordinates.map(p=>p.slice(0,2))},distance:route.distance,duration:route.duration,waypoints,provider:'OSRM / OpenStreetMap',sourceUrl:SOURCE,destination:{id:destination.id,name:destination.name,kind:destination.coordinates.kind||'attraction'}};
}

export function createRoutesAPI({loadPlaces=catalog,fetchImpl=(...args)=>fetch(...args),now=()=>Date.now()}={}){
 const attempts=new Map(),cache=new Map();let lastProvider=-Infinity;
 return async function routeAPI(request){
  try{
   if(request.method!=='POST')throw new RouteError(405,'method_not_allowed','Usa el botón Ver ruta para calcular el recorrido.');
   const origin=new URL(request.url).origin;
   if(request.headers.get('origin')!==origin||request.headers.get('sec-fetch-site')==='cross-site')throw new RouteError(403,'origin_not_allowed','Calcula la ruta desde Turismo Satipo.');
   const time=now(),ip=request.headers.get('cf-connecting-ip')||'visitor',attempt=attempts.get(ip);
   if(attempt&&time-attempt.at<60000&&attempt.count>=15)throw new RouteError(429,'rate_limited','Espera un momento antes de calcular otra ruta.');
   attempts.set(ip,attempt&&time-attempt.at<60000?{at:attempt.at,count:attempt.count+1}:{at:time,count:1});
   if(attempts.size>1000){for(const [key,v]of attempts)if(time-v.at>=60000)attempts.delete(key);if(attempts.size>1000)attempts.delete(attempts.keys().next().value);}
   const raw=await request.text();if(new TextEncoder().encode(raw).byteLength>2048)throw new RouteError(413,'body_too_large','La solicitud de ruta es demasiado grande.');
   let body;try{body=JSON.parse(raw);}catch{throw new RouteError(400,'invalid_request','Selecciona un lugar y una ubicación válida.');}
   if(!body||Array.isArray(body)||typeof body!=='object'||Object.keys(body).some(k=>!['destinationId','origin'].includes(k))||typeof body.destinationId!=='string'||body.destinationId.length>100||!point(body.origin))throw new RouteError(400,'invalid_request','Selecciona un lugar y una ubicación válida.');
   const destination=(await loadPlaces()).find(p=>p.id===body.destinationId);
   if(!destination)throw new RouteError(404,'place_not_found','No encontramos ese lugar en el catálogo.');
   const end=verifiedCoordinates(destination);
   if(!end)throw new RouteError(422,'destination_unverified','Este lugar todavía no tiene un punto confirmado. Búscalo en Google Maps para elegir el destino.');
   const coordinate=`${body.origin.lng.toFixed(6)},${body.origin.lat.toFixed(6)};${end.lng.toFixed(6)},${end.lat.toFixed(6)}`,key=body.destinationId+':'+coordinate,cached=cache.get(key);
   if(cached&&time-cached.at<120000)return json(cached.data);
   // FOSSGIS limits the shared public service to at most one request/second.
   if(time-lastProvider<1100)throw new RouteError(429,'provider_busy','El cálculo anterior está terminando. Reintenta en unos segundos.');
   lastProvider=time;
   const url=PROVIDER+coordinate+'?overview=full&geometries=geojson&steps=false&generate_hints=false&radiuses=2000;3000';
   let response;try{response=await fetchImpl(url,{headers:{'User-Agent':'TurismoSatipo/2.1 (+https://turismo-satipo.onrender.com)','Referer':'https://turismo-satipo.onrender.com/'},redirect:'error',signal:AbortSignal.timeout(12000)});}catch{throw new RouteError(503,'provider_unavailable','No pudimos calcular la ruta ahora. Puedes continuar en Google Maps.');}
   if(!response.ok)throw new RouteError(response.status===429?429:503,'provider_unavailable','El servicio de rutas no está disponible ahora. Puedes continuar en Google Maps.');
   const result=cleanRoute(await providerJSON(response),destination);
   for(const [entry,value]of cache)if(time-value.at>120000)cache.delete(entry);
   if(cache.size>=128)cache.delete(cache.keys().next().value);
   cache.set(key,{at:time,data:result});return json(result);
  }catch(error){const known=error instanceof RouteError;return json({error:known?error.message:'El catálogo de rutas no está disponible. Puedes buscar el lugar en Google Maps.',code:known?error.code:'catalog_unavailable'},known?error.status:503,error?.status===429?{'Retry-After':'2'}:{});}
 };
}
export const routesAPI=createRoutesAPI();
