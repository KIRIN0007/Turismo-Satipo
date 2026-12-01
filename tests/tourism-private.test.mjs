import test,{afterEach} from 'node:test';
import assert from 'node:assert/strict';
import {accountAPI} from '../server/accounts.mjs';
import {createTourismPrivateHandler,edgeEnvironment} from '../supabase/functions/tourism-private/handler.mjs';

const originalFetch=globalThis.fetch;
afterEach(()=>{globalThis.fetch=originalFetch;});
const uid='11111111-1111-4111-8111-111111111111',other='22222222-2222-4222-8222-222222222222',mid='33333333-3333-4333-8333-333333333333';
const jwt=(claims={})=>[Buffer.from(JSON.stringify({alg:'ES256',typ:'JWT'})).toString('base64url'),Buffer.from(JSON.stringify({role:'authenticated',sub:uid,...claims})).toString('base64url'),'fixture-signature'].join('.');
const token=jwt(),forged=jwt({sub:other});
const env={SUPABASE_URL:'https://fixture.supabase.co',SUPABASE_PUBLISHABLE_KEY:'sb_publishable_fixture_only',SUPABASE_SECRET_KEY:'sb_secret_fixture_only',NODE_ENV:'production',SATIPO_GEOFENCE:()=>({configured:true,inside:true,district:'Satipo'})};
const jpeg='data:image/jpeg;base64,'+Buffer.from([255,216,255,217]).toString('base64');
const photo={image:jpeg,lat:-11.25,lng:-74.55,accuracy:15,district:'Satipo',placeId:'satipo-2',caption:'Mi viaje'};
const stored=value=>'ts_session='+Buffer.from(JSON.stringify({a:value,r:'refresh-must-never-be-used'})).toString('base64url');
function request(query='resource=memories',method='GET',body,headers={}){
 return new Request('https://fixture.supabase.co/functions/v1/tourism-private?'+query,{method,headers:{Authorization:'Bearer '+token,...(body===undefined?{}:{'Content-Type':'application/json'}),...headers},...(body===undefined?{}:{body:JSON.stringify(body)})});
}
function harness(options={}){
 const calls=[],profile={id:uid,display_name:'Ana',pet_id:'squirrel',pet_name:'Kiri',theme:'selva',voice:'',is_premium:true,...options.profile};
 const rows=[{id:mid,user_id:uid,object_path:uid+'/'+mid+'.jpg',lat:-11.25,lng:-74.55,accuracy:15,district:'Satipo',caption:'Mi viaje',created_at:'2026-12-01T12:00:00Z'}];
 globalThis.fetch=async(input,init={})=>{
  const url=new URL(input),headers=new Headers(init.headers),method=init.method||'GET';let body;
  if(typeof init.body==='string')body=JSON.parse(init.body);
  const call={url,path:url.pathname,headers,method,body};calls.push(call);
  assert.equal(url.origin,env.SUPABASE_URL);
  if(options.throwProvider)throw Error('private-provider-detail '+env.SUPABASE_SECRET_KEY);
  if(url.pathname==='/auth/v1/user'){
   assert.equal(headers.get('apikey'),options.legacy?'legacy-anon':env.SUPABASE_PUBLISHABLE_KEY);
   return headers.get('authorization')==='Bearer '+token&&!options.invalidToken?Response.json({id:uid,email:'ana@example.com'}):Response.json({error:'invalid token'},{status:401});
  }
  if(url.pathname==='/rest/v1/profiles'){
   assert.equal(headers.get('authorization'),'Bearer '+token);
   assert.equal(headers.get('apikey'),options.legacy?'legacy-anon':env.SUPABASE_PUBLISHABLE_KEY);
   assert.equal(url.searchParams.get('id'),'eq.'+uid);
   return Response.json(profile.id===uid?[profile]:[]);
  }
  assert.equal(headers.get('apikey'),options.legacy?'legacy-service':env.SUPABASE_SECRET_KEY);
  assert.equal(headers.get('authorization'),options.legacy?'Bearer legacy-service':null);
  if(url.pathname==='/rest/v1/rpc/update_tourism_profile'){
   assert.equal(body.p_user_id,uid);
   if(body.p_changes.petId)profile.pet_id=body.p_changes.petId;
   return Response.json(profile);
  }
  if(url.pathname==='/rest/v1/memories'){
   if(method==='GET'){assert.equal(url.searchParams.get('user_id'),'eq.'+uid);return Response.json(rows.filter(row=>!url.searchParams.has('id')||url.searchParams.get('id')==='eq.'+row.id));}
   if(method==='POST'){assert.equal(body.user_id,uid);assert.match(body.object_path,new RegExp('^'+uid+'/'));rows.push(body);return Response.json([body],{status:201});}
   if(method==='DELETE'){assert.equal(url.searchParams.get('user_id'),'eq.'+uid);assert.equal(url.searchParams.get('id'),'eq.'+mid);return new Response(null,{status:204});}
  }
  if(url.pathname.startsWith('/storage/v1/object/sign/'))return Response.json({signedURL:'/object/sign/recuerdos/'+uid+'/photo.jpg?token=temporary-image-link'});
  if(url.pathname.startsWith('/storage/v1/object/recuerdos/')&&method==='POST')return Response.json({Key:url.pathname});
  if(url.pathname==='/storage/v1/object/recuerdos'&&method==='DELETE'){assert.deepEqual(body.prefixes,[uid+'/'+mid+'.jpg']);return Response.json([]);}
  throw Error('Unexpected fixture request '+url.pathname);
 };
 return {calls,profile,rows,handle:createTourismPrivateHandler(accountAPI,options.legacy?{...env,SUPABASE_PUBLISHABLE_KEY:undefined,SUPABASE_SECRET_KEY:undefined,SUPABASE_ANON_KEY:'legacy-anon',SUPABASE_SERVICE_ROLE_KEY:'legacy-service'}:env)};
}
function assertSafe(response,text){
 assert.equal(response.headers.get('cache-control'),'no-store');assert.match(response.headers.get('content-type'),/^application\/json/);
 for(const name of ['set-cookie','access-control-allow-origin','access-control-allow-credentials'])assert.equal(response.headers.get(name),null);
 for(const value of [token,env.SUPABASE_SECRET_KEY,env.SUPABASE_PUBLISHABLE_KEY,'refresh-must-never-be-used'])assert.ok(!text.includes(value));
}

