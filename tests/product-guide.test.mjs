import test, { afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { assistantAPI } from '../server/assistant.mjs';

const originalFetch = globalThis.fetch;
const bank = JSON.parse(readFileSync(new URL('../data/multilingual-guide.json', import.meta.url), 'utf8'));
const env = { GEMINI_API_KEY: 'local-test-value', GEMINI_MODEL: 'test-model' };
let visitor = 5000;
const normalize = value => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const request = (text, language = 'es') => new Request('https://satipo.test/api/chat', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', Origin: 'https://satipo.test', 'cf-connecting-ip': String(++visitor) },
  body: JSON.stringify({ messages: [{ role: 'user', content: text }], language })
});
afterEach(() => { globalThis.fetch = originalFetch; });

async function localAnswer(question, language = 'es') {
  let calls = 0;
  globalThis.fetch = async () => { calls++; throw new Error('Product references must not need the AI provider'); };
  const response = await assistantAPI(request(question, language), env);
  const data = await response.json();
  assert.equal(calls, 0, question);
  assert.equal(response.status, 200, question);
  assert.equal(data.mode, 'reference', question);
  assert.equal(data.language, language, question);
  assert.ok(data.answer, question);
  return { ...data, normalized: normalize(data.answer) };
}

const questions = {
  es: {
    premium: '¿Qué incluye Premium en la app?',
    account: '¿Cómo me registro y elijo mi primera mascota?',
    pets: '¿Cómo cambio mi mascota y su nombre?',
    themes: '¿Cómo cambio los colores de la app?',
    voice: '¿Cómo elijo la voz del asistente?',
    camera: '¿Cómo uso la cámara para guardar fotos privadas en la app?',
    recorder: '¿Cómo grabo y transcribo una pregunta en el chat?',
    payment: '¿Cuánto cuesta Premium y cómo pago con tarjeta, Yape o Plin?',
    geography: '¿Cuántos distritos tiene la provincia de Satipo?'
  },
  en: {
    premium: 'What does Premium include in this app?',
    account: 'How do I register and choose my first pet?',
    pets: 'How do I change my pet and its name?',
    themes: 'How do I change the colors of this app?',
    voice: 'How do I choose the assistant voice?',
    camera: 'How do I use the camera to save private photos in the app?',
    recorder: 'How do I record and transcribe a question in the chat?',
    payment: 'How much does Premium cost and how can I pay by card, Yape or Plin?',
    geography: 'How many districts does the province of Satipo have?'
  }
};

