import test,{afterEach} from 'node:test';
import assert from 'node:assert/strict';
import {accountAPI} from '../server/accounts.mjs';
import {createTourismPrivateHandler} from '../supabase/functions/tourism-private/handler.mjs';
const originalFetch=globalThis.fetch;
afterEach(()=>{globalThis.fetch=originalFetch;});
const USER='11111111-1111-4111-8111-111111111111',OTHER='22222222-2222-4222-8222-222222222222',ID='33333333-3333-4333-8333-333333333333';
const token=[Buffer.from(JSON.stringify({alg:'ES256',typ:'JWT'})).toString('base64url'),Buffer.from(JSON.stringify({sub:USER,role:'authenticated'})).toString('base64url'),'fixture-signature'].join('.');
const PUBLIC='sb_publishable_payment_test',SECRET='sb_secret_edge_payment_test',UNUSED_BFF_SECRET='sb_secret_never_forwarded_bff_test';
const SUPABASE='https://payment-fixture.supabase.co',EDGE=SUPABASE+'/functions/v1/tourism-private',APP='https://turismo-satipo.example';
const cookie='ts_session='+Buffer.from(JSON.stringify({a:token,r:'refresh-must-stay-in-bff'})).toString('base64url');
const row={id:ID,userId:USER,method:'yape',amountCents:1000,currency:'PEN',operationNumber:'12345678',payerName:'Ana Prueba',paymentDate:'2020-01-02',status:'pending',createdAt:'2026-12-02T12:00:00Z',reviewedAt:null,reviewNote:''};
const receipt={method:'yape',operationNumber:'12345678',payerName:'Ana Prueba',paymentDate:'2020-01-02'};
function fixture(options={}){
 const calls=[],profile={id:USER,display_name:'Ana',pet_id:'squirrel',pet_name:'Kiri',theme:'selva',voice:'',is_premium:false};
 const edgeEnv={SUPABASE_URL:SUPABASE,SUPABASE_PUBLISHABLE_KEY:PUBLIC,SUPABASE_SECRET_KEY:SECRET,NODE_ENV:'production'};
 const bffEnv={...edgeEnv,SUPABASE_SECRET_KEY:UNUSED_BFF_SECRET,SUPABASE_PRIVATE_FUNCTION_URL:EDGE};
 const handle=createTourismPrivateHandler(accountAPI,edgeEnv);
 globalThis.fetch=async(input,init={})=>{
  const url=new URL(input),headers=new Headers(init.headers),method=init.method||'GET';
  const body=typeof init.body==='string'?JSON.parse(init.body):undefined;
  const call={url:url.href,path:url.pathname,headers,method,body};calls.push(call);
  assert.equal(url.origin,SUPABASE,'requests must stay on the fixed Supabase project');
  if(url.pathname==='/functions/v1/tourism-private'){
   assert.equal(headers.get('apikey'),PUBLIC);assert.equal(headers.get('authorization'),'Bearer '+token);
   assert.equal(headers.get('cookie'),null);assert.equal(headers.get('origin'),null);
   assert.equal(headers.get('x-privileged-test'),null);assert.equal(init.redirect,'error');
   assert.ok(!JSON.stringify(init).includes(UNUSED_BFF_SECRET));assert.ok(!JSON.stringify(init).includes('refresh-must-stay-in-bff'));
   return handle(new Request(url,init));
  }
  if(url.pathname==='/auth/v1/user'){
   assert.equal(headers.get('apikey'),PUBLIC);
   return headers.get('authorization')==='Bearer '+token&&!options.invalidToken?Response.json({id:USER,email:'ana@example.com'}):Response.json({error:'invalid token'},{status:401});
  }
  if(url.pathname==='/rest/v1/profiles'){
   assert.equal(headers.get('apikey'),PUBLIC);assert.equal(headers.get('authorization'),'Bearer '+token);assert.equal(url.searchParams.get('id'),'eq.'+USER);
   return Response.json(options.foreignProfile?[{...profile,id:OTHER}]:[profile]);
  }
  assert.equal(headers.get('apikey'),SECRET,'only the Edge runtime key may reach privileged RPCs');assert.equal(headers.get('authorization'),null);assert.equal(method,'POST');
  if(url.pathname==='/rest/v1/rpc/tourism_payment_status'){assert.deepEqual(body,{p_user_id:USER});return Response.json({isAdmin:options.admin===true,paymentRequests:[{...row}]});}
  if(url.pathname==='/rest/v1/rpc/create_tourism_payment'){
   assert.deepEqual(body,{p_user_id:USER,p_method:'yape',p_operation_number:'12345678',p_payer_name:'Ana Prueba',p_payment_date:'2020-01-02',p_amount_cents:1000,p_currency:'PEN'});
   return Response.json({paymentRequest:{...row}});
  }
  if(url.pathname==='/rest/v1/rpc/list_tourism_payments'){
   assert.deepEqual(body,{p_actor_id:USER});return options.admin?Response.json({paymentRequests:[row]}):Response.json({code:'42501',message:'administrator required'},{status:403});
  }
  if(url.pathname==='/rest/v1/rpc/review_tourism_payment'){
   assert.equal(body.p_actor_id,USER);assert.equal(body.p_request_id,ID);
   if(!options.admin)return Response.json({code:'42501',message:'administrator required'},{status:403});
   const approved=body.p_decision==='approve';profile.is_premium=approved;
   return Response.json({paymentRequest:{...row,status:approved?'approved':'rejected',reviewedAt:'2026-12-02T15:00:00Z',reviewNote:body.p_note},premiumActivated:approved});
  }
  throw Error('Unexpected provider request '+url.pathname);
 };
 const request=(path='/api/payments',method='GET',body,headers={})=>new Request(APP+path,{method,headers:{Cookie:cookie,Origin:APP,'sec-fetch-site':'same-origin','x-privileged-test':UNUSED_BFF_SECRET,...(body===undefined?{}:{'Content-Type':'application/json'}),...headers},...(body===undefined?{}:{body:JSON.stringify(body)})});
 const run=(path,method,body,headers,env=bffEnv)=>accountAPI(request(path,method,body,headers),env);
 return {calls,profile,handle,run,request,bffEnv,edgeEnv};
}
const rpcCalls=f=>f.calls.filter(c=>c.path.startsWith('/rest/v1/rpc/'));
async function safeJSON(response){const text=await response.text();assert.equal(response.headers.get('cache-control'),'no-store');for(const secret of [PUBLIC,SECRET,UNUSED_BFF_SECRET,token,'refresh-must-stay-in-bff'])assert.ok(!text.includes(secret));return JSON.parse(text);}

