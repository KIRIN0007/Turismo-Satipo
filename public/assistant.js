const history=[];let busy=false,lastLanguage='es';
const chatForm=document.querySelector('#chatForm'),messages=document.querySelector('#messages'),question=document.querySelector('#question'),language=document.querySelector('#language');
const copies={
 es:{title:'Tu guía de Satipo',description:'Guía turística en español e inglés, con expresiones documentadas en asháninka y quechua.',note:'Asháninka incluye variantes regionales. Quechua: referencia sureña. Las traducciones extensas necesitan revisión de un hablante.',question:'¿Qué te gustaría explorar?',placeholder:'Escribe tu pregunta…',send:'Enviar',loading:'Consultando la guía y el material cultural…',retry:'Reintentar consulta',reference:'Respuesta del material de consulta',fallback:'Información del boletín · respuesta de respaldo',unavailable:'La IA no está disponible en este momento.',offline:'La conversación generativa necesita internet. El boletín guardado sigue disponible.',timeout:'La respuesta tardó demasiado. Reintenta o consulta el boletín.',startup:'El servidor está iniciando o no pudo responder. Reintenta en unos momentos.',dictate:'Dictar pregunta',voice:'Leer en español o inglés',noVoice:'Pronunciación validada no disponible',noDictation:'Este navegador no admite dictado. Puedes escribir tu pregunta.',micError:'No se pudo usar el micrófono. Revisa el permiso o escribe tu pregunta.',newChat:'Nueva consulta. El material de las lenguas originarias conserva sus referencias y puede necesitar revisión local.',privacy:'Google Gemini procesa las preguntas que requieren generación. Las respuestas de referencia usan el material de la guía. La voz depende del navegador.'},
 en:{title:'Satipo travel guide',description:'Travel guidance in Spanish and English, with documented Asháninka and Quechua expressions.',note:'Asháninka includes regional varieties. Quechua uses southern learning references. Longer translations need review by a speaker.',question:'What would you like to explore?',placeholder:'Type your question…',send:'Send',loading:'Checking the guide and cultural references…',retry:'Retry question',reference:'Answer from the reference material',fallback:'Visitor bulletin · backup answer',unavailable:'AI is temporarily unavailable.',offline:'Generative conversation needs internet. Your saved bulletin is still available.',timeout:'The answer took too long. Retry or consult the bulletin.',startup:'The server is starting or could not respond. Try again shortly.',dictate:'Dictate question',voice:'Read aloud in Spanish or English',noVoice:'Validated pronunciation is not available',noDictation:'This browser does not support dictation. You can type your question.',micError:'The microphone could not be used. Check permission or type your question.',newChat:'New conversation. Indigenous-language material keeps its source references and may need local review.',privacy:'Google Gemini processes questions that need generation. Reference answers use the guide material. Voice features depend on your browser.'}
};
let examples={es:[{question:'¿Qué miradores puedo visitar?'},{question:'¿Dónde comer?'},{question:'Cataratas'},{question:'¿Cómo llegar a Satipo?'}],en:[{question:'Which viewpoints can I visit?'},{question:'Where can I eat?'},{question:'Waterfalls'},{question:'Does it work offline?'}],ashaninka:[],quechua:[]};
const selectedLanguage=()=>language.value==='auto'?lastLanguage:language.value;
const ui=()=>copies[selectedLanguage()==='en'?'en':'es'];
const nativeSelected=()=>['ashaninka','quechua'].includes(selectedLanguage());
function appendMessage(text,role='assistant'){const p=document.createElement('p');p.dataset.role=role;p.textContent=text;p.style.whiteSpace='pre-wrap';messages.append(p);messages.scrollTop=messages.scrollHeight;return p}
// Place cards use the catalog and public guide, never generated coordinates.
const chatPlaceRecords=new Map();
const chatPlaceCopy=english=>english?{title:'Places in this answer',choose:'Choose a place to open its guide or directions.',detail:'Place guide',map:'Show on map',route:'View route',routeHelp:'View route opens the guide so you can choose your starting point.',opening:'Opening the place guide…',unavailable:'The guide could not open. You can still get directions in Google Maps.',fallback:'Open Google Maps',more:n=>`${n} places match this conversation. Showing the first three; search the others in My passport.`}:{title:'Lugares de esta respuesta',choose:'Elige un lugar para consultar su ficha o cómo llegar.',detail:'Ver ficha',map:'Mostrar en mapa',route:'Ver ruta',routeHelp:'Ver ruta abre la ficha para elegir tu punto de partida.',opening:'Abriendo la guía del lugar…',unavailable:'No se pudo abrir la ficha. Puedes consultar las indicaciones en Google Maps.',fallback:'Abrir Google Maps',more:n=>`Hay ${n} lugares del catálogo en esta consulta. Se muestran los primeros tres; busca los demás en Mi pasaporte.`};
function chatUniquePlaces(found){
 const result=[],seen=new Set();
 for(const place of Array.isArray(found)?found:[]){
  if(!place||typeof place.id!=='string'||typeof place.name!=='string'||!place.id||!place.name)continue;
  const key=place.name.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
  if(!key||seen.has(key))continue;seen.add(key);result.push(place);
 }
 return result;
}
function chatPlaceDirections(place){
 try{const raw=window.TurismoCatalog?.googleDirectionsURL?.(place),url=new URL(raw);if(url.protocol==='https:'&&['www.google.com','maps.google.com','google.com'].includes(url.hostname))return url.href;}catch{}
 const url=new URL('https://www.google.com/maps/dir/');url.searchParams.set('api','1');url.searchParams.set('destination',`${place.name}, Satipo, Junín, Perú`);url.searchParams.set('travelmode','driving');return url.href;
}
function chatPlaceApi(){
 if(window.TurismoPlaces)return Promise.resolve(window.TurismoPlaces);
 return new Promise((resolve,reject)=>{
  const ready=()=>{if(!window.TurismoPlaces)return;clearTimeout(timer);document.removeEventListener('turismo:places-ready',ready);resolve(window.TurismoPlaces);};
  const timer=setTimeout(()=>{document.removeEventListener('turismo:places-ready',ready);reject(Error('Place guide unavailable'));},6000);
  document.addEventListener('turismo:places-ready',ready);ready();
 });
}
async function chatPlaceReady(promise){
 let timer;try{await Promise.race([Promise.resolve(promise),new Promise((resolve,reject)=>{timer=setTimeout(()=>reject(Error('Place guide unavailable')),6000);})]);}finally{clearTimeout(timer);}
}
async function chatOpenPlace(place,action,button,status,fallback,copy){
 button.disabled=true;status.textContent=copy.opening;fallback.hidden=true;let previousDialog;
 try{
  const guide=await chatPlaceApi();if(guide.ready)await chatPlaceReady(guide.ready);
  const method={open:'open',map:'showOnMap',route:'route'}[action];
  if(!method||typeof guide[method]!=='function')throw Error('Place action unavailable');
  const dialog=document.querySelector('#chat');if(dialog?.open){previousDialog=dialog;dialog.close();}
  window.speechSynthesis?.cancel();window.satipoSquirrel?.setState('idle');
  await guide[method](place.id);status.textContent='';
 }catch{status.textContent=copy.unavailable;fallback.href=chatPlaceDirections(place);fallback.hidden=false;if(previousDialog&&!previousDialog.open)previousDialog.showModal();}
 finally{button.disabled=false;}
}
async function chatRenderPlaces(record){
 const generation=++record.generation,catalog=window.TurismoCatalog;if(!catalog)return;
 try{
  if(catalog.ready)await catalog.ready;
  if(!record.message.isConnected||generation!==record.generation||typeof catalog.findMentioned!=='function')return;
  const matches=chatUniquePlaces(await catalog.findMentioned(`${record.question}\n${record.answer}`));
  if(generation!==record.generation||!record.message.isConnected)return;
  record.panel?.remove();record.panel=null;if(!matches.length)return;
  const copy=chatPlaceCopy(record.english),panel=document.createElement('section');panel.className='chat-place-results';panel.setAttribute('aria-label',copy.title);
  const title=document.createElement('h3');title.className='chat-place-results-title';title.textContent=copy.title;panel.append(title);
  const intro=document.createElement('p');intro.className='chat-place-intro';intro.textContent=matches.length>3?copy.more(matches.length):copy.choose;panel.append(intro);
  matches.slice(0,3).forEach(place=>{
   const card=document.createElement('article');card.className='chat-place-card';card.dataset.placeId=place.id;
   const heading=document.createElement('h4');heading.textContent=place.name;card.append(heading);
   const route=document.createElement('span');route.className='chat-place-route';route.textContent=place.route||place.district||'Satipo';card.append(route);
   const actions=document.createElement('div');actions.className='chat-place-buttons';
   const status=document.createElement('span');status.className='chat-place-status';status.setAttribute('role','status');
   const fallback=document.createElement('a');fallback.className='chat-place-fallback';fallback.textContent=copy.fallback;fallback.target='_blank';fallback.rel='noopener noreferrer';fallback.hidden=true;
   for(const [action,label]of [['open',copy.detail],['map',copy.map],['route',copy.route]]){
    const button=document.createElement('button');button.type='button';button.className='chat-place-action';button.dataset.placeAction=action;button.textContent=label;button.setAttribute('aria-label',`${label}: ${place.name}`);button.addEventListener('click',()=>chatOpenPlace(place,action,button,status,fallback,copy));actions.append(button);
   }
   card.append(actions,status,fallback);panel.append(card);
  });
  const help=document.createElement('p');help.className='chat-place-help';help.textContent=copy.routeHelp;panel.append(help);
  record.message.after(panel);record.panel=panel;
 }catch{/* The answer and retry controls remain usable if the catalog is offline. */}
}
function chatAttachPlaces(message,request,answer){
 const record={message,question:request,answer,english:selectedLanguage()==='en',generation:0,panel:null};chatPlaceRecords.set(message,record);
 if(chatPlaceRecords.size>24)chatPlaceRecords.delete(chatPlaceRecords.keys().next().value);
 void chatRenderPlaces(record);
}
document.addEventListener('turismo:catalog-ready',()=>{for(const record of chatPlaceRecords.values())void chatRenderPlaces(record);});
document.addEventListener('turismo:show-place-map',()=>{const dialog=document.querySelector('#chat');if(dialog?.open)dialog.close();window.speechSynthesis?.cancel();window.satipoSquirrel?.setState('idle');});
function renderExamples(){const holder=document.querySelector('#chatExamples');holder.replaceChildren();const extra=selectedLanguage()==='es'?[{question:'¿Dónde comer?'},{question:'Cafeterías'},{question:'Cataratas'}]:selectedLanguage()==='en'?[{question:'Where can I eat?'},{question:'Coffee shops'},{question:'Waterfalls'}]:[];const list=[...(examples[selectedLanguage()]||[]),...extra].filter((item,i,arr)=>arr.findIndex(x=>x.question===item.question)===i).slice(0,4);list.forEach(e=>{const b=document.createElement('button');b.type='button';b.textContent=e.question;b.title=e.meaningEs||e.question;b.onclick=()=>{question.value=e.question;chatForm.requestSubmit()};holder.append(b)})}
function applyUi(){const t=ui();document.querySelector('#chatTitle').textContent=t.title;document.querySelector('#chatDescription').textContent=t.description;document.querySelector('#languageNote').textContent=t.note;document.querySelector('#questionLabel').textContent=t.question;document.querySelector('#chatPrivacy').textContent=t.privacy;document.querySelector('#voiceLabel').textContent=nativeSelected()?t.noVoice:t.voice;document.querySelector('#voice').disabled=nativeSelected();document.querySelector('#dictate').disabled=busy||nativeSelected();document.querySelector('#dictate').textContent=t.dictate;question.placeholder=t.placeholder;chatForm.querySelector('button').textContent=t.send;renderExamples()}
fetch('/api/chat',{cache:'no-store'}).then(r=>r.ok?r.json():null).then(data=>{if(data?.examples){examples=data.examples;renderExamples()}}).catch(()=>{});applyUi();
function retryButton(container,text){const retry=document.createElement('button');retry.type='button';retry.className='secondary';retry.textContent=ui().retry;retry.style.cssText='display:block;margin-top:12px';retry.onclick=()=>{if(busy)return;retry.remove();question.value=text;chatForm.requestSubmit()};container.append(retry)}
chatForm.onsubmit=async e=>{
 e.preventDefault();if(busy)return;const text=question.value.trim();if(!text)return;
 busy=true;question.value='';appendMessage(text,'user');history.push({role:'user',content:text});
 window.satipoSquirrel?.setState('thinking');
 const placeholder=appendMessage(ui().loading,'assistant'),button=chatForm.querySelector('button');button.disabled=true;language.disabled=true;document.querySelector('#dictate').disabled=true;
 try{
  const res=await fetch('/api/chat',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({messages:history.slice(-9),language:language.value}),signal:AbortSignal.timeout(55000)});
  let data;try{data=await res.json()}catch{throw Error(ui().startup)}
  if(data.language){lastLanguage=data.language;applyUi()}
  if(!res.ok||!data.answer)throw Error(data.error||ui().unavailable);
  const answer=data.answer.replace(/\*\*/g,'');
  const prefix=data.localOnly?'':data.mode==='bulletin'?ui().fallback+'\n'+ui().unavailable+'\n\n':data.mode==='reference'?ui().reference+'\n\n':'';
  placeholder.textContent=prefix+answer;
  chatAttachPlaces(placeholder,text,answer);
  if(data.mode==='bulletin'&&!data.localOnly){placeholder.dataset.source='bulletin';retryButton(placeholder,text)}
  history.push({role:'assistant',content:data.answer});
  if(document.querySelector('#voice').checked&&!nativeSelected()&&window.speechSynthesis){
   speechSynthesis.cancel();const utterance=new SpeechSynthesisUtterance(answer);utterance.lang=selectedLanguage()==='en'?'en-US':'es-PE';
    const account=window.TurismoAccount;const preferred=account?.isPremium()&&account.getState().profile?.voice;const chosen=preferred&&speechSynthesis.getVoices().find(v=>v.voiceURI===preferred);if(chosen){utterance.voice=chosen;utterance.lang=chosen.lang;}
   window.satipoSquirrel?.setState('speaking');
   utterance.onend=()=>window.satipoSquirrel?.setState('idle');
   utterance.onerror=()=>window.satipoSquirrel?.setState('idle');
   speechSynthesis.speak(utterance);
  }else{
   window.satipoSquirrel?.setState('answering',2000);
  }
 }catch(error){
  placeholder.textContent=!navigator.onLine?ui().offline:error.name==='TimeoutError'||error.name==='AbortError'?ui().timeout:error.message||ui().unavailable;
  chatAttachPlaces(placeholder,text,placeholder.textContent);
  if(history.at(-1)?.role==='user'&&history.at(-1)?.content===text)history.pop();retryButton(placeholder,text);
  window.satipoSquirrel?.setState('idle');
 }finally{busy=false;button.disabled=false;language.disabled=false;applyUi();messages.scrollTop+=placeholder.getBoundingClientRect().top-messages.getBoundingClientRect().top}
};
const SpeechRecognition=window.SpeechRecognition||window.webkitSpeechRecognition;
document.querySelector('#dictate').onclick=()=>{if(nativeSelected())return;if(!SpeechRecognition){appendMessage(ui().noDictation,'assistant');return}const recognition=new SpeechRecognition();recognition.lang=selectedLanguage()==='en'?'en-US':'es-PE';recognition.interimResults=false;recognition.onresult=e=>question.value=e.results[0][0].transcript;recognition.onerror=()=>appendMessage(ui().micError,'assistant');recognition.start()};
language.onchange=()=>{history.length=0;lastLanguage=language.value==='auto'?'es':language.value;window.speechSynthesis?.cancel();applyUi();appendMessage(ui().newChat,'assistant');window.satipoSquirrel?.setState('answering',1400)};
