/* ── Ribbon icons & Section dots ──
   Animated category icons in the ribbon bar and
   section navigation dots, as shown in the video. */
(()=>{

/* ── RIBBON ICONS ── */
const ribbonIcons = {
  'CATARATAS': `<svg viewBox="0 0 48 48" class="ribbon-icon"><path d="M24 6c-2 8-8 14-8 22a8 8 0 0016 0c0-8-6-14-8-22z" fill="#7ec8e3" opacity=".85"/><path d="M20 30a4 4 0 008 0" fill="none" stroke="#fff" stroke-width="2"/><circle cx="18" cy="20" r="2" fill="#b3e0f2" class="drop drop1"/><circle cx="30" cy="16" r="1.5" fill="#b3e0f2" class="drop drop2"/><circle cx="15" cy="28" r="1.8" fill="#b3e0f2" class="drop drop3"/></svg>`,
  'CULTURA VIVA': `<svg viewBox="0 0 48 48" class="ribbon-icon"><path d="M14 32l6-18 4 10 4-6 6 14z" fill="#c68c53"/><path d="M20 14l-3 9 3-2 4 6 2-5 5 10" fill="none" stroke="#8b5e3c" stroke-width="1.5" stroke-linecap="round"/><circle cx="24" cy="12" r="3" fill="#e6a756"/><path d="M18 34h12" stroke="#8b5e3c" stroke-width="2"/></svg>`,
  'CAFÉ DE ORIGEN': `<svg viewBox="0 0 48 48" class="ribbon-icon"><path d="M14 20h16v14c0 4-3 6-8 6s-8-2-8-6z" fill="#6b3a2a" rx="2"/><path d="M30 24c4 0 6 2 6 5s-2 5-6 5" fill="none" stroke="#6b3a2a" stroke-width="2"/><path d="M18 18c1-3 3-5 3-5s2 2 3 5" fill="none" stroke="#bbb" stroke-width="1.5" class="steam steam1"/><path d="M22 16c1-3 3-5 3-5s2 2 3 5" fill="none" stroke="#bbb" stroke-width="1.5" class="steam steam2"/><path d="M26 18c1-3 2-4 2-4s1 1 2 4" fill="none" stroke="#bbb" stroke-width="1.5" class="steam steam3"/></svg>`,
  'AVENTURA': `<svg viewBox="0 0 48 48" class="ribbon-icon"><circle cx="24" cy="24" r="16" fill="none" stroke="#c68c53" stroke-width="2.5"/><circle cx="24" cy="24" r="2" fill="#c68c53"/><path d="M24 10v6M24 32v6M10 24h6M32 24h6" stroke="#c68c53" stroke-width="1.5"/><path d="M24 24l-4-10 8 0z" fill="#bf4a37" class="compass-needle"/><path d="M24 24l4 10-8 0z" fill="#ddd" class="compass-needle-s"/></svg>`,
  'SABORES DE SATIPO': `<svg viewBox="0 0 48 48" class="ribbon-icon"><path d="M16 16l16 0 2 16c0 3-4 6-10 6s-10-3-10-6z" fill="none" stroke="#888" stroke-width="2"/><line x1="24" y1="6" x2="24" y2="16" stroke="#888" stroke-width="1.5"/><line x1="18" y1="6" x2="18" y2="13" stroke="#888" stroke-width="1.5"/><line x1="30" y1="6" x2="30" y2="13" stroke="#888" stroke-width="1.5"/><circle cx="20" cy="26" r="2" fill="#e67e22"/><circle cx="28" cy="24" r="1.5" fill="#27ae60"/><circle cx="24" cy="29" r="1.8" fill="#c0392b"/></svg>`
};

function enhanceRibbon() {
  const ribbon = document.querySelector('.ribbon');
  if (!ribbon) return;

  const bolds = ribbon.querySelectorAll('b');
  bolds.forEach(b => {
    const text = b.textContent.trim();
    const icon = ribbonIcons[text];
    if (icon) {
      b.insertAdjacentHTML('afterbegin', icon);
    }
  });

  // Add ribbon animation styles
  const style = document.createElement('style');
  style.textContent = `
    .ribbon b {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 8px;
      transition: transform 0.3s ease;
    }
    .ribbon b:hover { transform: translateY(-4px) scale(1.08) }
    .ribbon-icon {
      width: 44px;
      height: 44px;
      filter: drop-shadow(0 2px 4px rgba(0,0,0,0.15));
    }
    /* Drop animations */
    .drop {
      animation: dropFall 2.5s ease-in-out infinite;
    }
    .drop1 { animation-delay: 0s }
    .drop2 { animation-delay: 0.8s }
    .drop3 { animation-delay: 1.6s }
    @keyframes dropFall {
      0%, 100% { opacity: 0.3; transform: translateY(0) }
      50% { opacity: 1; transform: translateY(6px) }
    }
    /* Steam animations */
    .steam {
      animation: steamRise 3s ease-in-out infinite;
      opacity: 0.5;
    }
    .steam1 { animation-delay: 0s }
    .steam2 { animation-delay: 1s }
    .steam3 { animation-delay: 2s }
    @keyframes steamRise {
      0% { opacity: 0; transform: translateY(0) }
      50% { opacity: 0.7; transform: translateY(-5px) }
      100% { opacity: 0; transform: translateY(-10px) }
    }
    /* Compass needle */
    .compass-needle {
      animation: compassSpin 6s ease-in-out infinite;
      transform-origin: 24px 24px;
    }
    .compass-needle-s {
      animation: compassSpin 6s ease-in-out infinite;
      transform-origin: 24px 24px;
    }
    @keyframes compassSpin {
      0%, 100% { transform: rotate(0deg) }
      25% { transform: rotate(15deg) }
      75% { transform: rotate(-15deg) }
    }
    @media (max-width: 800px) {
      .ribbon-icon { width: 32px; height: 32px }
      .ribbon b { gap: 5px }
    }
    @media (prefers-reduced-motion: reduce) {
      .drop, .steam, .compass-needle, .compass-needle-s { animation: none !important }
    }
  `;
  document.head.appendChild(style);
}


/* ── SECTION NAVIGATION DOTS ── */
function createSectionDots() {
  const sections = document.querySelectorAll('main > section, main > .ribbon');
  const mainSections = [...document.querySelectorAll('main > section')];
  if (mainSections.length < 2) return;

  const dotsContainer = document.createElement('div');
  dotsContainer.id = 'sectionDots';
  dotsContainer.setAttribute('aria-label', 'Navegación de secciones');

  const sectionLabels = {planes:'Planes y mascotas',explora:'Explorar',mapa:'Fotos de este dispositivo',pasaporte:'Mi pasaporte',boletin:'Boletín',directorio:'Directorio'};
  
  mainSections.forEach((section, i) => {
    const dot = document.createElement('button');
    dot.className = 'section-dot';
    dot.setAttribute('aria-label', sectionLabels[section.id] || (section.classList.contains('hero')?'Inicio':section.classList.contains('offline')?'Sin conexión':section.classList.contains('proposito')?'Propósito':'Sección '+(i+1)));
    dot.dataset.index = i;
    dot.onclick = () => {
      section.scrollIntoView({ behavior: 'smooth' });
    };
    dotsContainer.appendChild(dot);
  });

  document.body.appendChild(dotsContainer);

  // Styles
  const style = document.createElement('style');
  style.textContent = `
    #sectionDots {
      position: fixed;
      left: 50%;
      bottom: 90px;
      transform: translateX(-50%);
      display: flex;
      gap: 12px;
      z-index: 998;
      padding: 10px 18px;
      background: rgba(255,253,245,0.9);
      border-radius: 25px;
      border: 1px solid #d8dfcc;
      box-shadow: 0 4px 16px rgba(24,75,56,0.1);
      backdrop-filter: blur(8px);
      opacity: 0;
      transition: opacity 0.4s ease;
    }
    #sectionDots.visible { opacity: 1 }
    .section-dot {
      width: 10px;
      height: 10px;
      border-radius: 50%;
      border: 0;
      background: #c4d2bf;
      padding: 0;
      cursor: pointer;
      transition: all 0.3s ease;
    }
    .section-dot.active {
      background: #196b59;
      width: 28px;
      border-radius: 10px;
    }
    .section-dot:hover:not(.active) {
      background: #8aab96;
      transform: scale(1.3);
    }
    @media (max-width: 800px) {
      #sectionDots { bottom: 70px; gap: 8px; padding: 8px 14px }
      .section-dot { width: 8px; height: 8px }
      .section-dot.active { width: 22px }
    }
  `;
  document.head.appendChild(style);

  // Intersection observer for active dot
  const observer = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        const idx = mainSections.indexOf(entry.target);
        document.querySelectorAll('.section-dot').forEach((d, i) => {
          d.classList.toggle('active', i === idx);
        });
      }
    });
  }, { threshold: 0.3 });

  mainSections.forEach(s => observer.observe(s));

  // Show dots after scrolling past hero
  const heroSection = document.querySelector('.hero');
  if (heroSection) {
    const heroObserver = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        dotsContainer.classList.toggle('visible', !entry.isIntersecting);
      });
    }, { threshold: 0.5 });
    heroObserver.observe(heroSection);
  }
}


/* ── INIT ── */
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => { enhanceRibbon(); setTimeout(createSectionDots,0) });
} else {
  enhanceRibbon();
  createSectionDots();
}

})();
