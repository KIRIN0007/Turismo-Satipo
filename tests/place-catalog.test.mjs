import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {readPlaces,findMentioned,verifiedCoordinates,googleDirectionsURL,searchURL} from '../public/place-catalog.js';

const details={places:[{name:'Catarata Tina de Piedra',aliases:['Tina de Piedra'],district:'Pangoa',description:'Una caída de agua.',sourceUrl:'https://example.org/tina',coordinates:{lat:-11.47,lng:-74.56,verified:true,sourceUrl:'https://example.org/tina'}}]};
const data={districts:[{name:'Pangoa',places:[{id:'tina',name:'Catarata Tina de Piedra'},{id:'cafe',name:'Cafetería local de Pangoa'}]},{name:'Satipo',places:['Catarata Tina de Piedra']}]};

test('matches shortened names in user questions, accents and English answers without duplicate stops',()=>{
 const places=readPlaces(data,details);const found=findMentioned('Quiero TINA DE PIEDRA. Visit Catarata Tina de Piedra.',places);
 assert.deepEqual(found.map(p=>p.id),['tina']);assert.equal(found[0].district,'Pangoa');assert.equal(found[0].coordinates.verified,true);
 assert.equal(findMentioned('Solo Pangoa y Satipo',places).length,0);assert.equal(findMentioned('piedrazo',places).length,0);
});

test('never accepts unverified, out-of-range or unsafe-source coordinates',()=>{
 for(const coordinates of [{lat:0,lng:0,verified:false,sourceUrl:'https://example.org'},{lat:100,lng:0,verified:true,sourceUrl:'https://example.org'},{lat:0,lng:0,verified:true,sourceUrl:'javascript:alert(1)'},{lat:'0',lng:0,verified:true,sourceUrl:'https://example.org'}])assert.equal(verifiedCoordinates({coordinates}),null);
});

test('builds Maps directions with an actual optional origin and named fallback for unknown stops',()=>{
 const [tina,cafe]=readPlaces(data,details);const exact=new URL(googleDirectionsURL(tina,{lat:-11.3,lng:-74.6}));
 assert.equal(exact.origin,'https://www.google.com');assert.equal(exact.searchParams.get('api'),'1');assert.equal(exact.searchParams.get('destination'),'-11.47,-74.56');assert.equal(exact.searchParams.get('origin'),'-11.3,-74.6');
 const fallback=new URL(googleDirectionsURL(cafe));assert.equal(fallback.searchParams.has('origin'),false);assert.match(fallback.searchParams.get('destination'),/Cafetería local de Pangoa/);assert.equal(new URL(searchURL(tina)).searchParams.get('query'),'-11.47,-74.56');
});

test('keeps all bulletin stops and their IDs for existing memories and itineraries',async()=>{
 const original=JSON.parse(await readFile(new URL('../public/data/places.json',import.meta.url),'utf8'));const places=readPlaces(original);
 assert.equal(places.length,60);assert.equal(new Set(places.map(p=>p.id)).size,60);assert.equal(places[0].id,'route-0-stop-0');assert.equal(places[0].coordinates,undefined);
});
