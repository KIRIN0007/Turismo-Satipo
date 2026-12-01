import test,{afterEach} from 'node:test';
import assert from 'node:assert/strict';
import {accountAPI,districtFromGeoJSON} from '../server/accounts.mjs';

const originalFetch=globalThis.fetch;
afterEach(()=>{globalThis.fetch=originalFetch});
const uid='6f7f6202-322e-4f42-97ed-19a481bb2f65',other='9e23a31b-e90e-462a-8aa8-9516032fe273',mid='a64272c9-6e9b-4db6-ae37-94c1ef996b6a';
const env={SUPABASE_URL:'https://test.supabase.co',SUPABASE_ANON_KEY:'test-anon',SUPABASE_SERVICE_ROLE_KEY:'test-private',PUBLIC_URL:'https://turismo.example',SATIPO_GEOFENCE:()=>({configured:true,inside:true,district:'Satipo'})};
const modernEnv={SUPABASE_URL:env.SUPABASE_URL,SUPABASE_PUBLISHABLE_KEY:'sb_publishable_fixture_only',SUPABASE_SECRET_KEY:'sb_secret_fixture_only',PUBLIC_URL:env.PUBLIC_URL,SATIPO_GEOFENCE:env.SATIPO_GEOFENCE};
const authOnlyEnv={...modernEnv,SUPABASE_SECRET_KEY:undefined};
const stored=(a='good',r='refresh')=>'ts_session='+Buffer.from(JSON.stringify({a,r})).toString('base64url');
let visitor=0;
function request(path='/api/account',method='GET',body,options={}){
 return new Request('https://turismo.example'+path,{method,headers:{'Content-Type':'application/json','cf-connecting-ip':String(++visitor),...(method==='GET'?{}:{Origin:'https://turismo.example'}),Cookie:stored(),...options.headers},...(body===undefined?{}:{body:JSON.stringify(body)})});
}
function harness(options={}){
 const profile={id:uid,display_name:'Ana',pet_id:null,pet_name:'Mi guía',theme:'selva',voice:'',is_premium:false,...options.profile};
 const calls=[],rows=options.rows||[],objects=[];
 globalThis.fetch=async(raw,init={})=>{
  const url=new URL(raw),path=url.pathname,method=init.method||'GET',headers=new Headers(init.headers),body=init.body instanceof Uint8Array?init.body:init.body?JSON.parse(init.body):null;
  calls.push({url,path,method,headers,body});
  if(path==='/auth/v1/user')return !options.invalidUser&&['Bearer good','Bearer fresh'].includes(headers.get('authorization'))?Response.json({id:uid,email:'ana@example.com'}):Response.json({error:'Invalid token'},{status:401});
  if(path==='/auth/v1/signup')return Response.json(options.confirmation?{user:{id:uid}}:{access_token:'good',refresh_token:'refresh'});
  if(path==='/auth/v1/token'){
   if(options.badPassword)return Response.json({error:'bad login'},{status:400});
   return Response.json({access_token:url.searchParams.get('grant_type')==='refresh_token'?'fresh':'good',refresh_token:'rotated'});
  }
  if(path==='/auth/v1/logout')return new Response(null,{status:204});
  if(path==='/rest/v1/profiles'){
   assert.equal(method,'GET');assert.ok(['test-anon','sb_publishable_fixture_only'].includes(headers.get('apikey')));assert.ok(['Bearer good','Bearer fresh'].includes(headers.get('authorization')));
   // Simulate the owner-only SELECT policy; a JWT and its matching id filter
   // are both required, even when a privileged server key is configured.
   return Response.json(url.searchParams.get('id')==='eq.'+uid&&profile.id===uid?[profile]:[]);
  }
  if(path==='/rest/v1/rpc/update_tourism_profile'){
   assert.equal(headers.get('apikey'),options.secretKey||'test-private');assert.equal(body.p_user_id,uid);
   const changes=body.p_changes;
   if(!profile.is_premium&&((profile.pet_id&&changes.petId&&changes.petId!==profile.pet_id)||(changes.theme&&changes.theme!==profile.theme)||(changes.petName&&changes.petName!==profile.pet_name)||(changes.voice&&changes.voice!==profile.voice)))return Response.json({code:'42501'},{status:400});
   if(!profile.pet_id&&changes.petId&&!('petName'in changes))profile.pet_name={squirrel:'Kiri',gallito:'Piki',toucan:'Tuki',coati:'Mishki',capybara:'Rumi'}[changes.petId];
   if(changes.petId)profile.pet_id=changes.petId;if(changes.petName)profile.pet_name=changes.petName;if(changes.theme)profile.theme=changes.theme;if('voice'in changes)profile.voice=changes.voice;
   return Response.json(profile);
  }
  if(path.startsWith('/storage/v1/object/sign/'))return Response.json({signedURL:'/object/sign/recuerdos/'+uid+'/image.jpg?token=test-signed'});
  if(path==='/storage/v1/object/recuerdos'&&method==='DELETE'){
   if(options.deleteObjectFails)return new Response('',{status:500});
   objects.push(...body.prefixes);return Response.json([]);
  }
  if(path.startsWith('/storage/v1/object/recuerdos/')&&method==='POST')return options.uploadFails?new Response('',{status:500}):Response.json({Key:path});
  if(path==='/rest/v1/memories'){
   if(method==='GET')return Response.json(rows.filter(row=>url.searchParams.get('user_id')==='eq.'+row.user_id&&(!url.searchParams.has('id')||url.searchParams.get('id')==='eq.'+row.id)));
   if(method==='POST'){if(options.insertThrows)throw Error('Provider unavailable');if(options.insertFails)return new Response('',{status:500});const row={...body,created_at:'2026-11-30T12:00:00Z'};rows.push(row);return Response.json([row],{status:201});}
   if(method==='DELETE'){const index=rows.findIndex(row=>url.searchParams.get('id')==='eq.'+row.id&&url.searchParams.get('user_id')==='eq.'+row.user_id);if(index>=0)rows.splice(index,1);return new Response(null,{status:204});}
  }
  throw Error('Unexpected mock URL '+url);
 };
 return {profile,calls,rows,objects};
}
const jpeg='data:image/jpeg;base64,'+Buffer.from([255,216,255,217]).toString('base64');
const photo={image:jpeg,lat:-11.25,lng:-74.55,accuracy:15,district:'Satipo',placeId:'satipo-2',caption:'Mi viaje'};

