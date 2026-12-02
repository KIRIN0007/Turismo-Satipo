(() => {
  'use strict';
  const $ = s => document.querySelector(s);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  let state = {configured:false,user:null,profile:null}, selectedPet = null;
  let confirmationError='';
  const themes = [{id:'selva',name:'Selva',color:'#146b50'},{id:'lavanda',name:'Lavanda',color:'#8561c5'},{id:'rosa',name:'Rosa',color:'#cf6394'},{id:'oceano',name:'Océano',color:'#2789a9'},{id:'atardecer',name:'Atardecer',color:'#d77944'}];
  const modal = $('#accountModal'), premiumModal = $('#premiumModal');
  if(window.TurismoPets?.css) {const style=document.createElement('style');style.textContent=window.TurismoPets.css;document.head.append(style);}
  const petCaption=$('.pet-caption');if(petCaption&&window.TurismoPets){const preview=document.createElement('div');preview.className='pet-preview';preview.innerHTML=window.TurismoPets.catalog.map(p=>`<div>${window.TurismoPets.render(p.id)}<b>${esc(p.label)}</b>${p.id==='squirrel'?'':`<button type="button" class="pet-play" data-pet-motion="${p.id}" aria-pressed="false" aria-label="Ver animación de ${esc(p.label)}">Ver animación</button>`}</div>`).join('');petCaption.before(preview);}
  const isPremium = () => !!state.user && state.profile?.is_premium === true;
  async function api(path, options={}) {
    const res = await fetch(path,{...options,headers:{'Content-Type':'application/json',...options.headers},cache:'no-store',credentials:'same-origin'});
    let data; try { data=await res.json(); } catch { throw Error('El servidor no pudo responder. Intenta de nuevo.'); }
    if(!res.ok) throw Error(data.error || 'No se pudo completar la acción.');
    return data;
  }
  function notify(message) { const box=$('#accountStatus'); box.textContent=message; }
  function petMarkup(id, cls='') { return window.TurismoPets?.render(id,{className:cls}) || ''; }
  function applyPet() {
    const id = state.profile?.pet_id;
    if(!id) return;
    for(const item of document.querySelectorAll('.mascot-img,.chat-squirrel-img,.chat-toggle-avatar')) {
      if(item.dataset.selectedPet===id || (id==='squirrel' && item.tagName==='IMG')) {item.setAttribute('aria-label',state.profile.pet_name || 'Tu mascota');continue;}
      const replacement=document.createElement('span'); replacement.className=item.className;
      replacement.dataset.selectedPet=id;
      replacement.innerHTML=petMarkup(id); replacement.setAttribute('aria-label',state.profile.pet_name || 'Tu mascota');
      item.replaceWith(replacement);
    }
  }
  function updatePage() {
    const p=state.profile;
    document.documentElement.dataset.theme=isPremium() ? (p.theme||'selva') : 'selva';
    $('#accountOpen').textContent=state.user ? 'Mi cuenta' : 'Entrar / Registrarme';
    const summary=$('#memberSummary');
    if(state.user && p?.pet_id) {
      summary.innerHTML=`<span class="member-avatar">${petMarkup(p.pet_id)}</span><div><span class="tier-label">${isPremium()?'PREMIUM':'CUENTA BÁSICA'}</span><h3>${esc(p.pet_name || 'Tu compañera de viaje')}</h3><p>${isPremium()?'Tu mascota, tus colores y tus recuerdos, contigo.':'Tu primera mascota ya está guardada en tu cuenta.'}</p><button class="journey-button light" data-account>Ver mi cuenta</button></div>`;
    } else {
      summary.innerHTML=`<img src="assets/mascot-squirrel.png" alt="Ardilla guía del grupo" class="member-squirrel"><div><span class="tier-label">EMPIEZA TU HISTORIA</span><h3>Un compañero para cada aventura.</h3><p>Regístrate y elige la mascota que te acompañará por Satipo.</p><button class="journey-button light" data-account>${state.user?'Elegir mi mascota':'Crear mi cuenta'}</button></div>`;
    }
    applyPet();
    document.dispatchEvent(new CustomEvent('turismo:account',{detail:state}));
  }
  async function refresh() {
    try { state=await api('/api/account'); }
    catch { state={configured:false,user:null,profile:null}; }
    updatePage(); return state;
  }
  function switchAuth(mode) {
    const signup=mode==='signup'; $('#authForm').dataset.mode=mode;
    $('#displayNameField').hidden=!signup; $('#displayName').required=signup;
    $('#authPassword').autocomplete=signup?'new-password':'current-password';
    setPasswordVisible(false);
    $('#authSubmit').textContent=signup?'Crear mi cuenta':'Iniciar sesión';
    $('#authHint').textContent=signup?'Después de confirmar tu correo podrás elegir tu primera mascota.':'Recupera tu mascota y tus preferencias desde cualquier dispositivo.';
    document.querySelectorAll('[data-auth-mode]').forEach(b=>b.setAttribute('aria-selected',String(b.dataset.authMode===mode)));
    notify('');
  }
  function setPasswordVisible(visible) {
    $('#authPassword').type=visible?'text':'password';
    const label=visible?'Ocultar contraseña':'Mostrar contraseña';
    $('#togglePassword').setAttribute('aria-pressed',String(visible));
    $('#togglePassword').setAttribute('aria-label',label);
    $('#togglePassword').title=label;
  }
  function petPicker() {
    const current=state.profile?.pet_id;
    selectedPet=current || null;
    const canChoose=!current || isPremium();
    $('#petPicker').hidden=!canChoose;
    $('#lockedPet').hidden=canChoose;
    $('#firstPetNotice').hidden=!!current || isPremium();
    $('#petAcknowledgement').hidden=!!current || isPremium();
    $('#petConfirmAck').checked=false;
    $('#petGrid').innerHTML=(window.TurismoPets?.catalog || []).map(p=>`<button type="button" class="pet-choice ${current===p.id?'selected':''}" data-pet="${p.id}" aria-pressed="${current===p.id}">${petMarkup(p.id)}<b>${esc(p.name)}</b><span>${esc(p.label)}</span></button>`).join('');
    $('#petSave').textContent=current?'Cambiar de mascota':'Confirmar mi primera mascota';
    $('#petSave').disabled=state.serviceConfigured===false || !selectedPet || (!current && !isPremium());
    if(current) $('#lockedPet').innerHTML=`<div class="chosen-pet">${petMarkup(current)}<div><span class="tier-label">TU MASCOTA</span><h3>${esc(state.profile.pet_name)}</h3><p>La primera elección se conserva en el plan básico. Con Premium podrás cambiarla cuando quieras.</p><button class="journey-button" data-premium>Conocer Premium</button></div></div>`;
  }
  function availableVoices() {
    return (window.speechSynthesis?.getVoices()||[]).filter(v=>/^(es|en)(-|_)/i.test(v.lang));
  }
  function renderVoices() {
    const select=$('#preferredVoice'); if(!select) return;
    const voices=availableVoices(),saved=state.profile?.voice||'';
    select.replaceChildren(new Option('Voz automática del navegador',''));
    for(const v of voices) select.add(new Option(`${v.name} · ${v.lang}`,v.voiceURI));
    if(saved&&!voices.some(v=>v.voiceURI===saved))select.add(new Option('Voz guardada (no disponible aquí)',saved));
    select.value=saved;
    const updateAvailability=()=>{
      const missing=!!select.value&&!voices.some(v=>v.voiceURI===select.value);
      $('#testVoice').disabled=missing||!voices.length;
      $('#voiceAvailability').textContent=missing?'Tu voz guardada no está disponible en este navegador. La conservamos en tu cuenta; aquí no puede reproducirse.':voices.length?'Las voces y su lectura dependen de este navegador.':'Este navegador todavía no ofrece voces disponibles. La prueba de voz no está disponible.';
    };
    select.onchange=updateAvailability;updateAvailability();
  }
  function renderAccount() {
    $('#authPanel').hidden=!!state.user; $('#memberPanel').hidden=!state.user;
    $('#accountHeading').textContent=state.user?'Mi rincón de Satipo':'Tu aventura empieza aquí';
    const pendingServices=!!state.user && state.serviceConfigured===false;
    $('#serviceNotice').hidden=state.configured!==false && !pendingServices;
    $('#serviceNotice').textContent=pendingServices?'Tu sesión está activa. La personalización de tu cuenta y los recuerdos privados están pendientes de activación.':'El servicio de cuentas está pendiente de conexión. Puedes seguir explorando la guía.';
    $('#authSubmit').disabled=state.configured===false;
    if(!state.user) { switchAuth($('#authForm').dataset.mode || 'signup'); return; }
    $('#memberEmail').textContent=state.user.email || '';
    $('#memberPlan').textContent=isPremium()?'Premium':'Básico';
    petPicker(); $('#premiumSettings').hidden=!isPremium();
    $('#preferencesForm button[type="submit"]').disabled=state.serviceConfigured===false;
    if(isPremium()) {
      $('#petName').value=state.profile.pet_name||'';
      $('#themePicker').innerHTML=themes.map(t=>`<label class="theme-choice"><input type="radio" name="theme" value="${t.id}" ${state.profile.theme===t.id?'checked':''}><span style="--swatch:${t.color}"></span>${t.name}</label>`).join('');
      if(!$('#themePicker input:checked')) $('#themePicker input').checked=true;
      renderVoices();
    }
    notify('');
  }
  async function openAccount() { renderAccount(); if(!modal.open) modal.showModal();await refresh();renderAccount();if(confirmationError)notify(confirmationError); }
  async function openPremium() {
    if(modal.open) modal.close(); if(!premiumModal.open) premiumModal.showModal();
    window.TurismoPayments?.render(window.TurismoPaymentOptions);
    try { const options=await api('/api/payments/options'); window.TurismoPaymentOptions=options; window.TurismoPayments?.render(options); } catch {}
  }
  function requirePremium(feature) {
    if(isPremium()) return true;
    if(!state.user) { openAccount().then(()=>notify(`Crea tu cuenta para empezar. ${feature} forma parte de Premium.`)); }
    else openPremium();
    return false;
  }
  document.addEventListener('click',e=>{
    if(e.target.closest('[data-account]')) openAccount();
    if(e.target.closest('[data-premium]')) openPremium();
    const pet=e.target.closest('button[data-pet]');
    if(pet) {
      selectedPet=pet.dataset.pet;
      document.querySelectorAll('button[data-pet]').forEach(b=>{b.classList.toggle('selected',b===pet);b.setAttribute('aria-pressed',String(b===pet));});
      $('#petSave').disabled=state.serviceConfigured===false || (!state.profile?.pet_id && !isPremium() && !$('#petConfirmAck').checked);
    }
    const play=e.target.closest('[data-pet-motion]');
    if(play) {
      const art=play.parentElement.querySelector('.pet-portrait');
      if(!art || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      const active=!art.classList.contains('is-playing');
      const clip=art.querySelector('.pet-motion');
      if(active && clip && !art.classList.contains('is-ready')) {
        const ready=()=>{if(clip.naturalWidth)art.classList.add('is-ready');};
        if(clip.complete && clip.naturalWidth) ready();
        else {
          clip.addEventListener('load',ready,{once:true});
          clip.addEventListener('error',()=>{art.classList.remove('is-playing');play.setAttribute('aria-pressed','false');play.textContent='Animación no disponible';play.disabled=true;},{once:true});
          clip.loading='eager';
        }
      }
      art.classList.toggle('is-playing',active);play.setAttribute('aria-pressed',String(active));
      play.textContent=active?'Ver ilustración':'Ver animación';
    }
  });
  $('#accountOpen').onclick=openAccount;
  $('#togglePassword').onclick=()=>setPasswordVisible($('#authPassword').type==='password');
  modal.addEventListener('close',()=>setPasswordVisible(false));
  $('#closeAccount').onclick=()=>modal.close(); $('#closePremium').onclick=()=>premiumModal.close();
  premiumModal.addEventListener('close',()=>window.TurismoPayments?.reset());
  modal.addEventListener('click',e=>{if(e.target===modal) {const r=modal.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)modal.close();}});
  document.querySelectorAll('[data-auth-mode]').forEach(b=>b.onclick=()=>switchAuth(b.dataset.authMode));
  $('#authForm').onsubmit=async e=>{
    e.preventDefault(); setPasswordVisible(false); const button=$('#authSubmit');button.disabled=true;notify('Conectando tu cuenta…');
    try {
      const mode=e.target.dataset.mode;
      const result=await api('/api/account/'+(mode==='signup'?'signup':'signin'),{method:'POST',body:JSON.stringify({email:$('#authEmail').value.trim(),password:$('#authPassword').value,displayName:$('#displayName').value.trim()})});
      $('#authPassword').value='';
      if(result.confirmationRequired) { notify('Revisa tu correo y confirma el registro. Después vuelve para iniciar sesión y elegir tu mascota.');switchAuth('signin');notify('Registro recibido. Confirma tu correo antes de iniciar sesión.'); }
      else { await refresh();renderAccount(); }
    } catch(error) { notify(error.message); }
    finally { button.disabled=state.configured===false; }
  };
  $('#petConfirmAck').onchange=()=>$('#petSave').disabled=state.serviceConfigured===false || !selectedPet || (!state.profile?.pet_id && !isPremium() && !$('#petConfirmAck').checked);
  $('#petSave').onclick=async()=>{
    if(!selectedPet)return; $('#petSave').disabled=true;notify('Guardando tu compañera de viaje…');
    try { await api('/api/account/profile',{method:'PATCH',body:JSON.stringify({petId:selectedPet})});await refresh();renderAccount();notify('Tu mascota está guardada en tu cuenta.'); }
    catch(error) { notify(error.message);$('#petSave').disabled=false; }
  };
  $('#preferencesForm').onsubmit=async e=>{
    e.preventDefault();if(!requirePremium('La personalización'))return;
    const button=e.target.querySelector('button[type=submit]');button.disabled=true;
    try { await api('/api/account/profile',{method:'PATCH',body:JSON.stringify({petName:$('#petName').value.trim(),theme:$('#themePicker input:checked').value,voice:$('#preferredVoice').value})});await refresh();notify('Tu estilo se guardó.'); }
    catch(error) { notify(error.message); }finally {button.disabled=false;}
  };
  $('#signOut').onclick=async()=>{try {await api('/api/account/signout',{method:'POST',body:'{}'});await refresh();renderAccount();location.reload();} catch(error){notify(error.message);}};
  $('#testVoice').onclick=()=>{
    if(!isPremium())return;
    const synth=window.speechSynthesis;if(!synth) {notify('La voz no está disponible en este navegador.');return;}
    const utterance=new SpeechSynthesisUtterance('¡Hola! Tu próxima aventura empieza en Turismo Satipo.');
    const v=availableVoices().find(v=>v.voiceURI===$('#preferredVoice').value);if(v){utterance.voice=v;utterance.lang=v.lang;}else utterance.lang='es-PE';
    synth.cancel();synth.speak(utterance);
  };
  window.speechSynthesis?.addEventListener('voiceschanged',renderVoices);
  window.addEventListener('load',applyPet);
  const petObserver=new MutationObserver(records=>{if(records.some(r=>[...r.addedNodes].some(n=>n.nodeType===1&&(n.matches?.('.mascot-img,.chat-squirrel-img,.chat-toggle-avatar')||n.querySelector?.('.mascot-img,.chat-squirrel-img,.chat-toggle-avatar')))))applyPet();});
  petObserver.observe(document.body,{childList:true,subtree:true});
  const fragment=new URLSearchParams(location.hash.slice(1));
  async function init() {
    if(fragment.get('access_token') && fragment.get('refresh_token')) {
      const accessToken=fragment.get('access_token'), refreshToken=fragment.get('refresh_token');
      window.history.replaceState(null,'',location.pathname+location.search);
      try {await api('/api/account/confirm',{method:'POST',body:JSON.stringify({accessToken,refreshToken})});}catch{confirmationError='No se pudo completar la confirmación. Intenta iniciar sesión con tu correo y contraseña; si tu enlace venció, solicita un nuevo registro.';}
    }
    await refresh();
    if(state.user&&!state.profile?.pet_id)openAccount();
    if(confirmationError)openAccount();
  }
  window.TurismoAccount={api,refresh,isPremium,getState:()=>state,requirePremium,openAccount,openPremium,petMarkup,ready:init()};
})();
