(() => {
  'use strict';
  const normalize = text => String(text || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const escape = text => String(text ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const node = (tag, cls, text) => { const item=document.createElement(tag); if(cls)item.className=cls; if(text!=null)item.textContent=text; return item; };
  const ringContains = (point, ring) => {
    let inside=false;
    for(let i=0,j=ring.length-1;i<ring.length;j=i++) {
      const [x,y]=ring[i], [px,py]=ring[j];
      if((y>point[1])!==(py>point[1]) && point[0]<(px-x)*(point[1]-y)/(py-y)+x) inside=!inside;
    }
    return inside;
  };
  const polygonContains = (point, rings) => rings.length>0 && ringContains(point,rings[0]) && !rings.slice(1).some(ring=>ringContains(point,ring));
  const geometryContains = (point, geometry) => geometry?.type==='Polygon' ? polygonContains(point,geometry.coordinates) : geometry?.type==='MultiPolygon' && geometry.coordinates.some(polygon=>polygonContains(point,polygon));
  const dateLabel = value => { const date=new Date(value); return Number.isNaN(+date)?'':date.toLocaleDateString('es-PE',{day:'numeric',month:'long',year:'numeric'}); };
  const safeImage = memory => { try {const raw=memory.imageUrl||memory.image_url;if(!raw)return '';const url=new URL(raw,location.origin);return url.protocol==='https:'||(url.origin===location.origin&&url.protocol==='http:')?url.href:'';} catch {return '';} };
  function download(blob,name) {const url=URL.createObjectURL(blob),link=node('a');link.href=url;link.download=name;document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}
  function readPlaces(data) {
    const groups=Array.isArray(data)?data:(data.districts||data.routes||data.places||[]), result=[];
    const districts=['Satipo','Río Negro','Mazamari','Llaylla','Pangoa','Coviriali','Pampa Hermosa','Río Tambo'];
    groups.forEach((group,i)=>{
      const items=Array.isArray(group)?group:(group.places||group.stops);
      if(items)items.forEach((item,j)=>result.push({id:String(item.id||`route-${i}-stop-${j}`),name:typeof item==='string'?item:item.name,route:group.name||group.district||districts[i]||'Recorrido del manual'}));
      else if(group.name)result.push({id:String(group.id||`place-${i}`),name:group.name,route:group.district||group.route||'Recorrido del manual'});
    });
    return result.filter(item=>item.name);
  }
  function init() {
    if(document.getElementById('pasaporte'))return;
    const section=node('section','journey-passport');section.id='pasaporte';
    section.innerHTML=`
      <header class="jp-heading"><div><p class="jp-kicker">TU HISTORIA EN LA SELVA</p><h2>Mi pasaporte de <span>Satipo</span></h2><p>Explora los recorridos del boletín y guarda las fotografías de tus viajes en un mapa privado.</p></div><button class="jp-button" data-jp-camera>Abrir cámara <span class="jp-premium">Premium</span></button></header>
      <div class="jp-stats"><span><strong id="jpDistrictCount">9</strong> distritos por descubrir</span><span><strong id="jpPlaceCount">60</strong> paradas del manual</span><span><strong id="jpMemoryCount">0</strong> recuerdos tuyos</span></div>
      <div class="jp-explorer"><div class="jp-map-wrap"><div id="memoryMap" aria-label="Mapa de distritos y recuerdos privados de Satipo"></div><div class="jp-map-caption"><span class="jp-dot"></span> Los distritos son el punto de partida. Tus fotografías crean tu mapa.</div></div>
      <aside class="jp-catalog"><p class="jp-kicker">RECORRIDOS DEL MANUAL</p><h3>¿Qué quieres descubrir?</h3><label for="jpDistrict">Filtrar recorrido</label><select id="jpDistrict"><option value="">Todos los recorridos</option></select><label for="jpSearch">Buscar una parada</label><input id="jpSearch" type="search" placeholder="Cataratas, café, miradores…" autocomplete="off"><p class="jp-catalog-count" id="jpCatalogCount"></p><div id="jpPlaces" class="jp-place-list"></div><p class="jp-small">Los recorridos pueden salir de su distrito. Las coordenadas exactas de cada parada están pendientes de verificación: el mapa resalta el distrito del recorrido, sin colocar pines de atractivos.</p></aside></div>
      <div id="jpSelectedPlace" class="jp-selection" hidden><div><span class="jp-kicker">EN TU PRÓXIMA AVENTURA</span><h3 id="jpSelectedName"></h3><p id="jpSelectedRoute"></p></div><a id="jpSelectedMaps" class="jp-button jp-outline" target="_blank" rel="noopener noreferrer">Buscar en Google Maps</a><button class="jp-button" data-jp-camera>Elegir para mi foto</button></div>
      <div class="jp-gallery-heading"><div><p class="jp-kicker">MOMENTOS QUE SE QUEDAN</p><h3>Mis recuerdos de viaje</h3><p>Solo tú puedes ver las fotos de tu cuenta.</p></div><div class="jp-export"><button id="jpExportJSON" class="jp-button jp-outline">Exportar JSON</button><button id="jpExportGeoJSON" class="jp-button jp-outline">Exportar GeoJSON</button></div></div>
      <p id="jpStatus" class="jp-status" role="status" aria-live="polite"></p><div id="jpMemories" class="jp-memories"></div><p class="jp-small jp-export-note">Las exportaciones incluyen ubicaciones y enlaces privados a las imágenes con una duración de 15 minutos. Descarga cada fotografía para conservarla. Los mapas de fondo y Google Maps necesitan conexión; este pasaporte no descarga mapas sin internet.</p>
      <dialog id="jpCameraDialog" class="jp-camera-dialog" aria-labelledby="jpCameraTitle"><div class="jp-dialog-heading"><div><p class="jp-kicker">UN RECUERDO SOLO TUYO</p><h3 id="jpCameraTitle">Tu aventura, en una foto</h3></div><button id="jpCloseCamera" class="jp-close" aria-label="Cerrar cámara">×</button></div><p id="jpCameraHint">Abre la cámara y captura un momento dentro de la provincia de Satipo.</p><div class="jp-camera-frame"><video id="jpVideo" autoplay muted playsinline></video><img id="jpPhotoPreview" alt="Vista previa de tu recuerdo" hidden></div><div id="jpLiveActions" class="jp-camera-actions"><button id="jpSwitchCamera" class="jp-button jp-outline">Cambiar cámara</button><button id="jpCapture" class="jp-button">Tomar foto y ubicarme</button></div><p id="jpCaptureStatus" class="jp-status" role="status" aria-live="polite"></p><div id="jpReview" hidden><div class="jp-location"><strong id="jpReviewDistrict"></strong><span id="jpReviewAccuracy"></span></div><label for="jpPhotoPlace">Lugar que indicas (opcional)</label><select id="jpPhotoPlace"></select><p class="jp-small">Esta etiqueta la eliges tú. El distrito se obtiene del GPS; la selección del lugar no verifica que estés en ese atractivo.</p><label for="jpCaption">Ponle una historia</label><textarea id="jpCaption" maxlength="500" rows="3" placeholder="¿Qué hizo especial este momento?"></textarea><p class="jp-small">Al guardar, la foto y su ubicación se enviarán a tu cuenta privada. La vista previa todavía no se ha subido.</p><div class="jp-camera-actions"><button id="jpRetake" class="jp-button jp-outline">Volver a tomar</button><button id="jpSaveMemory" class="jp-button">Guardar recuerdo</button></div></div></dialog>`;
    const before=document.getElementById('boletin');if(before)before.before(section);else document.querySelector('main')?.append(section);
    const $=selector=>section.querySelector(selector), account=()=>window.TurismoAccount;
    let geography=null,places=[],memories=[],selectedPlace=null,selectedDistrict='',map,districtLayer,labelLayer,photoLayer;
    let stream=null,facing='environment',pending=null,cameraGeneration=0,loading=false,activeUser=null,loadGeneration=0;
    const setStatus=(text,error=false)=>{$('#jpStatus').textContent=text;$('#jpStatus').classList.toggle('jp-error',error);};
    const cameraStatus=(text,error=false)=>{$('#jpCaptureStatus').textContent=text;$('#jpCaptureStatus').classList.toggle('jp-error',error);};
    const locateDistrict=(lat,lng)=>geography?.features.find(feature=>geometryContains([lng,lat],feature.geometry));
    const mapsUrl=place=>'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(`${place.name}, Satipo, Junín, Perú`);
    function selectDistrict(name,focus=true) {
      selectedDistrict=name;$('#jpDistrict').value=name;renderPlaces();
      districtLayer?.eachLayer(layer=>{const chosen=normalize(layer.feature.properties.name)===normalize(name);layer.setStyle({color:chosen?'#bc7822':'#267e62',weight:chosen?3:1.5,fillColor:chosen?'#f5c869':'#93d8b3',fillOpacity:chosen ? .58 : .24});if(chosen&&focus)map.fitBounds(layer.getBounds(),{padding:[35,35],maxZoom:11});});
    }
    function choosePlace(place) {selectedPlace=place;$('#jpSelectedPlace').hidden=false;$('#jpSelectedName').textContent=place.name;$('#jpSelectedRoute').textContent=`Recorrido del manual: ${place.route}. Ubicación exacta pendiente de verificar.`;$('#jpSelectedMaps').href=mapsUrl(place);selectDistrict(place.route);}
    function renderPlaces() {
      const term=normalize($('#jpSearch').value),list=$('#jpPlaces');list.replaceChildren();
      const shown=places.filter(place=>(!selectedDistrict||normalize(place.route)===normalize(selectedDistrict))&&normalize(`${place.name} ${place.route}`).includes(term));
      $('#jpCatalogCount').textContent=`${shown.length} ${shown.length===1?'parada':'paradas'} en el catálogo`;
      shown.forEach(place=>{const item=node('button','jp-place');item.type='button';item.append(node('span','jp-place-route',place.route),node('strong','',place.name),node('span','jp-place-action','Ver recorrido y elegir →'));item.addEventListener('click',()=>choosePlace(place));list.append(item);});
      if(!shown.length)list.append(node('p','jp-empty-note','No hay paradas con esa búsqueda. Prueba con otro nombre.'));
    }
    function renderLabels() {
      if(!map||!labelLayer)return;labelLayer.clearLayers();
      geography.features.forEach(feature=>{const p=feature.properties,count=memories.filter(memory=>normalize(memory.district)===normalize(p.name)).length,anchor=p.labelAnchor;if(!anchor)return;window.L.marker([anchor[1],anchor[0]],{interactive:false,keyboard:false,icon:window.L.divIcon({className:'jp-district-label',html:`<strong>${escape(p.name)}</strong><span>${count} ${count===1?'recuerdo':'recuerdos'}</span>`,iconSize:[126,42],iconAnchor:[63,21]})}).addTo(labelLayer);});
    }
    function renderMarkers() {
      if(!map||!photoLayer)return;photoLayer.clearLayers();
      memories.forEach(memory=>{const lat=Number(memory.lat),lng=Number(memory.lng),url=safeImage(memory);if(!Number.isFinite(lat)||!Number.isFinite(lng)||!locateDistrict(lat,lng)||!url)return;
        const content=node('div','jp-map-popup'),image=node('img');image.src=url;image.alt='Tu fotografía de viaje';image.referrerPolicy='no-referrer';content.append(image,node('strong','',memory.district),node('p','',memory.caption||'Mi recuerdo de Satipo'),node('small','',dateLabel(memory.createdAt||memory.created_at)));
        window.L.marker([lat,lng],{title:`Tu recuerdo en ${memory.district}`,icon:window.L.divIcon({className:'jp-memory-marker',html:`<img src="${escape(url)}" alt="Fotografía privada" referrerpolicy="no-referrer">`,iconSize:[48,54],iconAnchor:[24,51]})}).bindPopup(content).addTo(photoLayer);
      });renderLabels();
    }
    function initMap() {
      if(!window.L){$('#memoryMap').append(node('p','jp-map-fallback','El mapa no pudo cargarse. El catálogo y tus recuerdos siguen disponibles.'));return;}
      map=window.L.map('memoryMap',{scrollWheelZoom:false,minZoom:7,maxZoom:18});
      window.L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> · Límites referenciales INEI / SERFOR'}).addTo(map);
      districtLayer=window.L.geoJSON(geography,{style:{color:'#267e62',weight:1.5,fillColor:'#93d8b3',fillOpacity:.24},onEachFeature:(feature,layer)=>{layer.bindTooltip(feature.properties.name);layer.on('click',()=>selectDistrict(feature.properties.name,false));}}).addTo(map);
      labelLayer=window.L.layerGroup().addTo(map);photoLayer=window.L.layerGroup().addTo(map);map.fitBounds(districtLayer.getBounds(),{padding:[20,20]});renderMarkers();
      if(window.ResizeObserver)new ResizeObserver(()=>map.invalidateSize()).observe($('#memoryMap'));
    }
    function renderMemories() {
      const gallery=$('#jpMemories');gallery.replaceChildren();$('#jpMemoryCount').textContent=String(memories.length);renderMarkers();
      const user=account()?.getState()?.user;
      if(!user||!memories.length){const empty=node('div','jp-empty-card');empty.append(node('span','jp-empty-badge','MI PASAPORTE'),node('h4','',user?'Tu primera aventura empieza aquí':'Entra y comienza tu historia'),node('p','',user?'Cuando tengas Premium, toma una foto en Satipo y guárdala en este mapa.':'Crea tu cuenta para elegir una mascota. Con Premium podrás guardar fotografías y sus ubicaciones.'));const button=node('button','jp-button',user?'Abrir cámara Premium':'Entrar / Registrarme');button.addEventListener('click',()=>user?openCamera():account()?.openAccount());empty.append(button);gallery.append(empty);return;}
      memories.forEach(memory=>{const card=node('article','jp-memory-card'),url=safeImage(memory);if(url){const image=node('img','jp-memory-photo');image.src=url;image.alt=memory.caption||`Tu recuerdo en ${memory.district}`;image.loading='lazy';image.referrerPolicy='no-referrer';card.append(image);}const body=node('div','jp-memory-body'),place=places.find(item=>item.id===(memory.placeId||memory.place_id));body.append(node('span','jp-memory-district',memory.district),node('h4','',memory.caption||'Un momento en la selva'),node('p','',dateLabel(memory.createdAt||memory.created_at)));if(place)body.append(node('p','jp-small',`Lugar que indicas: ${place.name}`));body.append(node('p','jp-small',`Precisión GPS: ${Math.round(memory.accuracy)} m`));const actions=node('div','jp-memory-actions'),save=node('button','jp-link-button','Descargar foto'),remove=node('button','jp-link-button jp-delete','Eliminar');
        save.addEventListener('click',async()=>{save.disabled=true;try{const response=await fetch(url,{credentials:'omit',referrerPolicy:'no-referrer'});if(!response.ok)throw Error('El enlace de la foto caducó. Actualiza tus recuerdos y vuelve a intentarlo.');const blob=await response.blob();if(!blob.type.startsWith('image/'))throw Error('No se pudo descargar la imagen.');download(blob,`satipo-${memory.id}.jpg`);}catch(error){setStatus(error.message,true);}finally{save.disabled=false;}});
        remove.addEventListener('click',async()=>{if(!confirm('¿Eliminar esta fotografía y su ubicación de tu cuenta? Esta acción no se puede deshacer.'))return;const owner=account()?.getState()?.user?.id;remove.disabled=true;try{await account().api(`/api/memories/${encodeURIComponent(memory.id)}`,{method:'DELETE'});if(owner!==account()?.getState()?.user?.id)return;memories=memories.filter(item=>item.id!==memory.id);renderMemories();setStatus('Recuerdo eliminado de tu cuenta.');}catch(error){setStatus(error.message,true);}finally{remove.disabled=false;}});
        actions.append(save,remove);body.append(actions);card.append(body);gallery.append(card);
      });
    }
    async function loadMemories() {
      const generation=++loadGeneration,user=account()?.getState()?.user;if(!user){memories=[];renderMemories();return;}
      try{const data=await account().api('/api/memories');if(generation!==loadGeneration||user.id!==account()?.getState()?.user?.id)return;memories=Array.isArray(data.memories)?data.memories:[];renderMemories();setStatus(memories.length?'Tus recuerdos privados están al día.':'Todavía no hay fotografías guardadas en tu cuenta.');}catch(error){if(generation===loadGeneration)setStatus(error.message,true);}
    }
    function stopStream(){if(stream)stream.getTracks().forEach(track=>track.stop());stream=null;$('#jpVideo').srcObject=null;}
    function clearCapture(){pending=null;$('#jpPhotoPreview').hidden=true;$('#jpPhotoPreview').removeAttribute('src');$('#jpReview').hidden=true;$('#jpCaption').value='';$('#jpVideo').hidden=false;$('#jpLiveActions').hidden=false;$('#jpCapture').textContent='Tomar foto y ubicarme';$('#jpSaveMemory').disabled=false;}
    function closeCamera(){cameraGeneration++;loading=false;stopStream();clearCapture();cameraStatus('');if($('#jpCameraDialog').open)$('#jpCameraDialog').close();}
    async function startCamera(){
      const generation=++cameraGeneration;loading=false;stopStream();clearCapture();$('#jpCapture').disabled=true;cameraStatus('Preparando la cámara…');$('#jpCameraHint').textContent='La foto se revisará antes de guardarse. La ubicación se solicita cuando tocas «Tomar foto y ubicarme».';
      if(!navigator.mediaDevices?.getUserMedia){cameraStatus('Este navegador no permite abrir la cámara. Usa una versión actual de Chrome, Edge o Safari con conexión HTTPS.',true);return;}
      try{const current=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:facing},width:{ideal:1600},height:{ideal:1200}},audio:false});if(generation!==cameraGeneration||!$('#jpCameraDialog').open){current.getTracks().forEach(track=>track.stop());return;}stream=current;$('#jpVideo').srcObject=current;$('#jpVideo').classList.toggle('jp-mirrored',facing==='user');await $('#jpVideo').play();if(generation===cameraGeneration){$('#jpCapture').disabled=false;cameraStatus('Cámara lista. Busca un lugar seguro para tomar tu fotografía.');}}catch(error){if(generation===cameraGeneration)cameraStatus(error.name==='NotAllowedError'?'Permite el acceso a la cámara en tu navegador para tomar una fotografía.':'No se pudo abrir la cámara. Revisa que no esté siendo usada por otra aplicación.',true);}
    }
    async function openCamera(){if(!account()){setStatus('La cuenta aún está cargando. Intenta de nuevo en un momento.',true);return;}await account().ready;if(!account().requirePremium('La cámara y recuerdos privados'))return;await datasetReady;if(!geography){setStatus('No se pudo cargar el límite de Satipo. La cámara necesita este límite para validar la ubicación.',true);return;}if(!$('#jpCameraDialog').open)$('#jpCameraDialog').showModal();await startCamera();}
    function fillReview(){
      $('#jpReviewDistrict').textContent=`${pending.district} · Satipo`;$('#jpReviewAccuracy').textContent=`GPS ±${Math.round(pending.accuracy)} m · ${pending.lat.toFixed(5)}, ${pending.lng.toFixed(5)}`;
      const select=$('#jpPhotoPlace');select.replaceChildren();const none=node('option','','Recuerdo de viaje (sin lugar específico)');none.value='';select.append(none);places.forEach(place=>{const option=node('option','',`${place.name} · recorrido ${place.route}`);option.value=place.id;select.append(option);});if(selectedPlace)select.value=selectedPlace.id;
      $('#jpReview').hidden=false;$('#jpLiveActions').hidden=true;$('#jpCameraHint').textContent='Revisa tu fotografía y su ubicación. Tú decides cuándo guardarla.';
    }
    async function capture(){
      if(loading||!account()?.requirePremium('La cámara y recuerdos privados'))return;
      const video=$('#jpVideo');if(video.readyState<2||!video.videoWidth){cameraStatus('La cámara todavía no está lista.',true);return;}if(!navigator.geolocation){cameraStatus('Este navegador no permite obtener la ubicación.',true);return;}
      loading=true;const generation=cameraGeneration;$('#jpCapture').disabled=true;cameraStatus('Capturando la fotografía y comprobando tu ubicación…');
      const canvas=document.createElement('canvas'),scale=Math.min(1,1280/Math.max(video.videoWidth,video.videoHeight));canvas.width=Math.round(video.videoWidth*scale);canvas.height=Math.round(video.videoHeight*scale);canvas.getContext('2d').drawImage(video,0,0,canvas.width,canvas.height);const image=canvas.toDataURL('image/jpeg',.8);stopStream();video.hidden=true;$('#jpPhotoPreview').src=image;$('#jpPhotoPreview').hidden=false;
      try{const position=await new Promise((resolve,reject)=>navigator.geolocation.getCurrentPosition(resolve,reject,{enableHighAccuracy:true,timeout:20000,maximumAge:0}));if(generation!==cameraGeneration||!$('#jpCameraDialog').open)return;const {latitude:lat,longitude:lng,accuracy}=position.coords;if(!Number.isFinite(lat)||!Number.isFinite(lng)||!Number.isFinite(accuracy)||accuracy<=0||accuracy>200)throw Error('La ubicación no es suficientemente precisa (máximo 200 m). Activa el GPS, acércate a un espacio abierto y vuelve a tomar la foto.');const district=locateDistrict(lat,lng);if(!district)throw Error('Esta ubicación está fuera de la provincia de Satipo. Solo puedes guardar fotografías tomadas dentro de Satipo.');pending={image,lat,lng,accuracy,district:district.properties.name};fillReview();cameraStatus('Ubicación dentro de Satipo. La fotografía sigue solo en la vista previa.');}
      catch(error){if(generation!==cameraGeneration)return;pending=null;$('#jpPhotoPreview').hidden=true;$('#jpPhotoPreview').removeAttribute('src');cameraStatus(error.code===1?'Permite tu ubicación precisa para guardar un recuerdo en el mapa.':error.code===2||error.code===3?'No se pudo obtener una ubicación reciente. Activa el GPS y vuelve a intentarlo.':error.message,true);$('#jpCameraHint').textContent='No se ha guardado ni enviado ninguna fotografía. Puedes volver a abrir la cámara para intentarlo.';$('#jpCapture').textContent='Volver a abrir cámara';$('#jpCapture').disabled=false;}
      finally{if(generation===cameraGeneration)loading=false;}
    }
    async function saveMemory(){
      if(!pending||loading||!account()?.requirePremium('La cámara y recuerdos privados'))return;
      loading=true;$('#jpSaveMemory').disabled=true;cameraStatus('Guardando tu recuerdo privado…');const owner=account().getState()?.user?.id,photo=pending,generation=cameraGeneration;
      try{const result=await account().api('/api/memories',{method:'POST',body:JSON.stringify({...photo,placeId:$('#jpPhotoPlace').value||null,caption:$('#jpCaption').value.trim()})});if(owner!==account()?.getState()?.user?.id)return;if(generation!==cameraGeneration){await loadMemories();return;}if(result.memory)memories=[result.memory,...memories.filter(item=>item.id!==result.memory.id)];else await loadMemories();closeCamera();renderMemories();setStatus('Tu fotografía ya forma parte de tu pasaporte privado.');map?.setView([photo.lat,photo.lng],12);}
      catch(error){if(owner===account()?.getState()?.user?.id&&generation===cameraGeneration)cameraStatus(error.message,true);}
      finally{if(generation===cameraGeneration){loading=false;$('#jpSaveMemory').disabled=false;}}
    }
    async function exportMemories(geoJSON=false){
      if(!account()?.getState()?.user){account()?.openAccount();return;}const owner=account().getState().user.id;
      try{const response=await account().api('/api/memories');if(owner!==account()?.getState()?.user?.id)return;memories=response.memories||[];renderMemories();const metadata={application:'Turismo Satipo',exportedAt:new Date().toISOString(),privacy:'Exportación privada: contiene ubicaciones y enlaces temporales a fotografías. No la publiques sin revisarla.',imageUrlsExpireAfterSeconds:900,mapTilesIncluded:false,boundariesSource:'INEI / SERFOR; ver docs/GEOGRAFIA.md'},entries=memories.map(memory=>({id:memory.id,district:memory.district,placeId:memory.placeId||null,caption:memory.caption||'',lat:memory.lat,lng:memory.lng,accuracy:memory.accuracy,createdAt:memory.createdAt||memory.created_at,imageUrl:safeImage(memory)}));const data=geoJSON?{type:'FeatureCollection',metadata,features:entries.map(({lat,lng,...properties})=>({type:'Feature',geometry:{type:'Point',coordinates:[lng,lat]},properties}))}:{metadata,memories:entries};download(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}),`mis-recuerdos-satipo-${new Date().toISOString().slice(0,10)}.${geoJSON?'geojson':'json'}`);setStatus('Exportación descargada. Los enlaces privados a las fotos caducan en 15 minutos; usa «Descargar foto» para conservar cada imagen.');}catch(error){if(owner===account()?.getState()?.user?.id)setStatus(error.message,true);}
    }
    async function syncAccount(event){const state=event?.detail||account()?.getState(),id=state?.user?.id||null;if(id!==activeUser){activeUser=id;loadGeneration++;closeCamera();memories=[];renderMemories();setStatus(id?'Cargando tus recuerdos privados…':'Entra a tu cuenta para ver tus recuerdos privados.');if(id)await loadMemories();}else if(!account()?.isPremium()&&$('#jpCameraDialog').open)closeCamera();}
    section.querySelectorAll('[data-jp-camera]').forEach(button=>button.addEventListener('click',openCamera));
    $('#jpDistrict').addEventListener('change',event=>selectDistrict(event.target.value));$('#jpSearch').addEventListener('input',renderPlaces);$('#jpCloseCamera').addEventListener('click',closeCamera);$('#jpCameraDialog').addEventListener('cancel',event=>{event.preventDefault();closeCamera();});$('#jpSwitchCamera').addEventListener('click',()=>{facing=facing==='user'?'environment':'user';startCamera();});$('#jpCapture').addEventListener('click',()=>stream?capture():startCamera());$('#jpRetake').addEventListener('click',startCamera);$('#jpSaveMemory').addEventListener('click',saveMemory);$('#jpExportJSON').addEventListener('click',()=>exportMemories());$('#jpExportGeoJSON').addEventListener('click',()=>exportMemories(true));
    document.addEventListener('turismo:account',syncAccount);document.addEventListener('visibilitychange',()=>{if(document.hidden)closeCamera();});window.addEventListener('pagehide',closeCamera);
    const datasetReady=Promise.allSettled([fetch('/data/satipo-geography.json').then(response=>{if(!response.ok)throw Error('Límites no disponibles');return response.json();}),fetch('/data/places.json').then(response=>{if(!response.ok)throw Error('Catálogo no disponible');return response.json();})]).then(results=>{if(results[0].status==='fulfilled')geography=results[0].value;if(results[1].status==='fulfilled')places=readPlaces(results[1].value);const routes=[...new Set(places.map(place=>place.route))];if(geography)geography.features.forEach(feature=>{if(!routes.some(name=>normalize(name)===normalize(feature.properties.name)))routes.push(feature.properties.name);});routes.forEach(name=>{const option=node('option','',name);option.value=name;$('#jpDistrict').append(option);});$('#jpPlaceCount').textContent=String(places.length);$('#jpDistrictCount').textContent=String(geography?.features.length||9);renderPlaces();if(geography)initMap();else $('#memoryMap').append(node('p','jp-map-fallback','Los límites de Satipo no pudieron cargarse. La cámara no se habilitará hasta poder validar la ubicación.'));renderMemories();if(results.some(result=>result.status==='rejected'))setStatus('No se pudo cargar una parte del mapa o catálogo. Actualiza la página para reintentar.',true);});
    Promise.resolve(account()?.ready).then(()=>syncAccount());
    window.TurismoJourney={refresh:loadMemories,openCamera,closeCamera,locateDistrict:(lat,lng)=>locateDistrict(lat,lng)?.properties||null,ready:datasetReady};
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