test('unconfigured accounts explicitly report disabled signup',async()=>{
 const data=await(await accountAPI(request(),{})).json();assert.deepEqual(data,{configured:false,user:null,profile:null});
 assert.equal((await accountAPI(request('/api/account/signup','POST',{email:'a@b.co',password:'password1'}),{})).status,503);
});
test('public Auth configuration remains usable when private services are not configured',async()=>{
 const h=harness();const response=await accountAPI(request('/api/account','GET',undefined,{headers:{Cookie:''}}),authOnlyEnv);assert.deepEqual(await response.json(),{configured:true,serviceConfigured:false,user:null,profile:null});assert.equal(h.calls.length,0);
 for(const partial of [{SUPABASE_URL:env.SUPABASE_URL},{SUPABASE_PUBLISHABLE_KEY:modernEnv.SUPABASE_PUBLISHABLE_KEY}])assert.deepEqual(await(await accountAPI(request(),partial)).json(),{configured:false,user:null,profile:null});
});
test('signin signup and confirmation read the owner profile with the validated user token without a server key',async()=>{
 for(const action of ['signin','signup','confirm']){
  const h=harness(),body=action==='confirm'?{accessToken:'good',refreshToken:'refresh'}:{email:'ana@example.com',password:'password1',displayName:'Ana'};
  const response=await accountAPI(request('/api/account/'+action,'POST',body),authOnlyEnv),data=await response.json();assert.equal(response.status,action==='signup'?201:200);assert.equal(data.configured,true);assert.equal(data.serviceConfigured,false);assert.equal(data.user.id,uid);assert.equal(data.profile.id,uid);assert.equal(data.profile.is_premium,false);assert.match(response.headers.get('set-cookie'),/HttpOnly/);
  const validation=h.calls.findIndex(c=>c.path==='/auth/v1/user'),profile=h.calls.findIndex(c=>c.path==='/rest/v1/profiles');assert.ok(validation>=0&&profile>validation);assert.equal(h.calls[profile].headers.get('apikey'),modernEnv.SUPABASE_PUBLISHABLE_KEY);assert.equal(h.calls[profile].headers.get('authorization'),'Bearer good');assert.equal(h.calls[profile].url.searchParams.get('id'),'eq.'+uid);assert.ok(!h.calls.some(c=>c.path.includes('/rpc/')||c.path.startsWith('/storage/')));
 }
});
test('a public-key-only session revalidates JWTs and filters profile reads by the validated owner',async()=>{
 const h=harness();for(let i=0;i<2;i++){const response=await accountAPI(request('/api/account?id='+other),authOnlyEnv),data=await response.json();assert.equal(response.status,200);assert.equal(data.profile.id,uid);assert.equal(data.serviceConfigured,false);}
 assert.equal(h.calls.filter(c=>c.path==='/auth/v1/user').length,2);assert.ok(h.calls.filter(c=>c.path==='/rest/v1/profiles').every(c=>c.url.searchParams.get('id')==='eq.'+uid&&c.headers.get('authorization')==='Bearer good'));
 const invalid=harness({invalidUser:true});const denied=await accountAPI(request('/api/account/signin','POST',{email:'ana@example.com',password:'password1'}),authOnlyEnv);assert.equal(denied.status,401);assert.equal(denied.headers.get('set-cookie'),null);assert.ok(!invalid.calls.some(c=>c.path==='/rest/v1/profiles'));
});
test('a refreshed public-key-only session uses the renewed JWT for its owner profile',async()=>{
 const h=harness();const response=await accountAPI(request('/api/account','GET',undefined,{headers:{Cookie:stored('expired')}}),authOnlyEnv),data=await response.json();assert.equal(response.status,200);assert.equal(data.serviceConfigured,false);assert.equal(data.profile.id,uid);assert.equal(h.calls.find(c=>c.path==='/rest/v1/profiles').headers.get('authorization'),'Bearer fresh');
});
test('private profile writes and memory operations fail before any privileged request when the server key is missing',async()=>{
 const h=harness({profile:{is_premium:true}});
 for(const [path,method,body] of [['/api/account/profile','PATCH',{petId:'capybara'}],['/api/memories','GET',undefined],['/api/memories','POST',photo],['/api/memories/'+mid,'DELETE',undefined]]){
  const response=await accountAPI(request(path,method,body),authOnlyEnv);assert.equal(response.status,503);assert.match((await response.json()).error,/pendiente de configuración/);
 }
 assert.ok(h.calls.every(c=>c.path==='/auth/v1/user'||c.path==='/rest/v1/profiles'));assert.ok(h.calls.filter(c=>c.path==='/rest/v1/profiles').every(c=>c.method==='GET'&&c.headers.get('apikey')===modernEnv.SUPABASE_PUBLISHABLE_KEY));assert.equal(h.objects.length,0);assert.equal(h.rows.length,0);assert.equal(h.profile.pet_id,null);
});
test('a missing server key does not allow a browser to forge Premium or another owner profile',async()=>{
 const h=harness();assert.equal((await accountAPI(request('/api/account/profile','PATCH',{is_premium:true}),authOnlyEnv)).status,400);assert.equal((await accountAPI(request('/api/memories','POST',{...photo,is_premium:true}),authOnlyEnv)).status,403);assert.equal(h.profile.is_premium,false);assert.ok(!h.calls.some(c=>c.path.includes('/rpc/')||c.path.startsWith('/storage/')));
 const forged=await accountAPI(request('/api/account','GET',undefined,{headers:{Cookie:stored('forged','')}}),authOnlyEnv);assert.equal((await forged.json()).user,null);assert.match(forged.headers.get('set-cookie'),/Max-Age=0/);
 const foreign=harness({profile:{id:other,is_premium:true}});const response=await accountAPI(request(),authOnlyEnv);assert.equal(response.status,503);assert.ok(!(await response.text()).includes(other));assert.ok(!foreign.calls.some(c=>c.path.includes('/rpc/')));
});
test('payment options show ten soles, a card demo and manual Yape while Plin remains pending',async()=>{
 const h=harness();const response=await accountAPI(request('/api/payments/options'),{}),data=await response.json();assert.equal(response.status,200);assert.equal(response.headers.get('cache-control'),'no-store');assert.equal(data.configured,false);assert.equal(data.price,10);assert.equal(data.currency,'PEN');assert.equal(data.status,'pending');
 assert.deepEqual(data.usdEstimate,{amount:2.89,rate:3.465,asOf:'2026-11-27',source:'https://estadisticas.bcrp.gob.pe/estadisticas/series/diarias/PD04640PD/html'});assert.equal(data.usdEstimate.amount,Math.round(data.price/data.usdEstimate.rate*100)/100);
 assert.deepEqual(data.methods,[{id:'card',name:'Tarjeta',mode:'demo',available:true},{id:'yape',name:'Yape',mode:'manual',number:'995451667',available:true},{id:'plin',name:'Plin',mode:'pending',available:false}]);assert.match(data.message,/verificación manual/);assert.match(data.message,/no activa Premium/);assert.equal(data.billingPeriod,undefined);assert.equal(h.calls.length,0);
});
test('selecting a payment or claiming it was paid cannot grant Premium or process a charge',async()=>{
 const h=harness();assert.equal((await accountAPI(request('/api/payments/options?method=yape&status=paid'),env)).status,200);assert.equal(h.profile.is_premium,false);assert.equal(h.calls.length,0);
 for(const body of [{is_premium:true},{paymentMethod:'yape',paymentStatus:'paid'}])assert.equal((await accountAPI(request('/api/account/profile','PATCH',body),env)).status,400);
 assert.equal((await accountAPI(request('/api/payments/options','POST',{method:'card',status:'paid'}),env)).status,404);assert.equal(h.profile.is_premium,false);assert.ok(!h.calls.some(c=>c.path.includes('/rpc/')||c.method!=='GET'));
});
test('cross-origin and missing-origin mutations are rejected before provider access',async()=>{
 let called=false;globalThis.fetch=async()=>{called=true;throw Error()};
 assert.equal((await accountAPI(request('/api/account/signin','POST',{}, {headers:{Origin:'https://evil.example'}}),env)).status,403);
 const missing=request('/api/account/signout','POST',{});missing.headers.delete('origin');assert.equal((await accountAPI(missing,env)).status,403);assert.equal(called,false);
});
test('invalid account cookie cannot manufacture an authenticated user',async()=>{
 const h=harness();const response=await accountAPI(request('/api/account','GET',undefined,{headers:{Cookie:stored('forged','')}}),env);const data=await response.json();assert.equal(data.user,null);assert.match(response.headers.get('set-cookie'),/Max-Age=0/);assert.equal(h.calls.filter(c=>c.path==='/rest/v1/profiles').length,0);
});
test('validated session does not expose tokens or service keys',async()=>{
 const h=harness();const response=await accountAPI(request(),env),text=await response.text(),data=JSON.parse(text);assert.equal(data.user.id,uid);assert.equal(data.profile.is_premium,false);assert.ok(!text.includes('test-private'));assert.ok(!text.includes('refresh'));assert.equal(h.calls[0].headers.get('apikey'),'test-anon');
});
test('modern signup uses only the publishable apikey and exposes no configured keys',async()=>{
 const h=harness({confirmation:true});const response=await accountAPI(request('/api/account/signup','POST',{email:'ana@example.com',password:'password1',displayName:'Ana'}),modernEnv),text=await response.text();
 assert.equal(response.status,202);assert.equal(JSON.parse(text).configured,true);assert.equal(h.calls.length,1);assert.equal(h.calls[0].headers.get('apikey'),modernEnv.SUPABASE_PUBLISHABLE_KEY);assert.equal(h.calls[0].headers.get('authorization'),null);
 for(const key of [modernEnv.SUPABASE_PUBLISHABLE_KEY,modernEnv.SUPABASE_SECRET_KEY])assert.ok(!text.includes(key));
});
test('modern keys take precedence and GetUser keeps the separate user bearer token',async()=>{
 const h=harness();const response=await accountAPI(request(),{...env,...modernEnv}),text=await response.text();assert.equal(response.status,200);assert.equal(JSON.parse(text).user.id,uid);
 const userCall=h.calls.find(c=>c.path==='/auth/v1/user'),profileCall=h.calls.find(c=>c.path==='/rest/v1/profiles');
 assert.equal(userCall.headers.get('apikey'),modernEnv.SUPABASE_PUBLISHABLE_KEY);assert.equal(userCall.headers.get('authorization'),'Bearer good');assert.equal(profileCall.headers.get('apikey'),modernEnv.SUPABASE_PUBLISHABLE_KEY);assert.equal(profileCall.headers.get('authorization'),'Bearer good');assert.equal(JSON.parse(text).serviceConfigured,true);
 for(const key of [modernEnv.SUPABASE_PUBLISHABLE_KEY,modernEnv.SUPABASE_SECRET_KEY,env.SUPABASE_ANON_KEY,env.SUPABASE_SERVICE_ROLE_KEY])assert.ok(!text.includes(key));
});
test('modern privileged profile RPC and storage operations never send API keys as bearer tokens',async()=>{
 const h=harness({profile:{is_premium:true},secretKey:modernEnv.SUPABASE_SECRET_KEY});
 assert.equal((await accountAPI(request('/api/account/profile','PATCH',{petId:'toucan',theme:'rosa'}),modernEnv)).status,200);
 const created=await accountAPI(request('/api/memories','POST',photo),modernEnv);assert.equal(created.status,201);const memory=(await created.json()).memory;
 assert.equal((await accountAPI(request('/api/memories'),modernEnv)).status,200);assert.equal((await accountAPI(request('/api/memories/'+memory.id,'DELETE'),modernEnv)).status,200);
 const privileged=h.calls.filter(c=>(c.path.startsWith('/rest/v1/')&&c.path!=='/rest/v1/profiles')||c.path.startsWith('/storage/v1/'));assert.ok(privileged.some(c=>c.path.includes('/rpc/')));assert.ok(privileged.some(c=>c.path.includes('/object/sign/')));assert.ok(privileged.some(c=>c.method==='DELETE'));
 for(const call of privileged){assert.equal(call.headers.get('apikey'),modernEnv.SUPABASE_SECRET_KEY);assert.equal(call.headers.get('authorization'),null);}
 for(const call of h.calls.filter(c=>c.path==='/auth/v1/user')){assert.equal(call.headers.get('apikey'),modernEnv.SUPABASE_PUBLISHABLE_KEY);assert.equal(call.headers.get('authorization'),'Bearer good');}
});
test('modern refresh sends an apikey without bearer and validates the renewed user JWT',async()=>{
 const h=harness();const response=await accountAPI(request('/api/account','GET',undefined,{headers:{Cookie:stored('expired')}}),modernEnv);assert.equal(response.status,200);
 const renewal=h.calls.find(c=>c.url.searchParams.get('grant_type')==='refresh_token');assert.equal(renewal.headers.get('apikey'),modernEnv.SUPABASE_PUBLISHABLE_KEY);assert.equal(renewal.headers.get('authorization'),null);assert.ok(h.calls.some(c=>c.path==='/auth/v1/user'&&c.headers.get('authorization')==='Bearer fresh'));assert.match(response.headers.get('set-cookie'),/HttpOnly/);
});
test('legacy key fallback retains bearer compatibility for Auth and service access',async()=>{
 const h=harness({confirmation:true});assert.equal((await accountAPI(request('/api/account/signup','POST',{email:'ana@example.com',password:'password1'}),env)).status,202);assert.equal(h.calls[0].headers.get('authorization'),'Bearer test-anon');
 assert.equal((await accountAPI(request(),env)).status,200);const profile=h.calls.find(c=>c.path==='/rest/v1/profiles');assert.equal(profile.headers.get('apikey'),env.SUPABASE_ANON_KEY);assert.equal(profile.headers.get('authorization'),'Bearer good');
 assert.equal((await accountAPI(request('/api/account/profile','PATCH',{petId:'squirrel'}),env)).status,200);const privileged=h.calls.find(c=>c.path.includes('/rpc/'));assert.equal(privileged.headers.get('apikey'),env.SUPABASE_SERVICE_ROLE_KEY);assert.equal(privileged.headers.get('authorization'),'Bearer test-private');
});
test('an API key supplied as a confirmation token is never used as a bearer session',async()=>{
 for(const token of [modernEnv.SUPABASE_PUBLISHABLE_KEY,modernEnv.SUPABASE_SECRET_KEY]){
  const h=harness();const response=await accountAPI(request('/api/account/confirm','POST',{accessToken:token,refreshToken:'fixture'}),modernEnv);assert.equal(response.status,401);assert.equal(response.headers.get('set-cookie'),null);assert.ok(h.calls.every(call=>call.headers.get('authorization')===null));assert.ok(!h.calls.some(call=>call.path.startsWith('/rest/v1/')));
 }
});
test('expired access token refreshes through Auth and sets HttpOnly secure cookie',async()=>{
 const h=harness();const response=await accountAPI(request('/api/account','GET',undefined,{headers:{Cookie:stored('expired')}}),env);assert.equal(response.status,200);assert.equal((await response.json()).user.id,uid);const cookie=response.headers.get('set-cookie');assert.match(cookie,/HttpOnly/);assert.match(cookie,/SameSite=Lax/);assert.match(cookie,/; Secure/);assert.ok(h.calls.some(c=>c.url.searchParams.get('grant_type')==='refresh_token'));
});
test('signup with confirmation returns no session and safe redirect',async()=>{
 const h=harness({confirmation:true});const response=await accountAPI(request('/api/account/signup','POST',{email:'ANA@example.com',password:'password1',displayName:'Ana',is_premium:true}),env);assert.equal(response.status,202);assert.equal((await response.json()).confirmationRequired,true);assert.equal(response.headers.get('set-cookie'),null);const call=h.calls.find(c=>c.path==='/auth/v1/signup');assert.equal(call.url.searchParams.get('redirect_to'),'https://turismo.example/');assert.deepEqual(call.body.data,{display_name:'Ana'});
});
test('signin verifies Auth user before returning a session',async()=>{
 harness();const response=await accountAPI(request('/api/account/signin','POST',{email:'ana@example.com',password:'password1'}),env);assert.equal(response.status,200);assert.match(response.headers.get('set-cookie'),/ts_session=/);assert.ok(!(await response.text()).includes('access_token'));
});
test('confirmation rejects forged tokens without cookies',async()=>{
 harness();const response=await accountAPI(request('/api/account/confirm','POST',{accessToken:'forged',refreshToken:'r'}),env);assert.equal(response.status,401);assert.equal(response.headers.get('set-cookie'),null);
});
test('signout deletes the HttpOnly cookie and calls Auth revocation',async()=>{
 const h=harness();const response=await accountAPI(request('/api/account/signout','POST',{}),env);assert.equal(response.status,200);assert.match(response.headers.get('set-cookie'),/Max-Age=0/);assert.ok(h.calls.some(c=>c.path==='/auth/v1/logout'));
});
test('signout clears local session even if Auth is unavailable',async()=>{
 globalThis.fetch=async()=>{throw Error('Provider unavailable')};const response=await accountAPI(request('/api/account/signout','POST',{}),env);assert.equal(response.status,200);assert.match(response.headers.get('set-cookie'),/Max-Age=0/);
});
test('first pet selection is persisted by the atomic service-only RPC',async()=>{
 const h=harness();const response=await accountAPI(request('/api/account/profile','PATCH',{petId:'squirrel'}),env);assert.equal(response.status,200);assert.equal((await response.json()).profile.pet_id,'squirrel');assert.equal(h.profile.is_premium,false);
});
test('capybara first choice receives its catalog name and stays permanent for a basic account',async()=>{
 const h=harness();const response=await accountAPI(request('/api/account/profile','PATCH',{petId:'capybara'}),env);assert.equal(response.status,200);const profile=(await response.json()).profile;assert.equal(profile.pet_id,'capybara');assert.equal(profile.pet_name,'Rumi');assert.equal(profile.is_premium,false);
 assert.deepEqual(h.calls.find(c=>c.path.includes('/rpc/')).body,{p_user_id:uid,p_changes:{petId:'capybara'}});assert.equal((await accountAPI(request('/api/account/profile','PATCH',{petId:'coati'}),env)).status,403);assert.equal((await accountAPI(request('/api/account/profile','PATCH',{petName:'Nuevo nombre'}),env)).status,403);assert.equal(h.profile.pet_name,'Rumi');
});
test('capybara changes and custom names require the database Premium flag',async()=>{
 const basic=harness({profile:{pet_id:'coati'}});assert.equal((await accountAPI(request('/api/account/profile','PATCH',{petId:'capybara'}),env)).status,403);assert.equal((await accountAPI(request('/api/account/profile','PATCH',{petId:'capybara',is_premium:true}),env)).status,400);assert.equal(basic.profile.pet_id,'coati');
 const premium=harness({profile:{pet_id:'coati',is_premium:true}});const response=await accountAPI(request('/api/account/profile','PATCH',{petId:'capybara',petName:'Mi Rumi'}),env);assert.equal(response.status,200);assert.equal((await response.json()).profile.pet_name,'Mi Rumi');assert.equal(premium.profile.pet_id,'capybara');
});
test('base user cannot switch pet or customize palette',async()=>{
 harness({profile:{pet_id:'squirrel'}});assert.equal((await accountAPI(request('/api/account/profile','PATCH',{petId:'toucan'}),env)).status,403);assert.equal((await accountAPI(request('/api/account/profile','PATCH',{theme:'rosa'}),env)).status,403);
});
test('premium selection accepts allowed preferences without trusting browser plan flags',async()=>{
 harness({profile:{pet_id:'squirrel',is_premium:true}});const response=await accountAPI(request('/api/account/profile','PATCH',{petId:'toucan',petName:'Luna',theme:'lavanda',voice:'Voz local'}),env);assert.equal(response.status,200);const data=await response.json();assert.equal(data.profile.pet_id,'toucan');assert.equal(data.profile.theme,'lavanda');
});
test('profile rejects entitlement and owner injections before RPC',async()=>{
 const h=harness();for(const body of [{is_premium:true},{id:other,petId:'toucan'},{theme:'javascript:alert(1)'},{petId:'unknown'},{petName:''}])assert.equal((await accountAPI(request('/api/account/profile','PATCH',body),env)).status,400);assert.ok(!h.calls.some(c=>c.path.endsWith('update_tourism_profile')));
});
test('anonymous requests cannot read or upload account memories',async()=>{
 const h=harness();for(const method of ['GET','POST'])assert.equal((await accountAPI(request('/api/memories',method,method==='POST'?photo:undefined,{headers:{Cookie:''}}),env)).status,401);assert.equal(h.calls.length,0);
});
test('basic account cannot upload photographs even with a premium property',async()=>{
 const h=harness();assert.equal((await accountAPI(request('/api/memories','POST',{...photo,is_premium:true}),env)).status,403);assert.ok(!h.calls.some(c=>c.path.startsWith('/storage/')));
});
test('premium capture uses validated district and private per-user object path',async()=>{
 const h=harness({profile:{is_premium:true}});const response=await accountAPI(request('/api/memories','POST',photo),env);assert.equal(response.status,201);const memory=(await response.json()).memory;assert.equal(memory.district,'Satipo');assert.equal(memory.caption,'Mi viaje');assert.match(memory.imageUrl,/^https:\/\/test\.supabase\.co\/storage\/v1\/object\/sign/);assert.equal(h.rows[0].user_id,uid);assert.ok(h.rows[0].object_path.startsWith(uid+'/'));const upload=h.calls.find(c=>c.method==='POST'&&c.path.startsWith('/storage/v1/object/recuerdos/'));assert.equal(upload.headers.get('x-upsert'),'false');
});
test('capture rejects inaccurate GPS, wrong image type and invalid JPEG bytes',async()=>{
 const h=harness({profile:{is_premium:true}});for(const invalid of [{...photo,accuracy:201},{...photo,accuracy:0},{...photo,lat:'-11.25'},{...photo,image:'data:image/png;base64,aGVsbG8='},{...photo,image:'data:image/jpeg;base64,aGVsbG8='}])assert.equal((await accountAPI(request('/api/memories','POST',invalid),env)).status,400);assert.ok(!h.calls.some(c=>c.path.startsWith('/storage/')));
});
test('capture rejects unconfigured, outside and conflicting district geofences',async()=>{
 const h=harness({profile:{is_premium:true}});assert.equal((await accountAPI(request('/api/memories','POST',photo),{...env,SATIPO_GEOFENCE:()=>({configured:false,inside:false})})).status,503);assert.equal((await accountAPI(request('/api/memories','POST',photo),{...env,SATIPO_GEOFENCE:()=>({inside:false})})).status,422);assert.equal((await accountAPI(request('/api/memories','POST',{...photo,district:'Mazamari'}),env)).status,422);assert.ok(!h.calls.some(c=>c.path.startsWith('/storage/')));
});
test('failed metadata insert cleans up the uploaded private object',async()=>{
 const h=harness({profile:{is_premium:true},insertFails:true});assert.equal((await accountAPI(request('/api/memories','POST',photo),env)).status,503);assert.equal(h.objects.length,1);assert.ok(h.objects[0].startsWith(uid+'/'));
});
test('network failure while registering a photo attempts private object cleanup',async()=>{
 const h=harness({profile:{is_premium:true},insertThrows:true});assert.equal((await accountAPI(request('/api/memories','POST',photo),env)).status,503);assert.equal(h.objects.length,1);
});
test('memory listing filters ownership and issues temporary signed URLs',async()=>{
 const h=harness({rows:[{id:mid,user_id:uid,object_path:uid+'/mine.jpg',lat:-11,lng:-74,accuracy:10,district:'Satipo'},{id:'foreign',user_id:other,object_path:other+'/private.jpg'}]});const response=await accountAPI(request('/api/memories'),env),data=await response.json();assert.equal(data.memories.length,1);assert.equal(data.memories[0].id,mid);assert.ok(!JSON.stringify(data).includes(other));assert.equal(h.calls.find(c=>c.path.includes('/object/sign/')).body.expiresIn,900);
});
test('another user memory ID cannot delete an object',async()=>{
 const h=harness({rows:[{id:mid,user_id:other,object_path:other+'/private.jpg'}]});assert.equal((await accountAPI(request('/api/memories?id='+mid,'DELETE'),env)).status,404);assert.equal(h.objects.length,0);assert.equal(h.rows.length,1);
});
test('own memory deletion removes object and metadata',async()=>{
 const h=harness({rows:[{id:mid,user_id:uid,object_path:uid+'/mine.jpg'}]});assert.equal((await accountAPI(request('/api/memories/'+mid,'DELETE'),env)).status,200);assert.deepEqual(h.objects,[uid+'/mine.jpg']);assert.equal(h.rows.length,0);
});
test('object cleanup failure preserves the metadata needed for retry',async()=>{
 const h=harness({rows:[{id:mid,user_id:uid,object_path:uid+'/mine.jpg'}],deleteObjectFails:true});assert.equal((await accountAPI(request('/api/memories/'+mid,'DELETE'),env)).status,503);assert.equal(h.rows.length,1);assert.ok(!h.calls.some(c=>c.path==='/rest/v1/memories'&&c.method==='DELETE'));
});
test('GeoJSON polygon holes and multipolygons prevent bounding-box false matches',()=>{
 const geography={features:[{properties:{district:'Satipo'},geometry:{type:'Polygon',coordinates:[[[0,0],[10,0],[10,10],[0,10],[0,0]],[[4,4],[6,4],[6,6],[4,6],[4,4]]]}},{properties:{name:'Río Negro'},geometry:{type:'MultiPolygon',coordinates:[[[[20,20],[22,20],[22,22],[20,22],[20,20]]],[[[30,30],[32,30],[32,32],[30,32],[30,30]]]]}}]};
 assert.equal(districtFromGeoJSON(geography,2,2).district,'Satipo');assert.equal(districtFromGeoJSON(geography,5,5).inside,false);assert.equal(districtFromGeoJSON(geography,21,21).district,'Río Negro');assert.equal(districtFromGeoJSON(geography,31,31).district,'Río Negro');assert.equal(districtFromGeoJSON(geography,25,25).inside,false);
});
test('auth rate limit bounds repeated malformed signup attempts',async()=>{
 globalThis.fetch=async()=>{throw Error('No external request expected')};let response;for(let i=0;i<21;i++)response=await accountAPI(request('/api/account/signup','POST',{email:'bad',password:'short'},{headers:{'cf-connecting-ip':'rate-limit-test'}}),env);assert.equal(response.status,429);
});
