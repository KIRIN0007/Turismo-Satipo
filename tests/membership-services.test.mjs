import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createContext,runInContext} from 'node:vm';
const source=readFileSync(new URL('../public/membership.js',import.meta.url),'utf8');
const part=(start,end)=>{const from=source.indexOf(start),to=source.indexOf(end,from);assert.ok(from>=0&&to>from);return source.slice(from,to);};
const code=part('  function switchAuth(mode) {','  function availableVoices() {')+part('  function renderAccount() {','  async function openAccount()');
function fixture(state,mode='signin'){
 const nodes=new Map(),get=selector=>{if(!nodes.has(selector))nodes.set(selector,{hidden:false,disabled:false,textContent:'',innerHTML:'',value:'',dataset:{},setAttribute(){}});return nodes.get(selector);};
 get('#authForm').dataset.mode=mode;
 const context=createContext({state,selectedPet:null,$:get,isPremium:()=>!!state.user&&state.profile?.is_premium===true,window:{TurismoPets:{catalog:[]}},document:{querySelectorAll:()=>[]},petMarkup:()=>'',esc:value=>String(value??''),themes:[{id:'selva',name:'Selva',color:'#146b50'}],renderVoices(){},notify(){}});
 runInContext(code+'\nrenderAccount();',context);return {get,state};
}
test('public Auth configuration enables sign-in without private services and preserves selected tab',()=>{
 const b=fixture({configured:true,serviceConfigured:false,user:null,profile:null});
 assert.equal(b.get('#authSubmit').disabled,false);assert.equal(b.get('#authForm').dataset.mode,'signin');assert.equal(b.get('#authSubmit').textContent,'Iniciar sesión');assert.equal(b.get('#displayNameField').hidden,true);assert.equal(b.get('#serviceNotice').hidden,true);
});
test('public Auth configuration preserves the signup tab when private services are pending',()=>{
 const b=fixture({configured:true,serviceConfigured:false,user:null,profile:null},'signup');assert.equal(b.get('#authSubmit').disabled,false);assert.equal(b.get('#authForm').dataset.mode,'signup');assert.equal(b.get('#displayName').required,true);
});
test('missing public Auth configuration still disables authentication',()=>{
 const b=fixture({configured:false,serviceConfigured:false,user:null,profile:null});assert.equal(b.get('#authSubmit').disabled,true);assert.equal(b.get('#serviceNotice').hidden,false);
});
test('a signed-in Premium account remains visible while private profile saves are disabled',()=>{
 const state={configured:true,serviceConfigured:false,user:{id:'owner',email:'owner@example.test'},profile:{is_premium:true,pet_id:'capybara',pet_name:'Rumi',theme:'selva',voice:''}},b=fixture(state);
 assert.equal(b.get('#authPanel').hidden,true);assert.equal(b.get('#memberPanel').hidden,false);assert.equal(b.get('#memberPlan').textContent,'Premium');assert.equal(b.get('#memberEmail').textContent,'owner@example.test');assert.equal(b.get('#serviceNotice').hidden,false);assert.match(b.get('#serviceNotice').textContent,/sesión está activa/);assert.equal(b.get('#petSave').disabled,true);assert.equal(b.get('#preferencesForm button[type="submit"]').disabled,true);assert.equal(state.user.id,'owner');assert.equal(state.profile.is_premium,true);
});
