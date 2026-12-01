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
    payment: '¿Cuánto cuesta Premium y cómo pago con tarjeta, PayPal o Plin?',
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
    payment: 'How much does Premium cost and how can I pay by card, PayPal or Plin?',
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
    for (const method of [/tarjeta|card/, /paypal/, /plin/]) assert.match(answer, method);
    assert.match(answer, /precio|price/);
    assert.match(answer, /configur|pendient|pending/);
    assert.match(answer, /no (se (realiza|hace|efectua|cobra)|realiza|cobra|hay cargo)|no charge|not charge|does not (charge|make a charge)/);
    assert.match(answer, /no activa|no se realiza[^.]*ni activacion|does not activate|doesn't activate|will not activate|does not make[^.]*or activate premium/);
    assert.doesNotMatch(answer, /tu premium (esta|ha sido) activad|your premium (is|has been) active|\bs\/\.?\s*\d|\$\s*\d/);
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
  for (const fact of [/vizcatan del ene/, /9|nueve/, /60/, /supabase/, /200/, /paypal/, /plin/, /premium/]) assert.match(normalized, fact);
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
