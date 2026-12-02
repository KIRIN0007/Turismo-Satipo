// Shared bulletin catalog for place cards, the passport map, chat and routing.
export const nameKey=value=>String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const districts=['Satipo','Río Negro','Mazamari','Llaylla','Pangoa','Coviriali','Pampa Hermosa','Río Tambo','Vizcatán del Ene'];
const genericNames=new Set(districts.map(nameKey));
const finitePoint=p=>p&&typeof p.lat==='number'&&Number.isFinite(p.lat)&&Math.abs(p.lat)<=90&&typeof p.lng==='number'&&Number.isFinite(p.lng)&&Math.abs(p.lng)<=180;
const safeSource=value=>{if(typeof value!=='string')return '';if(/^\/assets\/[a-zA-Z0-9_./-]+$/.test(value))return value;try{const url=new URL(value);return url.protocol==='https:'&&!url.username&&!url.password?url.href:'';}catch{return '';}};

export function verifiedCoordinates(place){
 const p=place?.coordinates;
 return p?.verified===true&&finitePoint(p)&&safeSource(p.sourceUrl)?p:null;
}

export function readPlaces(data,details={}){
 const groups=Array.isArray(data)?data:(data?.districts||data?.routes||data?.places||[]);
 const records=Array.isArray(details)?details:(details?.places||[]),index=new Map();
 for(const item of records)for(const name of [item.name,...(Array.isArray(item.aliases)?item.aliases:[])])if(name)index.set(nameKey(name),item);
 const places=[];
 const add=(item,id,route)=>{
  const original=typeof item==='string'?{name:item}:item;
  if(!original?.name)return;
  const info=index.get(nameKey(original.name))||{},coordinates=info.coordinates||original.coordinates;
  const sourceUrl=safeSource(info.sourceUrl)||'/assets/boletin.pdf';
  const aliases=[original.name,info.name,...(Array.isArray(info.aliases)?info.aliases:[])].filter(Boolean);
  const shortened=nameKey(original.name).replace(/^(catarata|cascada|mirador|laguna) /,'');
  if(shortened!==nameKey(original.name)&&shortened.length>=7&&!genericNames.has(shortened))aliases.push(shortened);
  const point=verifiedCoordinates({coordinates});
  places.push({id:String(original.id||id),name:original.name,route,
   district:typeof info.district==='string'?info.district:undefined,
   description:info.description||`Parada del recorrido ${route} incluida en el Boletín Turístico Satipo 2025. Consulta los accesos, horarios y condiciones actuales con un operador local.`,
   aliases:[...new Set(aliases)],sourceUrl,sourceTitle:info.sourceTitle||'Boletín Turístico Satipo 2025',
   ...(point?{coordinates:{...point,sourceUrl:safeSource(point.sourceUrl),kind:point.kind==='access'?'access':'attraction'}}:{})});
 };
 groups.forEach((group,i)=>{
  const items=Array.isArray(group)?group:(group?.places||group?.stops);
  const route=group?.name||group?.district||group?.route||districts[i]||'Recorrido del manual';
  if(items)items.forEach((item,j)=>add(item,`route-${i}-stop-${j}`,route));
  else if(group?.name)add(group,`place-${i}`,group.district||group.route||'Recorrido del manual');
 });
 return places;
}

export function findMentioned(text,places){
 const haystack=` ${nameKey(text)} `,matches=[],seen=new Set();
 for(const place of places||[]){
  let first=Infinity,longest=0;
  for(const alias of place.aliases||[place.name]){
   const key=nameKey(alias);if(key.length<5||genericNames.has(key))continue;
   const at=haystack.indexOf(` ${key} `);if(at>=0){first=Math.min(first,at);longest=Math.max(longest,key.length);}
  }
  const unique=nameKey(place.name);
  if(Number.isFinite(first)&&!seen.has(unique)){seen.add(unique);matches.push({place,first,longest});}
 }
 return matches.sort((a,b)=>a.first-b.first||b.longest-a.longest).map(item=>item.place);
}

function destinationQuery(place){
 const point=verifiedCoordinates(place);
 return point?`${point.lat},${point.lng}`:`${place.name}, ${place.district||place.route||'Satipo'}, provincia de Satipo, Junín, Perú`;
}
export function searchURL(place){const url=new URL('https://www.google.com/maps/search/');url.searchParams.set('api','1');url.searchParams.set('query',destinationQuery(place));return url.href;}
export function googleDirectionsURL(place,origin){
 const url=new URL('https://www.google.com/maps/dir/');url.searchParams.set('api','1');url.searchParams.set('destination',destinationQuery(place));url.searchParams.set('travelmode','driving');url.searchParams.set('dir_action','navigate');
 if(finitePoint(origin))url.searchParams.set('origin',`${origin.lat},${origin.lng}`);
 return url.href;
}

if(typeof window!=='undefined'&&typeof document!=='undefined'){
 let places=[];
 const load=path=>fetch(path).then(response=>{if(!response.ok)throw Error('El catálogo no está disponible.');return response.json();});
 const ready=Promise.allSettled([load('/data/places.json'),load('/data/place-details.json')]).then(results=>{
  if(results[0].status==='fulfilled')places=readPlaces(results[0].value,results[1].status==='fulfilled'?results[1].value:{});
  document.dispatchEvent(new CustomEvent('turismo:catalog-ready',{detail:{places:places.slice()}}));
  return places;
 });
 window.TurismoCatalog=Object.freeze({ready,getPlaces:()=>places.slice(),findMentioned:text=>findMentioned(text,places),googleDirectionsURL,searchURL,verifiedCoordinates});
}