test('BFF own-payment GET traverses the actual Edge and core, preserving the allowed private payload',async()=>{
 const f=fixture(),response=await f.run(),data=await safeJSON(response);assert.equal(response.status,200);assert.equal(data.isAdmin,false);assert.deepEqual(data.paymentRequests,[row]);assert.equal(f.calls.filter(c=>c.path==='/functions/v1/tourism-private').length,1);assert.equal(f.calls.filter(c=>c.path==='/auth/v1/user').length,3);assert.equal(f.calls.filter(c=>c.path==='/rest/v1/profiles').length,1);assert.deepEqual(rpcCalls(f).map(c=>c.path),['/rest/v1/rpc/tourism_payment_status']);
});
test('BFF POST creates a pending request through Edge and leaves the basic account unchanged',async()=>{
 const f=fixture(),response=await f.run('/api/payments','POST',receipt),data=await safeJSON(response);assert.equal(response.status,201);assert.equal(data.paymentRequest.status,'pending');assert.equal(data.premiumActivated,undefined);assert.equal(f.profile.is_premium,false);assert.deepEqual(rpcCalls(f).map(c=>c.path),['/rest/v1/rpc/create_tourism_payment']);
});
test('non-admin review reaches the database with the authenticated actor and returns its denial',async()=>{
 const f=fixture(),response=await f.run(`/api/payments/${ID}/review`,'POST',{decision:'approve',note:'Intento'}),data=await safeJSON(response);assert.equal(response.status,403);assert.match(data.error,/administradora/);assert.equal(f.profile.is_premium,false);assert.equal(rpcCalls(f).length,1);assert.equal(rpcCalls(f)[0].body.p_actor_id,USER);
});
test('non-admin cannot list other accounts payments through the admin resource',async()=>{
 const f=fixture(),response=await f.run('/api/payments/admin'),data=await safeJSON(response);assert.equal(response.status,403);assert.equal(data.paymentRequests,undefined);assert.deepEqual(rpcCalls(f)[0].body,{p_actor_id:USER});
});
test('only the approved database result activates Premium across BFF and actual Edge adapter',async()=>{
 const f=fixture({admin:true}),response=await f.run(`/api/payments/${ID}/review`,'POST',{decision:'approve',note:'Ingreso revisado'}),data=await safeJSON(response);assert.equal(response.status,200);assert.equal(data.paymentRequest.status,'approved');assert.equal(data.premiumActivated,true);assert.equal(f.profile.is_premium,true);assert.equal(f.calls.find(c=>c.path==='/functions/v1/tourism-private').url,EDGE+'?resource=payment-review&id='+ID);
});
test('malicious extra owner, amount, card and Premium fields are rejected before database mutations',async()=>{
 for(const extra of [{userId:OTHER},{isPremium:true},{amountCents:1},{cardNumber:'4111111111111111'},{status:'approved'}]){
  const f=fixture(),response=await f.run('/api/payments','POST',{...receipt,...extra});assert.equal(response.status,400);assert.equal(rpcCalls(f).length,0);assert.equal(f.profile.is_premium,false);await safeJSON(response);
 }
 const f=fixture({admin:true}),response=await f.run(`/api/payments/${ID}/review`,'POST',{decision:'approve',p_actor_id:OTHER});assert.equal(response.status,400);assert.equal(rpcCalls(f).length,0);
});
test('BFF cookie authentication is required and a cookie cannot replace an Edge bearer',async()=>{
 const f=fixture(),response=await f.run('/api/payments','GET',undefined,{Cookie:''});assert.equal(response.status,401);assert.equal(f.calls.length,0);
 const direct=await f.handle(new Request(EDGE+'?resource=payments',{headers:{Cookie:cookie,apikey:PUBLIC}}));assert.equal(direct.status,401);assert.equal(f.calls.length,0);await safeJSON(direct);
});
test('cross-site payment submission fails before Auth or Edge even with a valid cookie',async()=>{
 const f=fixture(),response=await f.run('/api/payments','POST',receipt,{Origin:'https://attacker.example','sec-fetch-site':'cross-site'});assert.equal(response.status,403);assert.equal(f.calls.length,0);await safeJSON(response);
});
test('an untrusted Edge destination cannot receive the JWT, BFF key or receipt',async()=>{
 for(const target of ['https://attacker.example/functions/v1/tourism-private',EDGE+'?target=evil',SUPABASE+'/functions/v1/untrusted']){
  const f=fixture(),env={...f.bffEnv,SUPABASE_SECRET_KEY:undefined,SUPABASE_PRIVATE_FUNCTION_URL:target},response=await f.run('/api/payments','POST',receipt,undefined,env);assert.equal(response.status,503);assert.ok(f.calls.every(c=>c.path==='/auth/v1/user'));await safeJSON(response);
 }
});
test('Edge resource and identity parameter allowlists reject untrusted target mappings before authentication',async()=>{
 const f=fixture();for(const query of ['resource=payments&userId='+OTHER,'resource=payments&url=https://attacker.example','resource=payment-review&id=not-a-uuid','resource=payments&resource=payment-admin']){
  const response=await f.handle(new Request(EDGE+'?'+query,{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(receipt)}));assert.ok([400,404].includes(response.status));await safeJSON(response);
 }assert.equal(f.calls.length,0);
});
test('Edge owner RLS check fails closed before a payment service RPC if the profile is not owned',async()=>{
 const f=fixture({foreignProfile:true}),response=await f.run('/api/payments','POST',receipt);assert.equal(response.status,503);assert.equal(rpcCalls(f).length,0);assert.equal(f.profile.is_premium,false);await safeJSON(response);
});