test('GET memories revalidates Auth and owner RLS before service access; external cookies and headers are ignored',async()=>{
 const h=harness(),response=await h.handle(request(undefined,'GET',undefined,{Cookie:stored(forged),Origin:'https://untrusted.example',apikey:'sb_secret_untrusted','sec-fetch-site':'cross-site'})),text=await response.text();
 assert.equal(response.status,200);assert.equal(JSON.parse(text).memories[0].id,mid);assertSafe(response,text);
 assert.deepEqual(h.calls.slice(0,4).map(c=>c.path),['/auth/v1/user','/rest/v1/profiles','/auth/v1/user','/rest/v1/memories']);
});
test('PATCH profile maps only to the existing private RPC and the Auth owner',async()=>{
 const h=harness(),response=await h.handle(request('resource=profile','PATCH',{petId:'capybara'})),text=await response.text();
 assert.equal(response.status,200);assert.equal(JSON.parse(text).profile.pet_id,'capybara');assertSafe(response,text);
 assert.equal(h.calls.filter(c=>c.path==='/auth/v1/user').length,2);assert.ok(h.calls.find(c=>c.path==='/rest/v1/profiles'));
 assert.deepEqual(h.calls.find(c=>c.path.includes('/rpc/')).body,{p_user_id:uid,p_changes:{petId:'capybara'}});
});
test('POST memories uses the existing Premium JPEG and GPS validation before saving under its owner',async()=>{
 const h=harness(),response=await h.handle(request('resource=memories','POST',photo)),text=await response.text();assert.equal(response.status,201);assert.equal(JSON.parse(text).memory.district,'Satipo');assertSafe(response,text);
 assert.ok(h.calls.some(c=>c.path.startsWith('/storage/v1/object/recuerdos/')&&c.method==='POST'));
 assert.equal(h.calls.filter(c=>c.path==='/rest/v1/profiles').length,2);
 const noPremium=harness({profile:{is_premium:false}}),denied=await noPremium.handle(request('resource=memories','POST',photo));assert.equal(denied.status,403);assert.ok(!noPremium.calls.some(c=>c.path.startsWith('/storage/')));
});
test('DELETE maps a UUID to the core and enforces the authenticated owner in both queries',async()=>{
 const h=harness(),response=await h.handle(request('resource=memories&id='+mid,'DELETE'));assert.equal(response.status,200);assert.deepEqual(await response.json(),{ok:true});assert.ok(h.calls.some(c=>c.path==='/rest/v1/memories'&&c.method==='DELETE'));
});
test('missing bearer cannot authenticate with an external cookie or apikey',async()=>{
 const h=harness();for(const authorization of ['',env.SUPABASE_SECRET_KEY,'Basic '+token,'Bearer sb_secret_fixture_only','Bearer '+token+' extra']){
  const response=await h.handle(request(undefined,'GET',undefined,{Authorization:authorization,Cookie:stored(token),apikey:env.SUPABASE_PUBLISHABLE_KEY})),text=await response.text();assert.equal(response.status,401);assertSafe(response,text);
 }assert.equal(h.calls.length,0);
});
test('API-key JWT roles and oversized bearer tokens are rejected without provider requests',async()=>{
 const h=harness();for(const value of [jwt({role:'service_role'}),jwt({role:'anon'}),jwt({sub:'not-a-user-id'}),'a'.repeat(5001)])assert.equal((await h.handle(request(undefined,'GET',undefined,{Authorization:'Bearer '+value}))).status,401);assert.equal(h.calls.length,0);
});
test('forged or expired user JWT is validated by Auth, never refreshed, and emits no cookie',async()=>{
 const h=harness(),response=await h.handle(request(undefined,'GET',undefined,{Authorization:'Bearer '+forged,Cookie:stored(token)})),text=await response.text();assert.equal(response.status,401);assertSafe(response,text);assert.deepEqual(h.calls.map(c=>c.path),['/auth/v1/user']);
});
test('a failed owner RLS profile query cannot reach privileged operations',async()=>{
 const h=harness({profile:{id:other}}),response=await h.handle(request('resource=profile','PATCH',{petId:'coati'})),text=await response.text();assert.equal(response.status,503);assertSafe(response,text);assert.ok(!text.includes(other));assert.deepEqual(h.calls.map(c=>c.path),['/auth/v1/user','/rest/v1/profiles']);
});
test('unknown paths, identity parameters and unsupported method combinations never reach Auth or the core',async()=>{
 const h=harness(),cases=[['resource=profile','GET',404],['resource=account','POST',404],['resource=memories&id='+mid,'GET',404],['resource=memories&id=not-a-uuid','DELETE',400],['resource=memories','DELETE',400],['resource=memories&userId='+other,'GET',400],['resource=memories&url=https://evil.example','GET',400],['resource=memories&resource=profile','GET',400],['resource=memories','OPTIONS',405],['resource=memories','PUT',405]];
 for(const [query,method,status]of cases)assert.equal((await h.handle(request(query,method))).status,status,query+' '+method);
 const extra=new Request('https://fixture.supabase.co/functions/v1/tourism-private/api/account/signup?resource=memories',{headers:{Authorization:'Bearer '+token}});assert.equal((await h.handle(extra)).status,404);assert.equal(h.calls.length,0);
});
test('profile input cannot forge Premium or another owner',async()=>{
 const h=harness();for(const body of [{is_premium:true},{userId:other},{p_user_id:other}])assert.equal((await h.handle(request('resource=profile','PATCH',body))).status,400);assert.ok(!h.calls.some(c=>c.path.includes('/rpc/')));
});
test('declared upload body limits are applied after account validation and before the private operation',async()=>{
 const h=harness(),response=await h.handle(request('resource=memories','POST',photo,{'Content-Length':String(3*1024*1024+1)}));assert.equal(response.status,413);assert.deepEqual(h.calls.map(c=>c.path),['/auth/v1/user','/rest/v1/profiles']);
});
test('streaming upload body limit cancels oversized bodies without trusting Content-Length',async()=>{
 const h=harness();let cancelled=false;
 const body=new ReadableStream({start(controller){controller.enqueue(new Uint8Array(3*1024*1024+1));},cancel(){cancelled=true;}});
 const input=new Request('https://fixture.supabase.co/functions/v1/tourism-private?resource=memories',{method:'POST',headers:{Authorization:'Bearer '+token},body,duplex:'half'}),response=await h.handle(input);
 assert.equal(response.status,413);assert.equal(cancelled,true);assert.deepEqual(h.calls.map(c=>c.path),['/auth/v1/user','/rest/v1/profiles']);
});
test('provider exceptions return a generic JSON error with no keys or raw details',async()=>{
 const h=harness({throwProvider:true}),response=await h.handle(request()),text=await response.text();assert.equal(response.status,503);assertSafe(response,text);assert.ok(!text.includes('private-provider-detail'));
});
test('legacy injected keys work without exposing them to callers',async()=>{
 const h=harness({legacy:true}),response=await h.handle(request()),text=await response.text();assert.equal(response.status,200);assertSafe(response,text);assert.ok(!text.includes('legacy-service'));
});
test('environment reader handles modern dictionaries, legacy fallback and an explicit variable allowlist',()=>{
 const reads=[],values={SUPABASE_URL:env.SUPABASE_URL,SUPABASE_PUBLISHABLE_KEYS:JSON.stringify({default:env.SUPABASE_PUBLISHABLE_KEY}),SUPABASE_SECRET_KEYS:JSON.stringify({default:env.SUPABASE_SECRET_KEY}),SUPABASE_PRIVATE_FUNCTION_URL:'must-not-be-read',UNRELATED_SECRET:'must-not-be-read'};
 const resolved=edgeEnvironment(name=>{reads.push(name);return values[name];});assert.equal(resolved.SUPABASE_PUBLISHABLE_KEY,env.SUPABASE_PUBLISHABLE_KEY);assert.equal(resolved.SUPABASE_SECRET_KEY,env.SUPABASE_SECRET_KEY);assert.ok(!reads.includes('SUPABASE_PRIVATE_FUNCTION_URL'));assert.ok(!reads.includes('UNRELATED_SECRET'));assert.equal(resolved.SUPABASE_PRIVATE_FUNCTION_URL,undefined);
 const legacy=edgeEnvironment(name=>({SUPABASE_URL:env.SUPABASE_URL,SUPABASE_PUBLISHABLE_KEYS:'malformed',SUPABASE_SECRET_KEYS:'[]',SUPABASE_ANON_KEY:'legacy-anon',SUPABASE_SERVICE_ROLE_KEY:'legacy-service'})[name]);assert.equal(legacy.SUPABASE_ANON_KEY,'legacy-anon');assert.equal(legacy.SUPABASE_SERVICE_ROLE_KEY,'legacy-service');
});
test('incomplete runtime configuration fails closed without a provider request',async()=>{
 const h=harness(),handle=createTourismPrivateHandler(accountAPI,{SUPABASE_URL:env.SUPABASE_URL,SUPABASE_PUBLISHABLE_KEY:env.SUPABASE_PUBLISHABLE_KEY});assert.equal((await handle(request())).status,503);assert.equal(h.calls.length,0);
});
