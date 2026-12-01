import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createContext,runInContext} from 'node:vm';
const source=readFileSync(new URL('../public/journey-map.js',import.meta.url),'utf8');
const part=(start,end)=>{const from=source.indexOf(start),to=source.indexOf(end,from);assert.ok(from>=0&&to>from,start);return source.slice(from,to);};
const helpers=part('    const privateServiceUnavailable=','    const locateDistrict=');
const actions=part('    async function startCamera(){','    function fillReview(){')+part('    async function capture(){','    async function syncAccount(event)');
const load=part('    async function loadMemories() {','    function stopStream()');
const sync=part('    async function syncAccount(event)','    section.querySelectorAll');
function fixture(){
 const state={configured:true,serviceConfigured:false,user:{id:'owner'},profile:{is_premium:true}};
 const calls={api:0,camera:0,gps:0,render:0,close:0,load:0,status:[]},nodes=new Map(),get=s=>{if(!nodes.has(s))nodes.set(s,{disabled:false,open:false,textContent:'',hidden:false,srcObject:null,classList:{toggle(){}},removeAttribute(){},play:async()=>{}});return nodes.get(s);};
 const cameraButtons=[{disabled:false},{disabled:false}];
 const account={getState:()=>state,isPremium:()=>true,requirePremium:()=>true,ready:Promise.resolve(),api:async()=>{calls.api++;return {memories:[]};}};
 const context=createContext({account:()=>account,$:get,section:{querySelectorAll:()=>cameraButtons},navigator:{mediaDevices:{getUserMedia:async()=>{calls.camera++;throw Error('Unexpected camera access');}},geolocation:{getCurrentPosition(){calls.gps++;throw Error('Unexpected GPS access');}}},setStatus:text=>calls.status.push(text),cameraStatus:text=>calls.status.push(text),renderMemories:()=>calls.render++,stopStream(){},clearCapture(){},loading:false,pending:{image:'fixture'},cameraGeneration:0,loadGeneration:0,memories:['not-fetched'],activeUser:'owner',activeServiceUnavailable:false,closeCamera:()=>calls.close++,datasetReady:Promise.resolve(),geography:{features:[]}});
 runInContext(helpers+actions+load+sync,context);return {state,calls,get,cameraButtons,context,run:code=>runInContext(code,context)};
}
for(const action of ['startCamera()','openCamera()','capture()','saveMemory()','exportMemories()','exportMemories(true)','loadMemories()'])test('pending private services block '+action+' before permissions or account requests',async()=>{
 const b=fixture();await b.run(action);assert.equal(b.calls.api,0);assert.equal(b.calls.camera,0);assert.equal(b.calls.gps,0);assert.ok(b.calls.status.some(text=>/pendientes de activación/.test(text)));assert.equal(b.state.user.id,'owner');
});
test('pending private service sync disables controls and never interprets the gallery as empty',async()=>{
 const b=fixture();await b.run('syncAccount()');assert.equal(b.calls.api,0);assert.ok(b.cameraButtons.every(button=>button.disabled));assert.equal(b.get('#jpExportJSON').disabled,true);assert.equal(b.get('#jpExportGeoJSON').disabled,true);assert.ok(b.calls.status.some(text=>/todavía no se han consultado/.test(text)));assert.ok(b.calls.status.every(text=>!/0 fotos|no hay fotografías/.test(text)));assert.equal(b.state.user.id,'owner');
});
test('the same user gets a fresh gallery load when private services become available',async()=>{
 const b=fixture();await b.run('syncAccount()');b.state.serviceConfigured=true;await b.run('syncAccount()');assert.equal(b.calls.api,1);assert.ok(b.cameraButtons.every(button=>!button.disabled));assert.equal(b.get('#jpExportJSON').disabled,false);assert.equal(b.state.user.id,'owner');
});
