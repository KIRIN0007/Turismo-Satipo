import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {paymentPresentation,simulateCardDemo,DEMO_CARD_NUMBER,DEMO_CARD_RESULT,render,reset} from '../public/payment-panel.js';

test('payment presentation keeps the charge in soles and dates the USD reference',()=>{
 const view=paymentPresentation({price:10,currency:'PEN',usdEstimate:{amount:2.89,rate:3.465,asOf:'2026-11-27'}});
 assert.equal(view.price,'S/10.00');assert.equal(view.usd,'US$ 2.89');assert.equal(view.date,'27/11/2026');assert.equal(view.rate,'3.465');assert.equal(view.yapeNumber,'995451667');assert.match(view.source,/^https:\/\/estadisticas\.bcrp\.gob\.pe\//);
});
test('invalid provider presentation cannot substitute currency, recipient or an unrelated source',()=>{
 const view=paymentPresentation({price:999,currency:'USD',usdEstimate:{amount:-4,rate:0,asOf:'invalid',source:'https://other.example'},methods:[{id:'plin',number:'111111111'}]});
 assert.equal(view.price,'S/10.00');assert.equal(view.usd,'US$ 2.89');assert.equal(view.yapeNumber,'995451667');assert.ok(!JSON.stringify(view).includes('other.example'));assert.ok(!JSON.stringify(view).includes('111111111'));
});
test('the card demo consistently declines fixed test values without changing account state',()=>{
 const input={holder:'Viajera de prueba',expiry:'12/30',cvc:'123'};
 assert.deepEqual(simulateCardDemo(input),{status:'insufficient-funds',message:DEMO_CARD_RESULT});assert.deepEqual(input,{holder:'Viajera de prueba',expiry:'12/30',cvc:'123'});assert.equal(DEMO_CARD_NUMBER,'4000000000009995');assert.equal(DEMO_CARD_RESULT,'Simulación: fondos insuficientes. Pago por realizar: S/10.00. No se realizó ningún cargo.');
 for(const value of [{...input,holder:'Nombre real'},{...input,cvc:'987'},{...input,cardNumber:'4111111111111111'},{...input,is_premium:true}])assert.equal(simulateCardDemo(value).status,'invalid');
});
test('payment helpers need no browser and never call a payment service',()=>{
 const original=globalThis.fetch;let calls=0;globalThis.fetch=()=>{calls++;throw Error('No network permitted')};
 try{paymentPresentation();simulateCardDemo({holder:'Explorador demo',expiry:'12/30',cvc:'123'});assert.equal(render({}),false);assert.equal(reset(),false);assert.equal(calls,0);}finally{globalThis.fetch=original;}
});
test('the fallback demo form cannot submit card fields to a server or accept real PAN and CVC input',async()=>{
 const html=await readFile(new URL('../public/guide.html',import.meta.url),'utf8');
 const form=html.match(/<form\b[^>]*id="paymentDemoForm"[^>]*>[\s\S]*?<\/form>/)?.[0];assert.ok(form);assert.match(form,/method="dialog"/);assert.match(form,/<input\b[^>]*id="paymentDemoNumber"[^>]*value="4000000000009995"[^>]*readonly/);assert.match(form,/<input\b[^>]*id="paymentDemoCvc"[^>]*value="123"[^>]*readonly/);assert.match(form,/<input\b[^>]*id="paymentDemoExpiry"[^>]*value="12\/30"[^>]*readonly/);assert.ok(!/\baction=|\bname=/.test(form));
});
