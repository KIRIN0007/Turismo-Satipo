/* Audio stays in this tab. Browser speech recognition is optional and may use
 * the browser vendor's service; it is never enabled without an explicit choice.
 * No audio blob is uploaded by this module.
 */
(() => {
  'use strict';
  const MAX_SECONDS = 120;
  const MAX_BYTES = 8 * 1024 * 1024;
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  let modal, startButton, stopButton, useButton, transcript, audio, status, timerText;
  let transcribeChoice, languageChoice, transcriptionNote;
  let stream = null, recorder = null, recognition = null, audioURL = '';
  let chunks = [], totalBytes = 0, timer = null, startedAt = 0;
  let pending = false, recording = false, stopping = false, session = 0;
  let textTouched = false, owner = null;

  const premium = () => window.TurismoAccount?.isPremium?.() === true;
  const currentUser = () => window.TurismoAccount?.getState?.()?.user?.id || null;
  const setStatus = message => { if (status) status.textContent = message; };
  const microphoneAvailable = () => !!(window.MediaRecorder && navigator.mediaDevices?.getUserMedia);
  const formatTime = seconds => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

  function stopTracks() {
    if (stream) for (const track of stream.getTracks()) track.stop();
    stream = null;
  }

  function stopRecognition(abort = false) {
    const active = recognition;
    recognition = null;
    if (!active) return;
    try { abort ? active.abort() : active.stop(); } catch { /* already stopped */ }
  }

  function clearPreview() {
    if (audio) {
      audio.pause();
      audio.removeAttribute('src');
      audio.load();
      audio.hidden = true;
    }
    if (audioURL) URL.revokeObjectURL(audioURL);
    audioURL = '';
  }

  function updateControls() {
    if (!modal) return;
    startButton.disabled = pending || recording || stopping || !microphoneAvailable();
    stopButton.disabled = !recording || stopping;
    useButton.disabled = pending || recording || stopping || !transcript.value.trim();
    transcript.disabled = pending || recording || stopping;
    transcribeChoice.disabled = pending || recording || stopping || !SpeechRecognition;
    languageChoice.disabled = pending || recording || stopping;
    startButton.textContent = pending ? 'Preparando micrófono…' : recording ? 'Grabando…' : (audioURL ? 'Grabar de nuevo' : 'Comenzar grabación');
    modal.classList.toggle('is-recording', recording);
    modal.setAttribute('aria-busy', String(pending || stopping));
  }

  function resetSession() {
    // Invalidate every pending permission, recorder and recognition callback.
    session++;
    recording = false;
    pending = false;
    stopping = false;
    if (timer) clearInterval(timer);
    timer = null;
    stopRecognition(true);
    const active = recorder;
    recorder = null;
    if (active && active.state !== 'inactive') {
      try { active.stop(); } catch { /* tracks still close below */ }
    }
    stopTracks();
    chunks = [];
    totalBytes = 0;
    clearPreview();
    if (transcript) transcript.value = '';
    if (timerText) timerText.textContent = '0:00';
    owner = null;
    textTouched = false;
    updateControls();
  }

  function closeRecorder() {
    resetSession();
    if (modal?.open) modal.close();
  }

  function permissionMessage(error) {
    if (error?.name === 'NotAllowedError' || error?.name === 'SecurityError') return 'No se concedió acceso al micrófono. Revisa el permiso del navegador o escribe el texto manualmente.';
    if (error?.name === 'NotFoundError') return 'No encontramos un micrófono conectado. Puedes escribir tu mensaje manualmente.';
    if (error?.name === 'NotReadableError') return 'El micrófono está ocupado o no se puede abrir. Cierra otras grabaciones e inténtalo de nuevo.';
    return 'No fue posible iniciar la grabación. Revisa el micrófono y el permiso del navegador, o escribe el texto manualmente.';
  }

  function startRecognition(activeSession) {
    if (!transcribeChoice.checked || !SpeechRecognition) return;
    try {
      const active = new SpeechRecognition();
      recognition = active;
      active.lang = languageChoice.value;
      active.continuous = true;
      active.interimResults = true;
      active.maxAlternatives = 1;
      active.onresult = event => {
        if (activeSession !== session || !modal.open || (!recording && textTouched)) return;
        const parts = [];
        for (let i = 0; i < event.results.length; i++) {
          if (event.results[i]?.[0]?.transcript) parts.push(event.results[i][0].transcript);
        }
        transcript.value = parts.join(' ').trim().slice(0, 3000);
        updateControls();
      };
      active.onerror = event => {
        if (activeSession !== session || !modal.open) return;
        const denied = ['not-allowed', 'service-not-allowed'].includes(event.error);
        transcriptionNote.textContent = denied
          ? 'El navegador no permitió la transcripción. La grabación local puede continuar; podrás escribir o corregir el texto al detenerla.'
          : 'La transcripción del navegador se interrumpió. Puedes seguir grabando y completar el texto manualmente.';
      };
      active.onend = () => {
        if (recognition === active) recognition = null;
        if (activeSession === session && recording && modal.open) transcriptionNote.textContent = 'El reconocimiento de voz terminó. La grabación sigue activa; revisa o completa el texto al detenerla.';
      };
      active.start();
      transcriptionNote.textContent = 'Transcripción del navegador activada. Revisa el resultado: puede contener errores.';
    } catch {
      recognition = null;
      transcriptionNote.textContent = 'No fue posible activar la transcripción. La grabación se conserva localmente y puedes escribir el texto.';
    }
  }

  function stopRecording(message = 'Grabación detenida. Reproduce el audio y revisa el texto antes de usarlo.') {
    if (!recording || stopping) return;
    recording = false;
    stopping = true;
    if (timer) clearInterval(timer);
    timer = null;
    stopRecognition(false);
    setStatus(message);
    updateControls();
    if (recorder && recorder.state !== 'inactive') {
      try { recorder.stop(); }
      catch { stopping = false; setStatus('La grabación no pudo finalizar. Puedes escribir el texto manualmente.'); updateControls(); }
    } else {
      stopping = false;
      updateControls();
    }
    stopTracks();
  }

  async function startRecording() {
    if (pending || recording || stopping) return;
    if (!window.TurismoAccount?.requirePremium?.('La grabación con transcripción')) return;
    if (!microphoneAvailable()) { setStatus('Este navegador no permite grabar audio. Puedes escribir tu mensaje en el campo de texto.'); return; }
    const activeSession = ++session;
    pending = true;
    clearPreview();
    transcript.value = '';
    textTouched = false;
    chunks = [];
    totalBytes = 0;
    timerText.textContent = '0:00';
    setStatus('Esperando permiso para usar tu micrófono…');
    updateControls();
    try {
      const acquired = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
      // A permission prompt may resolve after closing or signing out.
      if (activeSession !== session || !modal.open || !premium() || currentUser() !== owner) {
        for (const track of acquired.getTracks()) track.stop();
        return;
      }
      stream = acquired;
      const mimeType = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg;codecs=opus'].find(type => window.MediaRecorder.isTypeSupported?.(type));
      const options = mimeType ? { mimeType, audioBitsPerSecond: 128000 } : {};
      const active = new MediaRecorder(stream, options);
      recorder = active;
      active.ondataavailable = event => {
        if (activeSession !== session || !event.data?.size) return;
        totalBytes += event.data.size;
        if (totalBytes <= MAX_BYTES) chunks.push(event.data);
        else stopRecording('Se alcanzó el límite de la grabación. Revisa el audio y el texto antes de continuar.');
      };
      active.onstop = () => {
        if (activeSession !== session) return;
        recorder = null;
        recording = false;
        pending = false;
        stopping = false;
        if (timer) clearInterval(timer);
        timer = null;
        stopRecognition(false);
        stopTracks();
        if (modal.open && premium() && chunks.length) {
          const blob = new Blob(chunks, { type: active.mimeType || mimeType || 'audio/webm' });
          audioURL = URL.createObjectURL(blob);
          audio.src = audioURL;
          audio.hidden = false;
        }
        chunks = [];
        updateControls();
      };
      active.onerror = () => {
        if (activeSession !== session) return;
        stopRecording('La grabación tuvo un problema. Revisa si el audio puede reproducirse o escribe el texto manualmente.');
      };
      active.start(250);
      pending = false;
      recording = true;
      startedAt = Date.now();
      setStatus('Grabando. Pulsa Detener cuando termines.');
      updateControls();
      startRecognition(activeSession);
      timer = setInterval(() => {
        if (activeSession !== session || !recording) return;
        const seconds = Math.floor((Date.now() - startedAt) / 1000);
        timerText.textContent = formatTime(seconds);
        if (seconds >= MAX_SECONDS) stopRecording('Se alcanzaron los 2 minutos. Reproduce el audio y revisa el texto antes de usarlo.');
      }, 250);
    } catch (error) {
      if (activeSession !== session) return;
      pending = false;
      recording = false;
      stopping = false;
      recorder = null;
      stopTracks();
      stopRecognition(true);
      setStatus(permissionMessage(error));
      updateControls();
    }
  }

  function createModal() {
    modal = document.createElement('dialog');
    modal.id = 'voiceRecorderModal';
    modal.className = 'voice-recorder-dialog';
    modal.setAttribute('aria-labelledby', 'voiceRecorderHeading');
    modal.setAttribute('aria-describedby', 'voiceRecorderPrivacy');
    modal.innerHTML = `
      <div class="voice-recorder-head"><div><span class="voice-recorder-tier">PREMIUM</span><h2 id="voiceRecorderHeading">Habla, revisa y pregunta</h2></div><button type="button" id="voiceRecorderClose" class="voice-recorder-close" aria-label="Cerrar grabadora">×</button></div>
      <p id="voiceRecorderPrivacy" class="voice-recorder-privacy">La grabación se conserva localmente. Para transcribir, el reconocimiento de voz del navegador puede procesar el audio con su proveedor y requerir Internet. Turismo Satipo no sube ni guarda el audio en sus servidores.</p>
      <div class="voice-recorder-options"><label class="voice-recorder-consent"><input id="voiceRecorderTranscribe" type="checkbox"><span>Activar transcripción con el reconocimiento del navegador</span></label><label for="voiceRecorderLanguage" class="voice-recorder-language-label">Idioma de transcripción<select id="voiceRecorderLanguage"><option value="es-PE">Español</option><option value="en-US">English</option></select></label></div>
      <p id="voiceRecorderTranscriptionNote" class="voice-recorder-help"></p>
      <div class="voice-recorder-console"><span class="voice-recorder-indicator" aria-hidden="true"></span><span id="voiceRecorderTimer" class="voice-recorder-timer" aria-live="off">0:00</span><span class="voice-recorder-limit">Máximo 2 minutos</span></div>
      <div class="voice-recorder-actions"><button type="button" id="voiceRecorderStart" class="voice-recorder-primary">Comenzar grabación</button><button type="button" id="voiceRecorderStop" class="voice-recorder-secondary" disabled>Detener</button></div>
      <p id="voiceRecorderStatus" class="voice-recorder-status" role="status" aria-live="polite"></p>
      <audio id="voiceRecorderAudio" controls preload="metadata" hidden aria-label="Escuchar mi grabación local"></audio>
      <label class="voice-recorder-text-label" for="voiceRecorderText">Texto para tu pregunta</label><textarea id="voiceRecorderText" rows="4" maxlength="3000" placeholder="Aquí aparecerá la transcripción, o puedes escribir y corregir tu pregunta manualmente."></textarea>
      <p class="voice-recorder-help">Revisa nombres y lugares antes de continuar. Este texto se copia al chat y solo se enviará cuando pulses Enviar. Al grabar de nuevo se reemplazan el audio y el texto de esta ventana.</p>
      <button type="button" id="voiceRecorderUse" class="voice-recorder-primary voice-recorder-use" disabled>Usar texto en el chat</button>`;
    document.body.append(modal);
    startButton = modal.querySelector('#voiceRecorderStart');
    stopButton = modal.querySelector('#voiceRecorderStop');
    useButton = modal.querySelector('#voiceRecorderUse');
    transcript = modal.querySelector('#voiceRecorderText');
    audio = modal.querySelector('#voiceRecorderAudio');
    status = modal.querySelector('#voiceRecorderStatus');
    timerText = modal.querySelector('#voiceRecorderTimer');
    transcribeChoice = modal.querySelector('#voiceRecorderTranscribe');
    languageChoice = modal.querySelector('#voiceRecorderLanguage');
    transcriptionNote = modal.querySelector('#voiceRecorderTranscriptionNote');
    modal.querySelector('#voiceRecorderClose').onclick = closeRecorder;
    modal.addEventListener('cancel', event => { event.preventDefault(); closeRecorder(); });
    modal.addEventListener('close', resetSession);
    modal.addEventListener('click', event => {
      if (event.target !== modal) return;
      const rect = modal.getBoundingClientRect();
      if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) closeRecorder();
    });
    startButton.onclick = startRecording;
    stopButton.onclick = () => stopRecording();
    transcript.addEventListener('input', () => { textTouched = true; updateControls(); });
    transcribeChoice.onchange = () => {
      transcriptionNote.textContent = transcribeChoice.checked
        ? 'Has activado el reconocimiento del navegador. Puede enviar audio a su proveedor. Revisa la transcripción antes de usarla.'
        : 'Transcripción desactivada: el audio se queda en esta pestaña. Puedes escucharlo y escribir tu pregunta.';
    };
    useButton.onclick = () => {
      if (pending || recording || stopping || !premium()) return;
      const text = transcript.value.trim();
      const question = document.querySelector('#question');
      if (!text || !question) return;
      question.value = text.slice(0, 3000);
      question.dispatchEvent(new Event('input', { bubbles: true }));
      closeRecorder();
      question.focus();
    };
  }

  function openRecorder() {
    if (!window.TurismoAccount?.requirePremium?.('La grabación con transcripción')) return;
    if (!modal) createModal();
    if (modal.open) return;
    resetSession();
    owner = currentUser();
    transcribeChoice.checked = false;
    const selected = document.querySelector('#language')?.value;
    languageChoice.value = selected === 'en' ? 'en-US' : 'es-PE';
    transcriptionNote.textContent = SpeechRecognition
      ? 'La transcripción es opcional y depende del navegador. Para lenguas originarias, revisa o escribe el texto manualmente; no se garantiza reconocimiento validado.'
      : 'Este navegador no ofrece reconocimiento de voz. Puedes grabar, escuchar el audio y escribir el texto manualmente.';
    setStatus(microphoneAvailable() ? 'Tu micrófono solo se activa al pulsar Comenzar grabación.' : 'Este navegador no permite grabar audio. Puedes preparar tu pregunta por escrito.');
    updateControls();
    modal.showModal();
  }

  function init() {
    const dictate = document.querySelector('#dictate');
    if (!dictate || document.querySelector('#recordVoice')) return;
    const button = document.createElement('button');
    button.id = 'recordVoice';
    button.type = 'button';
    button.className = 'secondary voice-recorder-open';
    button.setAttribute('aria-haspopup', 'dialog');
    button.textContent = 'Grabar y revisar · Premium';
    button.onclick = openRecorder;
    dictate.after(button);
    document.addEventListener('visibilitychange', () => { if (document.hidden) closeRecorder(); });
    document.addEventListener('turismo:account', event => {
      if (modal?.open && (!event.detail?.user || event.detail.profile?.is_premium !== true || event.detail.user.id !== owner)) closeRecorder();
    });
    window.addEventListener('pagehide', closeRecorder);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
  else init();
})();
