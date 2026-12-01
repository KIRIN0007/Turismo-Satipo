/* Turismo Satipo · illustrated companion animals.
 * Original squirrel SVG and generated portraits with supplied animation clips.
 * The catalog is a character collection, not a wildlife
 * identification guide or a promise that an animal will be seen on a route.
 */
(() => {
  'use strict';

  const iiap = 'https://terra.iiap.gob.pe/assets/files/meso/08_zee_satipo/10_Fauna.pdf';
  const mincetur = 'https://consultasenlinea.mincetur.gob.pe/fichaInventario/index.aspx?cod_Ficha=13008';
  const catalog = [
    { id: 'squirrel', name: 'Ardilla colorada', label: 'Ardilla', defaultName: 'Canela', species: 'Ardilla', color: '#d97929', background: '#fff0cf', description: 'Curiosa, alegre y siempre lista para descubrir un nuevo camino.', sourceUrl: mincetur, sourceTitle: 'MINCETUR · Inventario de recursos turísticos de Satipo', note: 'Personaje inspirado en la fauna local; no representa una identificación taxonómica.' },
    { id: 'gallito', name: 'Gallito de las rocas', label: 'Gallito de las rocas', defaultName: 'Inti', species: 'Rupicola peruvianus', color: '#ef6a32', background: '#fff0e6', description: 'Un compañero de cresta brillante para tus aventuras entre montañas.', sourceUrl: iiap, sourceTitle: 'IIAP · Fauna de la provincia de Satipo, página impresa 12', note: 'Ilustración de personaje inspirada en una especie documentada; sin avistamientos garantizados.' },
    { id: 'toucan', name: 'Tucán', label: 'Tucán', defaultName: 'Pico', species: 'Tucanes del género Ramphastos', color: '#edb83b', background: '#e9f1db', description: 'Observador y amistoso, con un pico que ilumina el viaje.', sourceUrl: iiap, sourceTitle: 'IIAP · Fauna de la provincia de Satipo, página impresa 12', note: 'Diseño inspirado en los tucanes documentados, no en una especie única.' },
    { id: 'coati', name: 'Coatí', label: 'Coatí', defaultName: 'Coco', species: 'Coatí', color: '#ab754c', background: '#f5e9db', description: 'Explorador de nariz inquieta y una gran cola para acompañarte.', sourceUrl: mincetur, sourceTitle: 'MINCETUR · Inventario de recursos turísticos de Satipo', note: 'Personaje inspirado en fauna mencionada en el inventario; no garantiza su presencia en cada lugar.' },
    { id: 'capybara', name: 'Capibara', label: 'Capibara', defaultName: 'Rumi', species: 'Hydrochoerus hydrochaeris', color: '#b6834d', background: '#f7ead5', description: 'Un compañero tranquilo para disfrutar de cada recuerdo del viaje.', sourceUrl: iiap, sourceTitle: 'IIAP · Fauna de la provincia de Satipo, página PDF 48', note: 'Personaje inspirado en el ronsoco documentado en Río Tambo. Diseño artístico, sin avistamientos garantizados.' }
  ].map(item => Object.freeze(item));

  const common = `
    <radialGradient id="~cheek"><stop stop-color="#f28d70" stop-opacity=".75"/><stop offset="1" stop-color="#f28d70" stop-opacity="0"/></radialGradient>
    <linearGradient id="~leaf" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#7eae52"/><stop offset="1" stop-color="#345b32"/></linearGradient>
  `;
  const eyes = (x1, x2, y, size = 8) => `
    <g class="pet-blink">
      <ellipse cx="${x1}" cy="${y}" rx="${size}" ry="${size + 2}" fill="#fff8e5" stroke-width="2"/>
      <ellipse cx="${x2}" cy="${y}" rx="${size}" ry="${size + 2}" fill="#fff8e5" stroke-width="2"/>
      <ellipse cx="${x1 + 1}" cy="${y + 1}" rx="${size - 2}" ry="${size - 1}" fill="#3c241e" stroke="none"/>
      <ellipse cx="${x2 + 1}" cy="${y + 1}" rx="${size - 2}" ry="${size - 1}" fill="#3c241e" stroke="none"/>
      <circle cx="${x1 - 1}" cy="${y - 3}" r="2.4" fill="white" stroke="none"/>
      <circle cx="${x2 - 1}" cy="${y - 3}" r="2.4" fill="white" stroke="none"/>
    </g>`;
  const scarf = `
    <path d="M69 109 Q91 117 114 107 L105 135 L81 139 Z" fill="url(#~leaf)"/>
    <path d="M109 112 Q131 103 135 117 Q125 129 111 119" fill="#6c9649"/>
    <path d="M107 116 Q127 121 125 134 Q111 136 105 123" fill="#527c3d"/>
    <path d="M90 123 Q96 114 102 119 Q106 125 95 131 Q94 126 90 123Z" fill="#edcc67" stroke="none"/>
    <path d="M95 130 L100 119" fill="none" stroke="#6c793c" stroke-width="1.3"/>`;

  const drawings = {
    squirrel: {
      defs: `<linearGradient id="~fur" x1=".1" y1="0" x2=".8" y2="1"><stop stop-color="#ffc55c"/><stop offset=".45" stop-color="#e99431"/><stop offset="1" stop-color="#a34720"/></linearGradient><linearGradient id="~cream" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#fff8d8"/><stop offset="1" stop-color="#e9bf86"/></linearGradient><linearGradient id="~tail" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#f7ad43"/><stop offset="1" stop-color="#b94f22"/></linearGradient>`,
      body: `
        <ellipse cx="101" cy="181" rx="61" ry="8" fill="#593d25" opacity=".12" stroke="none"/>
        <g class="pet-tail" style="transform-origin:126px 152px">
          <path d="M117 164 C161 180 176 134 169 108 C194 76 183 37 150 27 C127 19 104 30 101 48 C109 42 120 42 125 46 C105 53 99 74 111 91 C120 101 136 98 142 86 C149 72 139 60 129 66 C120 71 127 81 132 76 C123 95 155 101 159 80 C174 113 149 132 117 126 Z" fill="url(#~tail)"/>
          <path d="M154 39 C170 46 179 61 175 78 M161 105 Q171 127 155 147" stroke="#ffce72" stroke-width="5" fill="none" opacity=".8"/>
          <path d="M136 143 Q155 135 162 119 Q164 148 142 160" fill="#ffdda0" stroke="none"/>
        </g>
        <g class="pet-body">
          <path d="M58 147 Q47 159 54 174 L43 177 Q30 184 46 186 L70 183 L81 169" fill="url(#~fur)"/>
          <path d="M113 151 Q132 159 126 175 Q143 180 133 188 Q119 190 106 180 L98 164" fill="url(#~fur)"/>
          <path d="M63 113 Q41 130 52 159 Q63 179 91 178 Q122 178 127 151 Q129 128 108 111" fill="url(#~fur)"/>
          <ellipse cx="88" cy="146" rx="22" ry="28" fill="url(#~cream)" stroke="none"/>
          <path d="M65 122 Q51 127 43 115 L31 101 Q23 96 20 102 Q17 110 30 127 Q43 143 61 138" fill="url(#~fur)"/>
          <g class="pet-wing" style="transform-origin:36px 115px">
            <path d="M31 112 Q18 112 17 103 L12 95 Q11 88 17 89 L22 96 L20 85 Q22 79 27 84 L31 96 L35 87 Q40 84 42 90 L39 108 Q36 113 31 112Z" fill="#efaf7a" stroke-width="2.6"/>
            <path d="M24 101 Q34 97 37 105" fill="none" stroke-width="1.5"/>
          </g>
          <path d="M54 64 Q41 40 53 34 Q66 35 70 53 M107 54 Q113 30 123 38 Q133 52 121 71" fill="url(#~fur)"/>
          <path d="M53 52 Q49 41 55 42 L62 56 M116 56 Q118 42 123 46 L122 60" fill="#efa086" stroke="none"/>
          <path d="M48 75 Q44 61 57 53 L66 53 Q62 46 74 49 L80 43 L84 50 Q105 42 121 65 Q129 75 126 90 L131 98 L124 99 Q130 113 115 119 Q91 131 64 118 Q46 112 42 99 L49 96 Q40 86 48 75Z" fill="url(#~fur)"/>
          <path d="M53 84 Q57 71 69 73 Q83 75 82 92 Q92 74 104 75 Q121 76 122 94 Q128 108 111 116 Q90 127 65 115 Q48 107 53 94" fill="url(#~cream)" stroke="none"/>
          <path d="M58 68 Q66 64 71 68 M102 67 Q109 63 115 68" fill="none" stroke-width="3.5"/>
          ${eyes(67, 107, 84, 8)}
          <ellipse cx="60" cy="101" rx="13" ry="9" fill="url(#~cheek)" stroke="none"/><ellipse cx="115" cy="102" rx="13" ry="9" fill="url(#~cheek)" stroke="none"/>
          <path d="M79 98 Q88 93 96 99 Q93 107 88 107 Q83 105 79 98Z" fill="#88432d"/>
          <path d="M88 106 L88 111 M73 109 Q87 126 102 109" fill="none" stroke-width="2.5"/>
          <path d="M83 116 L84 121 Q89 125 94 119 L95 115" fill="#fff9ec" stroke-width="1.5"/>
          <g transform="translate(0 9)">${scarf}</g>
          <path d="M115 129 Q124 137 113 144 L97 148 Q87 151 85 144 Q84 139 97 136 L109 130" fill="url(#~fur)"/>
          <path d="M51 180 L56 184 M62 177 L66 181 M116 181 L120 186 M126 180 L129 185" fill="none" stroke-width="1.6"/>
        </g>`
    },
    gallito: {
      defs: `<linearGradient id="~orange" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#ffb34c"/><stop offset=".5" stop-color="#f57531"/><stop offset="1" stop-color="#db4328"/></linearGradient><linearGradient id="~dark" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#495467"/><stop offset="1" stop-color="#252837"/></linearGradient><linearGradient id="~crest" x1="0" y1="0" x2="1" y2=".8"><stop stop-color="#ffd06c"/><stop offset=".45" stop-color="#ff8b38"/><stop offset="1" stop-color="#e8542d"/></linearGradient>`,
      body: `
        <ellipse cx="102" cy="181" rx="57" ry="8" fill="#593d25" opacity=".12" stroke="none"/>
        <g class="pet-tail" style="transform-origin:115px 145px"><path d="M112 126 Q143 134 155 162 L132 160 L143 174 Q118 171 106 151" fill="url(#~dark)"/><path d="M129 143 L145 160" fill="none" stroke="#7c8491" stroke-width="2.2"/></g>
        <g class="pet-body">
          <path d="M83 157 L79 175 L65 179 M79 174 L88 179 M111 157 L115 175 L130 180 M115 175 L107 181" fill="none" stroke="#ae6c37" stroke-width="5"/>
          <path d="M73 90 Q43 115 58 145 Q68 168 98 168 Q126 168 137 143 Q148 116 118 90Z" fill="url(#~orange)"/>
          <path d="M62 117 Q57 139 73 153 Q81 159 92 156 Q96 142 87 128" fill="url(#~dark)"/>
          <g class="pet-wing" style="transform-origin:124px 113px"><path d="M126 109 Q148 115 153 142 Q141 155 129 149 Q119 134 126 109Z" fill="url(#~dark)"/><path d="M131 122 Q139 124 143 135 M128 131 Q136 135 138 143" stroke="#a1a7ab" fill="none" stroke-width="3"/></g>
          <path d="M74 87 Q47 86 45 62 Q41 35 64 22 Q91 5 119 26 Q137 41 126 66 L120 88" fill="url(#~crest)"/>
          <path d="M55 56 Q53 37 71 29 Q92 20 109 33" fill="none" stroke="#ffd880" stroke-width="6"/>
          <path d="M64 65 Q64 49 79 44 Q102 36 119 53 Q134 68 126 88 Q122 108 99 114 Q72 114 60 97 Q55 84 64 65Z" fill="url(#~orange)"/>
          <path d="M120 76 L137 83 L121 90Z" fill="#f2b849" stroke-width="2.8"/>
          <path d="M67 71 Q76 64 82 69 M101 66 Q109 63 115 68" fill="none" stroke-width="3"/>
          ${eyes(78, 108, 79, 7.5)}
          <ellipse cx="74" cy="96" rx="11" ry="7" fill="url(#~cheek)" stroke="none"/>
          <path d="M88 96 Q98 104 107 94" fill="none" stroke-width="2.5"/>
          <path d="M70 110 Q90 122 117 108 L109 128 L86 133 Z" fill="url(#~leaf)"/>
          <path d="M114 113 Q131 107 137 116 Q126 127 113 120" fill="#6d954b"/>
          <path d="M91 121 Q98 113 103 118 Q106 123 98 128Z" fill="#f5d671" stroke="none"/>
          <path d="M73 141 Q81 151 93 153" fill="none" stroke="#ffb25a" stroke-width="4"/>
        </g>`
    },
    toucan: {
      defs: `<linearGradient id="~dark" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#40566b"/><stop offset=".55" stop-color="#273849"/><stop offset="1" stop-color="#172733"/></linearGradient><linearGradient id="~bill" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#ffe17e"/><stop offset=".55" stop-color="#f6bd3b"/><stop offset="1" stop-color="#e78f2f"/></linearGradient><linearGradient id="~cream" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#fffbe6"/><stop offset="1" stop-color="#f3d6a0"/></linearGradient>`,
      body: `
        <ellipse cx="104" cy="181" rx="61" ry="8" fill="#593d25" opacity=".12" stroke="none"/>
        <g class="pet-tail" style="transform-origin:121px 146px"><path d="M113 133 Q136 139 157 169 L142 167 L148 179 Q126 175 109 154" fill="url(#~dark)"/><path d="M138 164 L144 172" stroke="#d65c3c" stroke-width="5"/></g>
        <g class="pet-body">
          <path d="M78 158 L76 175 L63 180 M76 176 L87 181 M108 158 L113 176 L126 179 M113 176 L104 182" fill="none" stroke="#c87539" stroke-width="5"/>
          <path d="M63 87 Q46 108 53 139 Q59 163 85 168 Q115 174 129 150 Q145 126 129 94" fill="url(#~dark)"/>
          <path d="M66 76 Q59 57 72 43 Q91 25 115 40 Q132 51 130 77 Q132 100 114 113 Q93 126 72 106 Q58 94 66 76Z" fill="url(#~dark)"/>
          <path d="M68 75 Q77 65 86 74 Q95 86 109 77 Q129 82 117 105 Q103 121 86 116 Q66 109 65 92Z" fill="url(#~cream)" stroke="none"/>
          <path d="M81 112 Q68 126 73 143 Q82 161 100 156 Q114 149 113 126" fill="url(#~cream)" stroke="none"/>
          <g class="pet-wing" style="transform-origin:120px 117px"><path d="M123 110 Q147 116 152 144 Q139 154 127 144 Q119 132 123 110Z" fill="url(#~dark)"/><path d="M129 121 Q140 127 142 137" fill="none" stroke="#637a8a" stroke-width="3"/></g>
          <path d="M82 64 Q101 37 151 39 Q177 41 182 58 Q185 72 174 84 Q138 101 94 85Z" fill="url(#~bill)"/>
          <path d="M156 39 Q176 40 182 57 Q185 73 174 84 L160 88 Q168 65 156 39Z" fill="#41404a" stroke="none"/>
          <path d="M92 76 Q131 80 171 68" fill="none" stroke="#9f6b30" stroke-width="2"/>
          <path d="M107 50 Q128 43 146 46" fill="none" stroke="#fff1aa" stroke-width="5"/>
          <path d="M59 66 Q68 63 74 67" fill="none" stroke-width="3"/>
          <g class="pet-blink"><ellipse cx="74" cy="77" rx="9" ry="11" fill="#76b3ba" stroke-width="2"/><ellipse cx="76" cy="78" rx="5.8" ry="8.3" fill="#231f23" stroke="none"/><circle cx="74" cy="74" r="2.7" fill="white" stroke="none"/></g>
          <ellipse cx="71" cy="96" rx="11" ry="7" fill="url(#~cheek)" stroke="none"/>
          <path d="M80 101 Q88 108 95 101" fill="none" stroke-width="2.2"/>
          <path d="M68 113 Q87 124 114 111 L103 133 L82 137Z" fill="url(#~leaf)"/>
          <path d="M111 115 Q126 110 132 119 Q121 129 111 121" fill="#729c50"/>
          <path d="M86 125 Q94 118 98 123 Q101 128 92 131Z" fill="#eec967" stroke="none"/>
        </g>`
    },
    coati: {
      defs: `<linearGradient id="~fur" x1=".1" y1="0" x2=".9" y2="1"><stop stop-color="#d7ae78"/><stop offset=".6" stop-color="#af7c50"/><stop offset="1" stop-color="#82523a"/></linearGradient><linearGradient id="~cream" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#fff1d5"/><stop offset="1" stop-color="#e4c295"/></linearGradient>`,
      body: `
        <ellipse cx="101" cy="181" rx="61" ry="8" fill="#593d25" opacity=".12" stroke="none"/>
        <g class="pet-tail" style="transform-origin:125px 155px">
          <path d="M119 158 Q155 150 154 119 Q154 94 147 65 Q142 39 156 28 Q169 21 175 34 Q179 47 171 63 Q166 79 176 105 Q191 152 158 172 Q138 184 119 174Z" fill="url(#~fur)"/>
          <path d="M151 44 Q163 50 174 46 M149 65 Q160 70 170 66 M155 88 Q166 90 172 85 M159 111 Q171 116 179 108 M155 136 Q170 141 181 133 M143 158 Q152 168 165 165" fill="none" stroke="#76513a" stroke-width="9"/>
          <path d="M159 31 Q151 42 155 56" fill="none" stroke="#e6c291" stroke-width="3.4"/>
        </g>
        <g class="pet-body">
          <path d="M63 150 Q49 163 55 176 L42 180 Q34 186 48 188 L73 184 L82 168" fill="url(#~fur)"/>
          <path d="M111 154 Q128 163 122 178 Q139 183 130 188 Q117 192 103 180 L96 163" fill="url(#~fur)"/>
          <path d="M64 113 Q45 132 52 156 Q57 176 88 178 Q117 177 126 152 Q131 130 111 113" fill="url(#~fur)"/>
          <ellipse cx="89" cy="146" rx="22" ry="27" fill="url(#~cream)" stroke="none"/>
          <path d="M58 122 Q46 124 39 114 L31 102 Q24 99 23 106 Q21 118 34 131 Q44 141 59 136" fill="url(#~fur)"/>
          <g class="pet-wing" style="transform-origin:33px 111px"><path d="M31 109 Q21 112 18 103 L14 95 Q15 88 20 91 L24 97 L24 86 Q28 82 31 88 L34 99 L39 93 Q44 92 43 98 L38 110Z" fill="#c39570" stroke-width="2.5"/></g>
          <path d="M53 65 Q43 45 55 40 Q68 41 74 58 M109 55 Q117 36 129 44 Q137 56 122 71" fill="url(#~fur)"/>
          <path d="M55 57 Q51 47 57 48 L64 60 M118 57 Q123 45 127 51 L124 63" fill="#e2b5a1" stroke="none"/>
          <path d="M56 67 Q65 53 81 54 L85 49 L90 54 Q112 49 124 69 Q133 86 126 100 Q118 119 96 123 Q75 125 57 112 Q42 103 45 88 Q45 76 56 67Z" fill="url(#~fur)"/>
          <path d="M55 76 Q63 66 73 75 L83 91 Q87 97 94 88 Q102 68 115 75 Q128 84 121 99 L108 113 Q85 125 65 112 Q47 105 51 91Z" fill="url(#~cream)" stroke="none"/>
          <path d="M56 71 Q63 68 70 72 M102 70 Q110 67 116 73" fill="none" stroke-width="3"/>
          ${eyes(68, 109, 83, 7.4)}
          <ellipse cx="59" cy="99" rx="11" ry="8" fill="url(#~cheek)" stroke="none"/>
          <path d="M82 91 Q94 87 101 94 Q105 105 119 108 Q121 116 110 120 Q95 123 85 113 Q79 106 82 91Z" fill="url(#~cream)" stroke-width="2"/>
          <path d="M111 106 Q119 101 124 107 Q125 114 118 117 Q110 116 111 106Z" fill="#4b3530"/>
          <path d="M102 117 Q108 122 115 117" fill="none" stroke-width="2"/>
          <g transform="translate(0 9)">${scarf}</g>
          <path d="M115 130 Q125 138 112 146 L98 149 Q87 150 88 143 Q90 138 101 136" fill="url(#~fur)"/>
          <path d="M50 182 L54 186 M61 179 L65 183 M113 182 L118 187 M124 181 L128 186" fill="none" stroke-width="1.6"/>
        </g>`
    }
  };

  const css = `
    .turismo-pet {display:block;width:100%;height:auto;overflow:visible;isolation:isolate;filter:drop-shadow(0 4px 3px #3c321416)}
    .turismo-pet .pet-body {animation:turismo-pet-breathe 3.8s ease-in-out infinite;transform-origin:100px 174px}
    .turismo-pet .pet-tail {animation:turismo-pet-tail 4.5s ease-in-out infinite}
    .turismo-pet .pet-wing {animation:turismo-pet-wave 6s ease-in-out infinite}
    .turismo-pet .pet-blink {animation:turismo-pet-blink 5.2s linear infinite;transform-box:fill-box;transform-origin:center}
    .pet-portrait{position:relative;display:block;aspect-ratio:1;width:100%;overflow:hidden;filter:drop-shadow(0 7px 7px #3c32141a)}
    .pet-portrait img{display:block;width:100%;height:100%;object-fit:contain;position:absolute;inset:0}
    .pet-portrait .pet-still{animation:turismo-portrait-breathe 4s ease-in-out infinite;transform-origin:50% 90%}
    .pet-portrait .pet-motion{display:none}
    .pet-portrait.is-playing.is-ready .pet-still{visibility:hidden}
    .pet-portrait.is-playing .pet-motion{display:block;opacity:0}
    .pet-portrait.is-playing.is-ready .pet-motion{opacity:1}
    @keyframes turismo-portrait-breathe{0%,100%{transform:translateY(0) rotate(-1deg)}50%{transform:translateY(-3px) rotate(1deg)}}
    .turismo-pet.pet--still * {animation:none!important}
    @keyframes turismo-pet-breathe {0%,100%{transform:translateY(0) scaleY(1)}50%{transform:translateY(-2px) scaleY(1.015)}}
    @keyframes turismo-pet-tail {0%,100%{transform:rotate(0deg)}45%{transform:rotate(4deg)}70%{transform:rotate(-2deg)}}
    @keyframes turismo-pet-wave {0%,65%,100%{transform:rotate(0deg)}72%,85%{transform:rotate(-9deg)}78%,91%{transform:rotate(6deg)}}
    @keyframes turismo-pet-blink {0%,44%,48%,100%{transform:scaleY(1)}45.7%,46.5%{transform:scaleY(.08)}}
    @media(prefers-reduced-motion:reduce){.turismo-pet *{animation:none!important}.pet-portrait.is-playing.is-ready .pet-still{visibility:visible}.pet-portrait.is-playing .pet-motion{display:none}}
  `;
  let serial = 0;
  const escape = text => String(text).replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  function render(id, { className = '', animated = true, label } = {}) {
    const item = catalog.find(pet => pet.id === id) || catalog[0];
    const uid = 'ts-pet-' + item.id + '-' + (++serial);
    const classes = String(className).replace(/[^a-zA-Z0-9_ -]/g, '').slice(0, 120);
    if (item.id !== 'squirrel') return `<span class="turismo-pet pet-portrait ${animated ? '' : 'pet--still'} ${classes}" role="img" aria-label="${escape(label || item.name + ', mascota de Turismo Satipo')}" data-pet-art="${item.id}"><img class="pet-still" src="assets/pets/${item.id}-hd.webp" width="640" height="640" alt="" decoding="async"><img class="pet-motion" src="assets/pets/${item.id}-motion.webp" width="640" height="640" alt="" loading="lazy" decoding="async" aria-hidden="true"></span>`;
    const art = drawings[item.id];
    const markup = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" role="img" aria-labelledby="${uid}-title ${uid}-desc" class="turismo-pet ${animated ? '' : 'pet--still'} ${classes}" data-pet="${item.id}"><title id="${uid}-title">${escape(label || item.name + ', mascota de Turismo Satipo')}</title><desc id="${uid}-desc">Personaje ilustrado inspirado en la fauna de Satipo. Diseño artístico, sin avistamientos garantizados.</desc><defs>${common}${art.defs}</defs><g stroke="#603423" stroke-width="3.1" stroke-linecap="round" stroke-linejoin="round">${art.body}</g></svg>`;
    return markup.replaceAll('~', uid + '-');
  }

  window.TurismoPets = Object.freeze({ catalog: Object.freeze(catalog), render, css, source: iiap });
})();
