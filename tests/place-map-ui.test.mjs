import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createContext,runInContext} from 'node:vm';
const source=readFileSync(new URL('../public/journey-map.js',import.meta.url),'utf8');
const helpers=source.slice(source.indexOf('    const mapsUrl='),source.indexOf('    function renderPlaces()'));
const verified={id:'waterfall',name:'Catarata de prueba',route:'Pangoa',district:'Pangoa',description:'Descripción publicada del lugar.',sourceUrl:'https://example.org/inventario',sourceTitle:'Inventario turístico',coordinates:{lat:-11.47,lng:-74.56,verified:true,sourceUrl:'https://example.org/inventario',sourceTitle:'Inventario turístico'}};
function fixture({place=verified,gpsError=null,result=null}={}){
 const nodes=new Map(),events=[],calls={gps:0,fetch:[],lines:[],markers:[],fits:[],scroll:0,clears:0};
 const item=()=>({hidden:false,disabled:false,textContent:'',href:'',isConnected:false,classList:{toggle(){}},addEventListener(){},append(){},focus(){this.focused=true;},scrollIntoView(){calls.scroll++;}});
 const get=id=>{if(!nodes.has(id))nodes.set(id,item());return nodes.get(id);};
 const guide={open:false,show(){this.open=true;},close(){this.open=false;}};
 const layer={clearLayers(){calls.clears++;}},map={setView(point,zoom){calls.fits.push({point,zoom});},fitBounds(bounds){calls.fits.push(bounds);},invalidateSize(){}};
 const marker=point=>({addTo(){calls.markers.push(point);return this;},bindPopup(){return this;},openPopup(){return this;}});
 const response=result||{geometry:{type:'LineString',coordinates:[[-74.70,-11.30],[-74.56,-11.47]]},distance:24500,duration:2400,waypoints:[{distance:5},{distance:20}]};
 const context=createContext({URL,JSON,AbortSignal,Promise,Number,Array,Error,Math,normalize:s=>String(s||'').toLowerCase(),node:()=>item(),document:{activeElement:item(),dispatchEvent:event=>events.push(event)},CustomEvent:class{constructor(type,options){this.type=type;this.detail=options?.detail;}},navigator:{geolocation:{getCurrentPosition(resolve,reject){calls.gps++;if(gpsError)reject(gpsError);else resolve({coords:{latitude:-11.30,longitude:-74.70,accuracy:15}});}}},window:{matchMedia:()=>({matches:true}),L:{marker,circleMarker:marker,divIcon:value=>value,polyline(points){calls.lines.push(points);return {addTo(){return this;},getBounds(){return points;}};}}},location:{origin:'https://turismo-satipo.example'},fetch:async(url,options)=>{calls.fetch.push({url,options});return {ok:true,json:async()=>response};},$:get,guideNode:get,guide,map,placeLayer:layer,routeLayer:layer,districtLayer:{eachLayer(fn){fn({feature:{properties:{name:'Pangoa'}},setStyle(){},getBounds(){return 'Pangoa bounds';}});}},renderPlaces(){},selectedPlace:place,selectedDistrict:'',routeGeneration:0,routeOrigin:null,routeLoading:false,guideReturnFocus:null});
 runInContext(helpers,context);
 return {context,calls,nodes,events,get,guide,run:script=>runInContext(script,context)};
}
test('opening a place exposes its description/source and never requests GPS',()=>{
 const f=fixture();f.run('showPlaceGuide(selectedPlace)');assert.equal(f.guide.open,true);assert.equal(f.get('#jpPlaceTitle').textContent,verified.name);assert.equal(f.get('#jpPlaceDescription').textContent,verified.description);assert.equal(f.get('#jpPlaceSource').href,verified.sourceUrl);assert.equal(f.get('#jpRouteConsent').hidden,true);assert.equal(f.calls.gps,0);assert.equal(f.calls.fetch.length,0);
});
test('Ver ruta opens an explicit consent step without requesting GPS',()=>{
 const f=fixture();f.run('showPlaceGuide(selectedPlace,{route:true})');assert.equal(f.get('#jpRouteConsent').hidden,false);assert.equal(f.get('#jpUseLocation').focused,true);assert.match(f.get('#jpRouteConsentText').textContent,/routing\.openstreetmap\.de/);assert.equal(f.calls.gps,0);
});
test('unverified destination highlights its district but never fabricates an attraction marker',()=>{
 const f=fixture({place:{...verified,coordinates:undefined}});f.run('showPlaceOnMap(selectedPlace)');assert.equal(f.calls.markers.length,0);assert.ok(f.calls.fits.includes('Pangoa bounds'));assert.match(f.get('#jpRouteStatus').textContent,/punto exacto está pendiente/);f.run('showPlaceGuide(selectedPlace,{route:true})');assert.equal(f.get('#jpUseLocation').hidden,true);assert.match(f.get('#jpPlaceDirections').href,/google\.com\/maps\/dir/);assert.equal(f.calls.gps,0);
});
test('GPS denial gives a usable Google Maps alternative without calling routing',async()=>{
 const f=fixture({gpsError:{code:1}});f.run('showPlaceGuide(selectedPlace,{route:true})');await f.run('calculatePlaceRoute()');assert.equal(f.calls.gps,1);assert.equal(f.calls.fetch.length,0);assert.match(f.get('#jpGuideStatus').textContent,/No se autorizó/);assert.match(f.get('#jpPlaceDirections').href,/destination=-11\.47%2C-74\.56/);assert.equal(f.get('#jpUseLocation').disabled,false);
});
test('explicit consent sends only route coordinates and draws the returned road geometry',async()=>{
 const f=fixture();f.run('showPlaceGuide(selectedPlace,{route:true})');await f.run('calculatePlaceRoute()');assert.equal(f.calls.gps,1);assert.equal(f.calls.fetch.length,1);const {url,options}=f.calls.fetch[0];assert.equal(url,'/api/routes');assert.equal(options.credentials,'omit');assert.deepEqual(JSON.parse(options.body),{destinationId:'waterfall',origin:{lat:-11.30,lng:-74.70}});assert.deepEqual(JSON.parse(JSON.stringify(f.calls.lines[0])),[[-11.30,-74.70],[-11.47,-74.56]]);assert.match(f.get('#jpRouteStatus').textContent,/25 km · 40 min en auto/);assert.equal(f.guide.open,false);assert.equal(f.calls.scroll,2);
});
test('a snapped destination away from the road is labelled as an approximate access',async()=>{
 const f=fixture({result:{geometry:{type:'LineString',coordinates:[[-74.7,-11.3],[-74.56,-11.47]]},distance:1000,duration:600,waypoints:[{distance:0},{distance:800}]}});f.run('showPlaceGuide(selectedPlace,{route:true})');await f.run('calculatePlaceRoute()');assert.match(f.get('#jpRouteStatus').textContent,/acceso vial aproximado/);
});
test('closing the guide while awaiting GPS cancels routing and repeated clicks do not duplicate GPS',async()=>{
 const f=fixture();let resolveGPS;f.context.navigator.geolocation.getCurrentPosition=resolve=>{f.calls.gps++;resolveGPS=resolve;};f.run('showPlaceGuide(selectedPlace,{route:true})');const pending=f.run('calculatePlaceRoute()');await f.run('calculatePlaceRoute()');assert.equal(f.calls.gps,1);f.run('closePlaceGuide()');resolveGPS({coords:{latitude:-11.3,longitude:-74.7,accuracy:10}});await pending;assert.equal(f.calls.fetch.length,0);assert.equal(f.calls.lines.length,0);
});
test('malformed geometry is rejected instead of drawing a misleading line',async()=>{
 const f=fixture({result:{geometry:{type:'LineString',coordinates:[[null,0],[1,2]]},distance:100,duration:20}});f.run('showPlaceGuide(selectedPlace,{route:true})');await f.run('calculatePlaceRoute()');assert.equal(f.calls.lines.length,0);assert.match(f.get('#jpGuideStatus').textContent,/ruta recibida no pudo mostrarse/);assert.equal(f.get('#jpUseLocation').disabled,false);
});

test('a distant origin snap warns that the route starts on a nearby road',async()=>{
 const f=fixture({result:{geometry:{type:'LineString',coordinates:[[-74.7,-11.3],[-74.56,-11.47]]},distance:1000,duration:600,waypoints:[{distance:1300},{distance:20}]}});f.run('showPlaceGuide(selectedPlace,{route:true})');await f.run('calculatePlaceRoute()');assert.match(f.get('#jpRouteStatus').textContent,/comienza en una vía cercana/);assert.doesNotMatch(f.get('#jpRouteStatus').textContent,/acceso vial aproximado/);
});
