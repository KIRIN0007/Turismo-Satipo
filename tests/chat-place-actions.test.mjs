import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createContext,runInContext} from 'node:vm';

const source=readFileSync(new URL('../public/assistant.js',import.meta.url),'utf8');
const cards=source.slice(source.indexOf('// Place cards use the catalog'),source.indexOf('function renderExamples()'));
const flush=async()=>{for(let i=0;i<12;i++)await Promise.resolve();};

class Element {
 constructor(tag){this.tagName=tag.toUpperCase();this.children=[];this.parentElement=null;this.dataset={};this.attributes={};this.listeners={};this.textContent='';this.hidden=false;this.disabled=false;}
 get isConnected(){return this.root===true||!!this.parentElement?.isConnected;}
 setAttribute(name,value){this.attributes[name]=value;}
 append(...children){for(const child of children){child.remove();child.parentElement=this;this.children.push(child);}}
 after(child){const parent=this.parentElement;child.remove();child.parentElement=parent;parent.children.splice(parent.children.indexOf(this)+1,0,child);}
 remove(){if(this.parentElement){const children=this.parentElement.children;children.splice(children.indexOf(this),1);this.parentElement=null;}}
 addEventListener(name,handler){this.listeners[name]=handler;}
 click(){return this.listeners.click?.();}
 descendants(predicate){return this.children.flatMap(child=>[...(predicate(child)?[child]:[]),...child.descendants(predicate)]);}
}
function fixture({places=[],guide,language='es',catalogReady=Promise.resolve()}={}){
 const events=new Map(),messages=new Element('div');messages.root=true;
 const chat={open:true,close(){this.open=false;},showModal(){this.open=true;}};
 const document={createElement:tag=>new Element(tag),querySelector:selector=>selector==='#chat'?chat:null,addEventListener(name,listener){if(!events.has(name))events.set(name,new Set());events.get(name).add(listener);},removeEventListener(name,listener){events.get(name)?.delete(listener);}};
 let geoCalls=0,cancelled=0;const found=[];
 const window={TurismoCatalog:{ready:catalogReady,findMentioned:text=>{found.push(text);return places;}},speechSynthesis:{cancel(){cancelled++;}}};
 if(guide)window.TurismoPlaces=guide;
 const context=createContext({document,window,URL,Promise,Map,Set,Error,setTimeout,clearTimeout,selectedLanguage:()=>language,navigator:{geolocation:{getCurrentPosition(){geoCalls++;throw Error('GPS must require the guide consent button');}}}});
 runInContext(cards+'\nglobalThis.actions={chatAttachPlaces,chatRenderPlaces,chatPlaceRecords,chatOpenPlace,chatPlaceCopy};',context);
 return {document,window,messages,chat,found,actions:context.actions,get geoCalls(){return geoCalls;},get cancelled(){return cancelled;},emit(name){for(const listener of events.get(name)||[])listener();},answer(text='Respuesta de la guía'){const message=new Element('p');message.textContent=text;messages.append(message);return message;}};
}
const place=(id,name)=>({id,name,route:'Pangoa'});
const select=(element,className)=>element.descendants(child=>child.className===className);

test('a reply links both the visitor question and answer to at most three distinct place cards',async()=>{
 const places=[place('one','Catarata Tina de Piedra'),place('repeat','Catarata Tína de Piedra'),place('two','Plaza de Armas de Satipo'),place('three','Mirador Cerro Satélite'),place('four','Catarata San Andrés')];
 const b=fixture({places}),message=b.answer();b.actions.chatAttachPlaces(message,'tina de piedra','También visita la plaza.');await flush();
 assert.equal(b.found[0],'tina de piedra\nTambién visita la plaza.');
 const results=select(b.messages,'chat-place-results');assert.equal(results.length,1);
 const entries=select(results[0],'chat-place-card');assert.equal(entries.length,3);assert.deepEqual(entries.map(entry=>entry.dataset.placeId),['one','two','three']);
 assert.match(select(results[0],'chat-place-intro')[0].textContent,/Hay 4 lugares/);
 assert.deepEqual(select(entries[0],'chat-place-action').map(button=>button.textContent),['Ver ficha','Mostrar en mapa','Ver ruta']);
 assert.equal(b.geoCalls,0);
});