for (const language of ['es', 'en']) {
  test('product guide: Premium overview / ' + language, async () => {
    const { normalized: answer } = await localAnswer(questions[language].premium, language);
    assert.match(answer, /premium/);
    assert.match(answer, /mascota|pet/);
    assert.match(answer, /color|theme|tema|paleta/);
    assert.match(answer, /camara|camera|foto|photo/);
    assert.match(answer, /voz|voice/);
  });

  test('product guide: registering preserves the first basic pet / ' + language, async () => {
    const { normalized: answer } = await localAnswer(questions[language].account, language);
    assert.match(answer, /correo|email|e-mail/);
    assert.match(answer, /contrasena|password/);
    assert.match(answer, /primera|first/);
    assert.match(answer, /basic|basica|basico/);
    assert.match(answer, /permanent|conserva|fija|no (pued|se camb)/);
  });

  test('product guide: changing or renaming a pet needs Premium / ' + language, async () => {
    const { normalized: answer } = await localAnswer(questions[language].pets, language);
    assert.match(answer, /premium/);
    assert.match(answer, /ardilla|squirrel/);
    assert.match(answer, /gallito|cock.of.the.rock/);
    assert.match(answer, /tucan|toucan/);
    assert.match(answer, /coati/);
    assert.match(answer, /5 mascotas|5 illustrated pets/);
    assert.match(answer, /capibara|capybara/);
    assert.match(answer, /rumi/);
    assert.match(answer, /nombre|name|rename/);
  });

  test('product guide: the five themes are a Premium preference / ' + language, async () => {
    const { normalized: answer } = await localAnswer(questions[language].themes, language);
    assert.match(answer, /premium/);
    for (const palette of [/selva|forest|jungle/, /lavanda|lavender/, /rosa|pink/, /oceano|ocean/, /atardecer|sunset/]) assert.match(answer, palette);
  });

  test('product guide: voice choice depends on the browser / ' + language, async () => {
    const { normalized: answer } = await localAnswer(questions[language].voice, language);
    assert.match(answer, /premium/);
    assert.match(answer, /navegador|browser/);
    assert.match(answer, /disponib|available/);
    assert.match(answer, /voz|voice/);
  });

  test('product guide: private Premium camera memories are separate from local photos / ' + language, async () => {
    const { normalized: answer } = await localAnswer(questions[language].camera, language);
    assert.match(answer, /premium/);
    assert.match(answer, /supabase/);
    assert.match(answer, /privad|private/);
    assert.match(answer, /gps/);
    assert.match(answer, /200/);
    assert.match(answer, /provincia|province/);
    assert.match(answer, /satipo/);
    assert.match(answer, /configur/);
    assert.doesNotMatch(answer, /ya (tienes|esta) (configurada|activa)|your photos? (is|are) (now )?saved/);
  });

  test('product guide: audio is local with optional consented provider transcription / ' + language, async () => {
    const { normalized: answer } = await localAnswer(questions[language].recorder, language);
    assert.match(answer, /premium/);
    assert.match(answer, /local/);
    assert.match(answer, /opcional|optional/);
    assert.match(answer, /navegador|browser/);
    assert.match(answer, /proveedor|provider/);
    assert.match(answer, /consent|activ|opt.?in|elige|choose|check/);
    assert.match(answer, /revis|edit|corrig/);
    assert.match(answer, /enviar|send/);
  });

  test('product guide: payment choices do not charge or activate Premium / ' + language, async () => {
    const { normalized: answer } = await localAnswer(questions[language].payment, language);
    for (const method of [/tarjeta|card/, /yape/, /plin/]) assert.match(answer, method);
    assert.match(answer, /precio|price/);
    assert.match(answer, /verifica|review/);
    assert.match(answer, /no (se (realiza|hace|efectua|cobra)|realiza|cobra|hay cargo)|no charge|not charge|does not (charge|make a (real )?charge)/);
    assert.match(answer, /no activa|no se realiza[^.]*ni activacion|does not activate|doesn't activate|will not activate|does not make[^.]*or activate premium/);
    assert.doesNotMatch(answer, /tu premium (esta|ha sido) activad|your premium (is|has been) active/);
    assert.match(answer, /s\/\s*10/);
    assert.match(answer, /pen/);
    assert.match(answer, /usd 2\.89/);
    assert.match(answer, /referencial|indicative/);
    assert.match(answer, /3\.465/);
    assert.match(answer, /bcrp/);
    assert.match(answer, /27.*2026/);
    assert.match(answer, /sin periodicidad definida|no billing period defined/);
    assert.match(answer, /995451667/);
    assert.match(answer, /ficticios|fictional/);
    assert.match(answer, /simulacion: fondos insuficientes/);
    assert.match(answer, /plin.*(no esta disponible|not available)/);
    assert.match(answer, /no puede verificar|cannot verify/);
  });

  test('product guide: province has nine districts and the manual has eight routes / ' + language, async () => {
    const { normalized: answer } = await localAnswer(questions[language].geography, language);
    assert.match(answer, /9|nueve|nine/);
    for (const district of ['satipo', 'rio negro', 'mazamari', 'llaylla', 'pangoa', 'coviriali', 'pampa hermosa', 'rio tambo', 'vizcatan del ene']) assert.ok(answer.includes(district), district);
    assert.match(answer, /8|ocho|eight/);
    assert.match(answer, /60|sesenta|sixty/);
    assert.match(answer, /vizcatan del ene[\s\S]*(sin recorrido|no.*(ruta|recorrido)|no.*route|without.*route)|no.*route[\s\S]*vizcatan del ene/);
  });

  test('product guide does not replace the eight bulletin districts / ' + language, async () => {
    const faq = bank.faqs.find(item => item.id === 'districts');
    const data = await localAnswer(faq.questions[language][0], language);
    assert.ok(data.answer.includes(faq.answers[language]));
    if (data.normalized.includes('vizcatan')) assert.match(data.normalized, /vizcatan del ene[^.]*((sin|no[^.]*) (recorrido|ruta)|has no route|without a route)/);
  });

  test('product guide leaves tourism photo-consent and waterfall references intact / ' + language, async () => {
    for (const id of ['portrait-permission', 'waterfalls']) {
      const faq = bank.faqs.find(item => item.id === id);
      const data = await localAnswer(faq.questions[language][0], language);
      assert.ok(data.answer.includes(faq.answers[language]), id);
      assert.doesNotMatch(data.normalized, /premium|supabase/);
    }
  });
}

for (const language of ['ashaninka', 'quechua']) test('product guide uses explicit Spanish fallback for unverified ' + language + ' translations', async () => {
  const data = await localAnswer(questions.es.premium, language);
  assert.match(data.normalized, /espanol/);
  assert.match(data.normalized, /traduccion/);
  assert.match(data.normalized, /verificad|validad|revis/);
  assert.match(data.normalized, /premium/);
  assert.match(data.normalized, /mascota/);
  assert.doesNotMatch(data.normalized, /nativeanswer|soy hablante nativ|i am a native speaker/);
});

test('product context sent to the provider distinguishes cloud memories and payment status', async () => {
  let prompt = '';
  globalThis.fetch = async (_url, options) => {
    prompt = JSON.parse(options.body).systemInstruction.parts[0].text;
    return Response.json({ candidates: [{ content: { parts: [{ text: 'Ask a local operator about a quiet route.' }] } }] });
  };
  const response = await assistantAPI(request('Can you suggest a quiet route around Satipo?', 'en'), env);
  const data = await response.json();
  assert.equal(response.status, 200);
  assert.equal(data.mode, 'ai');
  const normalized = normalize(prompt);
  for (const fact of [/vizcatan del ene/, /9|nueve/, /60/, /supabase/, /200/, /yape/, /995451667/, /3\.465/, /2\.89/, /sin periodicidad definida/, /datos ficticios/, /simulacion: fondos insuficientes/, /capibara/, /rumi/, /plin/, /premium/]) assert.match(normalized, fact);
  assert.doesNotMatch(prompt, /Las fotos y ediciones se guardan en el dispositivo\./);
});

test('tourism questions about registration, colors and photos do not become account features', async () => {
  const questions = [
    ['¿Qué operadores están registrados para visitar cataratas?', 'es'],
    ['¿Qué color tiene la catarata Santa Clara?', 'es'],
    ['Where can I take photos of waterfalls?', 'en']
  ];
  globalThis.fetch = async () => Response.json({ candidates: [{ content: { parts: [{ text: 'Tourism provider response.' }] } }] });
  for (const [question, language] of questions) {
    const data = await (await assistantAPI(request(question, language), env)).json();
    assert.equal(data.mode, 'ai', question);
    assert.equal(data.answer, 'Tourism provider response.', question);
  }
});

for (const [question, language] of [
  ['¿Puedo escoger capibara?', 'es'],
  ['¿Quién es Rumi?', 'es'],
  ['Can I choose a capybara?', 'en'],
  ['How do I choose Rumi?', 'en']
]) test('product guide recognizes the fifth pet: ' + question, async () => {
  const { normalized: answer } = await localAnswer(question, language);
  assert.match(answer, /5 mascotas|5 illustrated pets/);
  assert.match(answer, /rumi/);
  assert.match(answer, /capibara|capybara/);
  for (const originalPet of [/ardilla|squirrel/, /gallito|cock.of.the.rock/, /tucan|toucan/, /coati/]) assert.match(answer, originalPet);
});

for (const [question, language] of [
  ['¿A qué número hago Yape?', 'es'],
  ['¿Puedo seguir usando PayPal?', 'es'],
  ['¿Por qué dice fondos insuficientes en la tarjeta demo?', 'es'],
  ['Where do I pay with Yape?', 'en'],
  ['Why does the demo card report insufficient funds?', 'en'],
  ['¿Premium es mensual o un pago único?', 'es']
]) test('product guide preserves payment limits: ' + question, async () => {
  const { normalized: answer } = await localAnswer(question, language);
  assert.match(answer, /s\/\s*10/);
  assert.match(answer, /995451667/);
  assert.match(answer, /sin periodicidad definida|no billing period defined/);
  assert.match(answer, /ficticios|fictional/);
  assert.match(answer, /simulacion: fondos insuficientes/);
  assert.match(answer, /no activa premium|does not activate premium/);
  assert.match(answer, /no puede verificar|cannot verify/);
});
