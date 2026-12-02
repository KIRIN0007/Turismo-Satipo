import test from 'node:test';
import assert from 'node:assert/strict';
import {createRoutesAPI} from '../server/routes.mjs';

const place={id:'plaza',name:'Plaza de Satipo',coordinates:{lat:-11.25,lng:-74.64,verified:true,sourceUrl:'https://example.org/inventario',kind:'attraction'}};
const origin={lat:-11.26,lng:-74.65};
const request=(body={destinationId:'plaza',origin},headers={},method='POST')=>new Request('https://satipo.test/api/routes',{method,headers:{origin:'https://satipo.test','content-type':'application/json',...headers},...(['GET','HEAD'].includes(method)?{}:{body:typeof body==='string'?body:JSON.stringify(body)})});
const route=()=>({code:'Ok',routes:[{distance:1250,duration:180,geometry:{type:'LineString',coordinates:[[-74.65,-11.26],[-74.64,-11.25]]}}],waypoints:[{location:[-74.65,-11.26],distance:3},{location:[-74.64,-11.25],distance:600}]});
const api=options=>createRoutesAPI({loadPlaces:async()=>[place,{id:'unknown',name:'Café local'}],fetchImpl:async()=>Response.json(route()),...options});

test('only accepts same-site POST requests and never calls provider for rejected input',async()=>{
 let calls=0;const handle=api({fetchImpl:async()=>{calls++;return Response.json(route());}});
 for(const [req,status]of [[request(undefined,{},'GET'),405],[request(undefined,{origin:'https://other.test'}),403],[request(undefined,{'sec-fetch-site':'cross-site'}),403],[request({destinationId:'plaza',origin,url:'https://evil.test'}),400],[request({destinationId:'plaza',origin:{lat:'-11',lng:-74}}),400],[request('{'),400],[request('x'.repeat(2050)),413]])assert.equal((await handle(req)).status,status);
 assert.equal(calls,0);
});

test('rejects missing and unverified destinations rather than routing to a district centre',async()=>{
 let calls=0;const handle=api({fetchImpl:async()=>{calls++;return Response.json(route());}});
 assert.equal((await handle(request({destinationId:'missing',origin}))).status,404);
 const response=await handle(request({destinationId:'unknown',origin}));assert.equal(response.status,422);assert.equal((await response.json()).code,'destination_unverified');assert.equal(calls,0);
});

test('uses trusted catalog coordinates and a fixed provider without forwarding credentials',async()=>{
 let captured;const handle=api({fetchImpl:async(url,options)=>{captured={url,options};return Response.json(route());}});
 const response=await handle(request(undefined,{cookie:'private-session=secret',authorization:'Bearer private-token'}));const data=await response.json();
 assert.equal(response.status,200);assert.equal(response.headers.get('cache-control'),'no-store');
 assert.match(captured.url,/^https:\/\/routing\.openstreetmap\.de\/routed-car\/route\/v1\/driving\/-74\.650000,-11\.260000;-74\.640000,-11\.250000\?/);
 assert.match(captured.url,/geometries=geojson/);assert.equal(captured.options.redirect,'error');assert.equal(captured.options.headers.cookie,undefined);assert.equal(captured.options.headers.authorization,undefined);assert.match(captured.options.headers['User-Agent'],/TurismoSatipo/);
 assert.deepEqual(data.geometry.coordinates,route().routes[0].geometry.coordinates);assert.equal(data.waypoints[1].distance,600);assert.equal(data.provider,'OSRM / OpenStreetMap');assert.equal(data.destination.id,'plaza');
});

test('caches an identical route briefly and limits all other provider requests to one per second',async()=>{
 let time=0,calls=0;const handle=api({now:()=>time,fetchImpl:async()=>{calls++;return Response.json(route());}});
 assert.equal((await handle(request())).status,200);assert.equal((await handle(request())).status,200);assert.equal(calls,1);
 const different=()=>request({destinationId:'plaza',origin:{lat:-11.27,lng:-74.65}});
 assert.equal((await handle(different())).status,429);time=1100;assert.equal((await handle(different())).status,200);assert.equal(calls,2);
 time=122000;assert.equal((await handle(request())).status,200);assert.equal(calls,3);
});

test('rate-limits repeated requests even when they hit the cache',async()=>{
 const handle=api();for(let i=0;i<15;i++)assert.equal((await handle(request())).status,200);
 const response=await handle(request());assert.equal(response.status,429);assert.equal((await response.json()).code,'rate_limited');
});

test('handles no road, malformed geometry and provider outages without inventing a line',async()=>{
 for(const [provider,status,code]of [[async()=>Response.json({code:'NoRoute'}),422,'no_road_route'],[async()=>Response.json({...route(),routes:[{...route().routes[0],geometry:{type:'LineString',coordinates:[[999,-11],[-74,-11]]}}]}),502,'invalid_route'],[async()=>{throw Error('secret internals');},503,'provider_unavailable'],[async()=>new Response('',{status:429}),429,'provider_unavailable'],[async()=>new Response('not json'),502,'provider_unavailable']]){
  const response=await api({fetchImpl:provider})(request());assert.equal(response.status,status);const body=await response.json();assert.equal(body.code,code);assert.equal(body.geometry,undefined);assert.doesNotMatch(body.error,/secret internals/);
 }
});

test('bounds provider payloads and sanitizes malformed waypoint data',async()=>{
 const large=await api({fetchImpl:async()=>new Response('x'.repeat(2*1024*1024+1))})(request());assert.equal(large.status,502);assert.equal((await large.json()).code,'route_too_large');
 const value=route();value.waypoints=[null,{location:['bad',0],distance:-1,name:123}];const result=await(await api({fetchImpl:async()=>Response.json(value)})(request())).json();
 assert.deepEqual(result.waypoints,[{location:null,distance:null,name:''},{location:null,distance:null,name:''}]);
});
