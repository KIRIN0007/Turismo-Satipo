(()=>{
/* ── Satipo Mascot Guide ──
   Animated squirrel mascot that appears during intro tour and stays
   beside the chat dialog as the guide answering visitor questions. */

const MASCOT_IMG = 'assets/mascot-squirrel.png';

// Speech bubble messages shown in intro sequence
const SPEECHES = [
  { text: '¡Hola! Soy tu guía de Satipo.\n¡Vamos a descubrir este\nmaravilloso lugar!', duration: 4000, posX: 'left' },
  { text: '¡Mira qué hermoso!\nAquí encontrarás lugares\nincreíbles para visitar.', duration: 3500, posX: 'center' },
  { text: 'Usa estas secciones para\nexplorar la región.', duration: 3000, posX: 'nav', pointAt: 'nav' },
  { text: '¡Descubre cataratas,\ncultura, café y más!', duration: 3500, posX: 'left' },
  { text: '¡Tu aventura en Satipo\ncomienza aquí! 🌿', duration: 4000, posX: 'right' }
];

let mascotEl, bubbleEl, speechIndex = 0, animTimer, hasStarted = false;
let chatSquirrelEl, chatStateTimer;

function dismissIntroMascot() {
  clearTimeout(animTimer);
  if (!mascotEl) return;
  bubbleEl?.classList.remove('visible');
  mascotEl.classList.add('exiting');
  const el = mascotEl;
  mascotEl = null;
  setTimeout(() => el.remove(), 800);
}

function createMascot() {
  mascotEl = document.createElement('div');
  mascotEl.id = 'mascot';
  mascotEl.setAttribute('aria-hidden', 'true');
  mascotEl.innerHTML = `
    <img src="${MASCOT_IMG}" alt="" class="mascot-img" draggable="false">
    <div class="mascot-bubble" id="mascotBubble"></div>
  `;
  document.body.appendChild(mascotEl);
  bubbleEl = document.getElementById('mascotBubble');

  const style = document.createElement('style');
  style.textContent = `
    #mascot {
      position: fixed;
      bottom: -320px;
      left: 30px;
      z-index: 999;
      transition: bottom 0.8s cubic-bezier(0.34, 1.56, 0.64, 1),
                  left 0.8s ease-out,
                  transform 0.5s ease;
      pointer-events: none;
      display: flex;
      align-items: flex-end;
      gap: 0;
    }
    #mascot.show { bottom: -20px }
    #mascot.center { left: calc(50% - 160px) }
    #mascot.right { left: auto; right: 50px; left: unset }
    #mascot.nav-point { left: 45%; bottom: 40px }
    #mascot.wave .mascot-img { animation: mascotWave 0.6s ease 2 }
    #mascot.bounce .mascot-img { animation: mascotBounce 0.5s ease }
    #mascot.point .mascot-img { transform: scaleX(-1) }
    .mascot-img {
      width: 240px;
      height: auto;
      filter: drop-shadow(4px 8px 16px rgba(20,60,40,0.25));
      transform-origin: bottom center;
    }
    .mascot-bubble {
      position: absolute;
      bottom: 220px;
      left: 180px;
      background: #fffdf5;
      border: 2px solid #c4d2bf;
      border-radius: 22px;
      padding: 18px 22px;
      font: 700 16px/1.5 'Nunito', 'DM Sans', Arial, sans-serif;
      color: #174b38;
      max-width: 280px;
      white-space: pre-line;
      box-shadow: 0 8px 28px rgba(24,75,56,0.15);
      opacity: 0;
      transform: scale(0.8) translateY(10px);
      transition: opacity 0.4s ease, transform 0.4s ease;
      pointer-events: auto;
    }
    .mascot-bubble.visible {
      opacity: 1;
      transform: scale(1) translateY(0);
    }
    .mascot-bubble::after {
      content: '';
      position: absolute;
      bottom: -12px;
      left: 30px;
      width: 0; height: 0;
      border-left: 12px solid transparent;
      border-right: 12px solid transparent;
      border-top: 14px solid #fffdf5;
      filter: drop-shadow(0 2px 1px rgba(24,75,56,0.08));
    }
    @keyframes mascotWave {
      0%, 100% { transform: rotate(0deg) }
      25% { transform: rotate(-8deg) }
      75% { transform: rotate(8deg) }
    }
    @keyframes mascotBounce {
      0%, 100% { transform: translateY(0) }
      50% { transform: translateY(-25px) }
    }
    @keyframes mascotEntrance {
      0% { transform: translateY(100px) scale(0.6); opacity: 0 }
      60% { transform: translateY(-15px) scale(1.05); opacity: 1 }
      100% { transform: translateY(0) scale(1); opacity: 1 }
    }
    #mascot.entering .mascot-img {
      animation: mascotEntrance 0.9s cubic-bezier(0.34, 1.56, 0.64, 1) forwards;
    }
    #mascot.exiting {
      bottom: -400px !important;
      transition: bottom 1s ease-in;
    }
    @media (max-width: 800px) {
      .mascot-img { width: 160px }
      .mascot-bubble {
        bottom: 150px;
        left: 120px;
        font-size: 13px;
        padding: 14px 16px;
        max-width: 200px;
      }
      #mascot { left: 10px }
      #mascot.center { left: calc(50% - 120px) }
      #mascot.nav-point { left: 30%; bottom: 20px }
    }
    @media (prefers-reduced-motion: reduce) {
      #mascot, .mascot-img, .mascot-bubble { animation: none !important; transition: none !important }
    }
  `;
  document.head.appendChild(style);
}

function showSpeech(index) {
  if (!mascotEl) return;
  if (index >= SPEECHES.length) {
    bubbleEl.classList.remove('visible');
    setTimeout(() => {
      if (!mascotEl) return;
      mascotEl.classList.add('exiting');
      setTimeout(() => { mascotEl?.remove(); mascotEl = null; }, 1200);
    }, 500);
    return;
  }

  const speech = SPEECHES[index];
  mascotEl.classList.remove('center', 'right', 'nav-point', 'wave', 'bounce', 'point');

  if (speech.posX === 'center') {
    mascotEl.classList.add('center');
  } else if (speech.posX === 'right') {
    mascotEl.style.left = 'auto';
    mascotEl.style.right = '50px';
  } else if (speech.posX === 'nav') {
    mascotEl.classList.add('nav-point');
    mascotEl.classList.add('point');
  } else {
    mascotEl.style.left = '30px';
    mascotEl.style.right = '';
  }

  if (index === 0) mascotEl.classList.add('wave');
  else if (index === 3) mascotEl.classList.add('bounce');

  bubbleEl.textContent = speech.text;
  bubbleEl.classList.add('visible');

  animTimer = setTimeout(() => {
    bubbleEl?.classList.remove('visible');
    setTimeout(() => {
      speechIndex++;
      showSpeech(speechIndex);
    }, 600);
  }, speech.duration);
}

function startMascot() {
  const chat = document.getElementById('chat');
  if (hasStarted || chat?.open || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  hasStarted = true;

  createMascot();

  const img = new Image();
  img.onload = () => {
    if (!mascotEl) return;
    setTimeout(() => {
      if (!mascotEl) return;
      mascotEl.classList.add('show', 'entering');
      setTimeout(() => {
        if (!mascotEl) return;
        mascotEl.classList.remove('entering');
        showSpeech(0);
      }, 1000);
    }, 800);
  };
  img.onerror = () => {
    mascotEl?.remove();
    mascotEl = null;
  };
  img.src = MASCOT_IMG;
}

/* ── Chat Squirrel Companion (beside #chat dialog) ── */
function initChatSquirrel() {
  const chat = document.getElementById('chat');
  if (!chat) return;

  chatSquirrelEl = document.createElement('div');
  chatSquirrelEl.id = 'chatSquirrel';
  chatSquirrelEl.setAttribute('aria-hidden', 'true');
  chatSquirrelEl.innerHTML = `
    <div class="chat-squirrel-status" id="chatSquirrelStatus"><span></span><span></span><span></span></div>
    <img src="${MASCOT_IMG}" alt="Ardilla guía de Satipo" class="chat-squirrel-img" draggable="false">
    <span class="chat-squirrel-pointer" aria-hidden="true"></span>
  `;
  document.body.appendChild(chatSquirrelEl);

  const toggle = document.getElementById('chatToggle');
  if (toggle && !toggle.querySelector('.chat-toggle-avatar')) {
    const avatar = document.createElement('img');
    avatar.src = MASCOT_IMG;
    avatar.alt = '';
    avatar.className = 'chat-toggle-avatar';
    avatar.draggable = false;
    toggle.prepend(avatar);
  }

  chatSquirrelEl.addEventListener('click', () => {
    setSquirrelState('answering');
    document.getElementById('question')?.focus();
  });

  function syncChatState() {
    const isOpen = chat.open;
    if (isOpen) dismissIntroMascot();
    chatSquirrelEl.classList.toggle('open', isOpen);
    if (isOpen) {
      setSquirrelState('answering', 1200);
    } else {
      setSquirrelState('idle');
    }
  }

  const observer = new MutationObserver(syncChatState);
  observer.observe(chat, { attributes: true, attributeFilter: ['open'] });
  syncChatState();
}

function setSquirrelState(state, durationMs) {
  if (!chatSquirrelEl) return;
  clearTimeout(chatStateTimer);
  chatSquirrelEl.classList.remove('is-thinking', 'is-answering', 'is-speaking');
  if (state === 'thinking') {
    chatSquirrelEl.classList.add('is-thinking');
  } else if (state === 'answering') {
    chatSquirrelEl.classList.add('is-answering');
    chatStateTimer = setTimeout(() => {
      chatSquirrelEl?.classList.remove('is-answering');
    }, durationMs || 1800);
  } else if (state === 'speaking') {
    chatSquirrelEl.classList.add('is-speaking');
  }
}

window.satipoSquirrel = { setState: setSquirrelState };

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initChatSquirrel);
} else {
  initChatSquirrel();
}

if (document.readyState === 'complete') {
  setTimeout(startMascot, 1500);
} else {
  window.addEventListener('load', () => setTimeout(startMascot, 1500));
}

document.addEventListener('click', (e) => {
  if (mascotEl && e.target.closest('#mascot')) {
    dismissIntroMascot();
  }
});

})();
