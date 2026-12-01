import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createContext,runInContext} from 'node:vm';

const source=readFileSync(new URL('../public/membership.js',import.meta.url),'utf8');
const renderSource=source.slice(source.indexOf('  function renderVoices() {'),source.indexOf('  function renderAccount() {'));
const submitSource=source.slice(source.indexOf("  $('#preferencesForm').onsubmit=async e=>{"),source.indexOf("  $('#signOut').onclick="));

function browserFixture(saved,initialVoices=[]){
 // Model native select semantics: assigning a value absent from its options
 // clears the selection. That behavior caused the cross-browser data loss.
 class Select{
  options=[];selected='';
  replaceChildren(...options){this.options=options;this.selected=options[0]?.value||'';}
  add(option){this.options.push(option);}
  get value(){return this.selected;}
  set value(value){this.selected=this.options.some(option=>option.value===value)?value:'';}
 }
 const select=new Select(),button={disabled:false},requests=[];let voices=initialVoices;
 const nodes={'#preferredVoice':select,'#voiceAvailability':{textContent:''},'#testVoice':{disabled:false},'#petName':{value:'Rumi'},'#themePicker input:checked':{value:'rosa'},'#preferencesForm':{querySelector:()=>button}};
 const context=createContext({$:selector=>nodes[selector],Option:class{constructor(text,value){this.text=text;this.value=value;}},state:{profile:{voice:saved}},availableVoices:()=>voices,requirePremium:()=>true,api:async(path,options)=>{requests.push({path,body:JSON.parse(options.body)});},refresh:async()=>{},notify:()=>{}});
 runInContext(renderSource+submitSource+'\nrenderVoices();',context);
 return {select,nodes,requests,reloadVoices:next=>{voices=next;runInContext('renderVoices();',context);},save:()=>nodes['#preferencesForm'].onsubmit({preventDefault(){},target:nodes['#preferencesForm']})};
}
const saved='old-browser-spanish-voice',available={name:'Voz local',lang:'es-PE',voiceURI:'current-browser-voice'};

test('saving a color retains a saved voice unavailable on the current browser',async()=>{
 const browser=browserFixture(saved,[available]);assert.equal(browser.select.value,saved);assert.ok(browser.select.options.some(option=>option.value===saved&&/no disponible/.test(option.text)));assert.match(browser.nodes['#voiceAvailability'].textContent,/conservamos/);assert.equal(browser.nodes['#testVoice'].disabled,true);
 await browser.save();assert.deepEqual(browser.requests,[{path:'/api/account/profile',body:{petName:'Rumi',theme:'rosa',voice:saved}}]);
});
test('an unavailable voice can be replaced explicitly with a local voice or automatic selection',async()=>{
 const browser=browserFixture(saved,[available]);browser.select.value=available.voiceURI;browser.select.onchange();assert.equal(browser.nodes['#testVoice'].disabled,false);await browser.save();assert.equal(browser.requests[0].body.voice,available.voiceURI);
 browser.select.value='';browser.select.onchange();await browser.save();assert.equal(browser.requests[1].body.voice,'');
});
test('a temporarily empty browser voice list preserves the saved URI until voices load',async()=>{
 const browser=browserFixture(saved);assert.equal(browser.select.value,saved);assert.equal(browser.nodes['#testVoice'].disabled,true);await browser.save();assert.equal(browser.requests[0].body.voice,saved);
 browser.reloadVoices([{...available,voiceURI:saved}]);assert.equal(browser.select.value,saved);assert.equal(browser.nodes['#testVoice'].disabled,false);assert.equal(browser.select.options.filter(option=>option.value===saved).length,1);
});
