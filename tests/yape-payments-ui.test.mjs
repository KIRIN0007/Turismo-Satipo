import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createContext,runInContext} from 'node:vm';

const source=readFileSync(new URL('../public/yape-payments.js',import.meta.url),'utf8').replace('export const paymentStatusLabel','const paymentStatusLabel');
const deferred=()=>{let resolve,reject;const promise=new Promise((ok,no)=>{resolve=ok;reject=no;});return{promise,resolve,reject};};
const record=(status='pending')=>({id:'3fe50aa5-1c42-428e-8a76-75e624121a96',status,payerName:'Viajera',operationNumber:'12345678',paymentDate:'2026-12-02'});

function fixture({user={id:'owner'},isAdmin=false,premium=false}={}){
 const elements=new Map(),listeners=new Map(),calls={api:[],refresh:0,login:0,confirm:[],gps:0,camera:0},state={user};
 class Element{
  constructor(tag='div'){this.tagName=tag.toUpperCase();this.children=[];this.listeners=new Map();this.hidden=false;this.disabled=false;this.value='';this.open=false;this.textContent='';this.isConnected=true;this.resetCount=0;}
  set id(value){this._id=value;elements.set(value,this);}get id(){return this._id;}
  set innerHTML(value){this._html=value;for(const match of value.matchAll(/<([a-z]+)[^>]*\bid="([^"]+)"[^>]*>/gi)){const el=new Element(match[1]);el.id=match[2];el.hidden=/\bhidden\b/.test(match[0]);this.append(el);} }
  get innerHTML(){return this._html||'';}
  append(...nodes){for(const child of nodes){child.parentElement=this;this.children.push(child);}}
  insertBefore(child){this.append(child);}
  replaceChildren(...nodes){for(const child of this.children)child.isConnected=false;this.children=[];this.append(...nodes);}
  setAttribute(name,value){this[name]=value;}
  addEventListener(name,callback){this.listeners.set(name,callback);}
  querySelector(selector){if(selector==='button[type=submit]'){return this.submitButton??=new Element('button');}return this.children.find(child=>child.className===selector.slice(1))||null;}
  reset(){this.resetCount++;}
  close(){this.open=false;this.closeCount=(this.closeCount||0)+1;}
  showModal(){this.open=true;}
 }
 const add=(id,tag)=>{const el=new Element(tag);el.id=id;return el;};
 for(const id of ['paymentYapePanel','premiumModal','accountModal','memberPanel'])add(id);
 const recipient=new Element();recipient.className='payment-yape-recipient';elements.get('paymentYapePanel').append(recipient);
 const document={readyState:'loading',hidden:false,body:new Element('body'),createElement:tag=>new Element(tag),getElementById:id=>elements.get(id)||null,addEventListener:(name,callback)=>listeners.set(name,callback)};
 let respond=async path=>path==='/api/payments'?{isAdmin,paymentRequests:[]}:{paymentRequests:[]};
 const account={getState:()=>state,isPremium:()=>premium,ready:new Promise(()=>{}),api:async(path,options)=>{calls.api.push({path,options});return respond(path,options);},refresh:async()=>{calls.refresh++;},openAccount:()=>{calls.login++;}};
 const window={TurismoAccount:account,confirm:message=>{calls.confirm.push(message);return window.confirmResult;},confirmResult:true};
 const context=createContext({window,document,Date,JSON,encodeURIComponent,Promise,setInterval:()=>1,clearInterval(){},MutationObserver:class{observe(){}},navigator:{geolocation:{getCurrentPosition(){calls.gps++;}},mediaDevices:{getUserMedia(){calls.camera++;}}}});
 runInContext(source,context);runInContext('init()',context);
 return{state,calls,account,window,get:id=>elements.get(id),listeners,respond:fn=>{respond=fn;},run:code=>runInContext(code,context),submit:()=>elements.get('yapeRegisterForm').listeners.get('submit')({preventDefault(){},target:elements.get('yapeRegisterForm')})};
}

test('Yape initialization uses the actual member panel and QR, with no card, GPS or camera inputs',()=>{
 const b=fixture();assert.equal(b.get('yapeAdminOpen').parentElement.id,'memberPanel');
 assert.match(b.get('paymentYapePanel').children.find(el=>el.className==='yape-qr').children[0].src,/yape-lorena\.png$/);
 const form=b.get('paymentYapePanel').children.find(el=>el.className==='yape-register').innerHTML;
 assert.match(form,/No escribas tu clave de Yape/);assert.doesNotMatch(form,/<input[^>]+(?:password|card|cvc|latitude|longitude)/i);
 assert.equal(b.calls.gps,0);assert.equal(b.calls.camera,0);assert.equal(b.calls.api.length,0);
});

test('signed-out visitors see login and cannot submit references or request payment data',async()=>{
 const b=fixture({user:null});await b.run('refreshPayments()');
 assert.equal(b.get('yapeRegisterForm').hidden,true);assert.equal(b.get('yapeLogin').hidden,false);assert.equal(b.get('yapeAdminOpen').hidden,true);
 await b.submit();assert.equal(b.calls.api.length,0);b.get('premiumModal').open=true;b.get('yapeLogin').onclick();
 assert.equal(b.calls.login,1);assert.equal(b.get('premiumModal').open,false);
});

test('submitting a reference uses only expected payment fields and leaves Premium pending review',async()=>{
 const b=fixture();await b.run('refreshPayments()');
 b.get('yapePayerName').value='  Viajera  ';b.get('yapeOperationNumber').value=' 12345678 ';b.get('yapePaymentDate').value='2026-12-02';
 b.respond(async(path,options)=>options?.method==='POST'?{paymentRequest:record()}:{isAdmin:false,paymentRequests:[record()]});
 await b.submit();const posted=b.calls.api.find(call=>call.options?.method==='POST');
 assert.equal(posted.path,'/api/payments');assert.deepEqual(JSON.parse(posted.options.body),{method:'yape',operationNumber:'12345678',payerName:'Viajera',paymentDate:'2026-12-02'});
 assert.equal(b.calls.refresh,0);assert.match(b.get('yapeRegisterStatus').textContent,/Queda en revisión/);
 assert.equal(b.get('yapeOwnPayments').children[0].children[0].textContent,'En revisión');
 assert.equal(b.get('yapeRegisterForm').resetCount,1);assert.equal(b.get('yapeRegisterForm').submitButton.disabled,false);
});

test('failed submissions retain the form and restore retry without granting Premium',async()=>{
 const b=fixture();await b.run('refreshPayments()');b.get('yapePayerName').value='Viajera';b.get('yapeOperationNumber').value='12345678';b.get('yapePaymentDate').value='2026-12-02';
 b.respond(async()=>{throw Error('Operación ya registrada');});await b.submit();
 assert.equal(b.get('yapeRegisterStatus').textContent,'Operación ya registrada');assert.equal(b.get('yapeRegisterForm').resetCount,0);assert.equal(b.get('yapeRegisterForm').submitButton.disabled,false);assert.equal(b.calls.refresh,0);
 b.respond(async(path,options)=>options?.method==='POST'?{paymentRequest:record()}:{paymentRequests:[record()]});await b.submit();assert.match(b.get('yapeRegisterStatus').textContent,/Queda en revisión/);
});

test('an approved server record refreshes the account, while pending records do not',async()=>{
 const b=fixture();b.respond(async()=>({paymentRequests:[record('approved')]}));await b.run('refreshPayments()');
 assert.equal(b.calls.refresh,1);assert.match(b.get('yapeOwnPayments').children[0].children[0].textContent,/Premium activado/);
});

test('admin approval requires explicit verification of the real S/10 Yape transfer',async()=>{
 const b=fixture({isAdmin:true});await b.run('refreshPayments()');
 b.respond(async(path,options)=>path.endsWith('/review')?{paymentRequest:record('approved'),premiumActivated:true}:path.endsWith('/admin')?{paymentRequests:[record()]}:{isAdmin:true,paymentRequests:[]});
 await b.run('loadAdmin()');const actions=b.get('yapeAdminList').children[0].children.at(-1),approve=actions.children[0];
 b.window.confirmResult=false;await approve.listeners.get('click')();assert.equal(b.calls.api.filter(call=>call.path.endsWith('/review')).length,0);
 assert.match(b.calls.confirm[0],/ingreso real de S\/10\.00/);assert.match(b.calls.confirm[0],/operación 12345678/);
 b.window.confirmResult=true;await approve.listeners.get('click')();const reviewed=b.calls.api.find(call=>call.path.endsWith('/review'));
 assert.deepEqual(JSON.parse(reviewed.options.body),{decision:'approve'});assert.equal(reviewed.options.method,'POST');assert.ok(b.calls.refresh>=1);
});

test('non-admin users cannot query admin records even by calling the handler',async()=>{
 const b=fixture();await b.run('refreshPayments()');await b.run('loadAdmin()');assert.ok(b.calls.api.every(call=>call.path==='/api/payments'));assert.equal(b.get('yapeAdminOpen').hidden,true);
});

test('late owner responses and errors never appear in another account',async()=>{
 const b=fixture();const wait=deferred();b.respond(()=>wait.promise);const pending=b.run('refreshPayments()');b.state.user={id:'other'};b.respond(async()=>({paymentRequests:[]}));await b.run('refreshPayments()');wait.resolve({isAdmin:true,paymentRequests:[record()]});await pending;
 assert.equal(b.get('yapeOwnPayments').children.length,0);assert.equal(b.get('yapeAdminOpen').hidden,true);
 const late=deferred();b.respond(()=>late.promise);const stale=b.run('refreshPayments()');b.state.user={id:'third'};b.respond(async()=>({paymentRequests:[]}));await b.run('refreshPayments()');late.reject(Error('Old owner error'));await stale;assert.doesNotMatch(b.get('yapeRegisterStatus').textContent,/Old owner/);
});

test('late admin lists and stale approval buttons cannot cross account boundaries',async()=>{
 const b=fixture({isAdmin:true});await b.run('refreshPayments()');b.respond(async()=>({paymentRequests:[record()]}));await b.run('loadAdmin()');const oldApprove=b.get('yapeAdminList').children[0].children.at(-1).children[0];
 const wait=deferred();b.respond(()=>wait.promise);const pending=b.run('loadAdmin()');b.state.user={id:'new-admin'};b.respond(async()=>({isAdmin:true,paymentRequests:[]}));await b.run('refreshPayments()');
 wait.resolve({paymentRequests:[{...record(),payerName:'Private old payer'}]});await pending;assert.equal(b.get('yapeAdminList').children.length,0);
 const before=b.calls.api.length;await oldApprove.listeners.get('click')();assert.equal(b.calls.api.length,before);assert.equal(b.calls.confirm.length,0);
});

test('approval and rejection cannot both be sent while one review is being saved',async()=>{
 const b=fixture({isAdmin:true});await b.run('refreshPayments()');b.respond(async()=>({paymentRequests:[record()]}));await b.run('loadAdmin()');
 const actions=b.get('yapeAdminList').children[0].children.at(-1),wait=deferred();b.respond((path)=>path.endsWith('/review')?wait.promise:Promise.resolve({isAdmin:true,paymentRequests:[]}));
 const pending=actions.children[0].listeners.get('click')();assert.ok(actions.children.every(button=>button.disabled));await actions.children[1].listeners.get('click')();
 assert.equal(b.calls.api.filter(call=>call.path.endsWith('/review')).length,1);wait.reject(Error('No se pudo guardar'));await pending;assert.ok(actions.children.every(button=>!button.disabled));assert.equal(b.get('yapeAdminStatus').textContent,'No se pudo guardar');
});

test('a late submission failure cannot replace a new owner’s payment status',async()=>{
 const b=fixture();await b.run('refreshPayments()');b.get('yapePayerName').value='Viajera';b.get('yapeOperationNumber').value='12345678';b.get('yapePaymentDate').value='2026-12-02';
 const wait=deferred();b.respond(()=>wait.promise);const pending=b.submit();b.state.user={id:'other'};b.respond(async()=>({paymentRequests:[]}));await b.run('refreshPayments()');const newStatus=b.get('yapeRegisterStatus').textContent;
 wait.reject(Error('Old transfer failed'));await pending;assert.equal(b.get('yapeRegisterStatus').textContent,newStatus);assert.equal(b.get('yapeRegisterForm').submitButton.disabled,false);
});

test('Premium owners keep history and admin access without being invited or allowed to register another payment',async()=>{
 const b=fixture({premium:true,isAdmin:true});b.respond(async()=>({isAdmin:true,paymentRequests:[record('approved')]}));b.get('yapeOperationNumber').value='12345678';await b.run('refreshPayments()');
 assert.equal(b.get('yapeRegisterForm').hidden,true);assert.equal(b.get('yapeAdminOpen').hidden,false);assert.equal(b.get('yapeOwnPayments').children.length,1);assert.equal(b.get('yapeRegisterStatus').textContent,'Tu cuenta ya tiene Premium. No necesitas realizar otro pago.');
 await b.submit();assert.ok(b.calls.api.every(call=>!call.options?.method));assert.equal(b.get('yapeRegisterForm').resetCount,0);assert.equal(b.get('yapeOperationNumber').value,'12345678');assert.equal(b.calls.refresh,0);
 const form=b.get('paymentYapePanel').children.find(el=>el.className==='yape-register').innerHTML;assert.match(form,/id="yapeOperationNumber" minlength="6" maxlength="20" pattern="\[0-9\]\{6,20\}"/);
});