test('late catalog loading adds cards to an existing answer once without losing its text',async()=>{
 let release;const b=fixture({places:[place('tina','Catarata Tina de Piedra')],catalogReady:new Promise(resolve=>{release=resolve;})});
 const message=b.answer('Respuesta que debe conservarse');b.actions.chatAttachPlaces(message,'Tina de Piedra','Respuesta');await flush();assert.equal(select(b.messages,'chat-place-card').length,0);
 release();await flush();b.emit('turismo:catalog-ready');await flush();
 assert.equal(select(b.messages,'chat-place-card').length,1);assert.equal(message.textContent,'Respuesta que debe conservarse');
});

test('place actions wait for the public map and close the chat without requesting GPS',async()=>{
 let release;const calls=[],b=fixture({places:[place('tina','Catarata Tina de Piedra')],guide:{ready:new Promise(resolve=>{release=resolve;}),open:id=>calls.push(['open',id]),showOnMap:id=>calls.push(['map',id]),route:id=>calls.push(['route',id])}});
 b.actions.chatAttachPlaces(b.answer(),'Tina de Piedra','Respuesta');await flush();const buttons=select(b.messages,'chat-place-action');
 const pending=buttons[2].click();await flush();assert.equal(buttons[2].disabled,true);assert.equal(b.chat.open,true);assert.equal(calls.length,0);
 release();await pending;assert.equal(b.chat.open,false);assert.deepEqual(calls,[['route','tina']]);assert.equal(b.geoCalls,0);assert.equal(buttons[2].disabled,false);
 b.chat.open=true;await buttons[0].click();b.chat.open=true;await buttons[1].click();assert.deepEqual(calls,[['route','tina'],['open','tina'],['map','tina']]);
});

test('a failed guide action restores chat and offers a safe Google Maps destination',async()=>{
 const b=fixture({places:[place('tina','Catarata Tina de Piedra')],guide:{ready:Promise.resolve(),route(){throw Error('Map not available');}}});
 b.window.TurismoCatalog.googleDirectionsURL=()=> 'javascript:alert(1)';
 const message=b.answer('Texto conservado');b.actions.chatAttachPlaces(message,'Tina de Piedra','Respuesta');await flush();
 const button=select(b.messages,'chat-place-action').find(button=>button.dataset.placeAction==='route');await button.click();
 const fallback=select(b.messages,'chat-place-fallback')[0],url=new URL(fallback.href);
 assert.equal(b.chat.open,true);assert.equal(message.textContent,'Texto conservado');assert.equal(fallback.hidden,false);assert.equal(url.origin,'https://www.google.com');assert.equal(url.searchParams.get('destination'),'Catarata Tina de Piedra, Satipo, Junín, Perú');assert.equal(url.searchParams.has('origin'),false);assert.equal(b.geoCalls,0);assert.equal(button.disabled,false);
});

test('place names are rendered as text, and English answers use English actions',async()=>{
 const label='<img src=x onerror=alert(1)>',b=fixture({places:[place('x',label)],language:'en'});
 b.actions.chatAttachPlaces(b.answer(),'Question','Answer');await flush();const entry=select(b.messages,'chat-place-card')[0];
 assert.equal(entry.children[0].textContent,label);assert.equal(entry.children[0].innerHTML,undefined);assert.deepEqual(select(entry,'chat-place-action').map(button=>button.textContent),['Place guide','Show on map','View route']);
});

test('a removed answer cannot receive a delayed place panel',async()=>{
 let release;const b=fixture({places:[place('tina','Catarata Tina de Piedra')],catalogReady:new Promise(resolve=>{release=resolve;})}),message=b.answer();
 b.actions.chatAttachPlaces(message,'Tina de Piedra','Respuesta');message.remove();release();await flush();assert.equal(b.messages.children.length,0);
});
