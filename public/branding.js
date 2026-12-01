// The travel mark follows the authenticated account's selected companion.
// All asset URLs come from this fixed catalog; account data cannot supply URLs.
const PET_LABELS=Object.freeze({
 squirrel:'Ardilla',
 gallito:'Gallito de las rocas',
 toucan:'Tucán',
 coati:'Coatí',
 capybara:'Capibara',
});
const listed=id=>typeof id==='string'&&Object.hasOwn(PET_LABELS,id);

export function brandingPetId(state){
 const id=state?.user?state.profile?.pet_id:null;
 return listed(id)?id:'squirrel';
}

export function brandingAsset(id){
 return `/assets/brand/tour-${listed(id)?id:'squirrel'}.svg?v=1`;
}

if(typeof window!=='undefined'&&typeof document!=='undefined'){
 let currentPet='squirrel',hasChosenPet=false;

 function paint(){
  const href=brandingAsset(currentPet),favicon=document.getElementById('tourFavicon');
  if(favicon){
   favicon.setAttribute('type','image/svg+xml');
   favicon.setAttribute('sizes','any');
   favicon.setAttribute('data-tour-pet',currentPet);
   if(favicon.getAttribute('href')!==href)favicon.setAttribute('href',href);
  }
  document.querySelectorAll('[data-tour-logo]').forEach(logo=>{
   if(logo.getAttribute('src')!==href)logo.setAttribute('src',href);
   logo.setAttribute('data-tour-pet',currentPet);
  });
  document.querySelectorAll('[data-tour-pet-label]').forEach(label=>{
   label.textContent=hasChosenPet?`Tu mascota: ${PET_LABELS[currentPet]}`:'Tu guía de turismo';
  });
 }

 function update(state){
  currentPet=brandingPetId(state);
  hasChosenPet=!!state?.user&&listed(state.profile?.pet_id);
  paint();
  return currentPet;
 }

 function refresh(){
  // A module may load after the account response, or before its global exists.
  // An early account event is preserved until its DOM targets are available.
  if(typeof window.TurismoAccount?.getState==='function'){
   try{return update(window.TurismoAccount.getState());}catch{return update(null);}
  }
  paint();
  return currentPet;
 }

 document.addEventListener('turismo:account',event=>update(event.detail));
 Object.defineProperty(window,'TurismoBrand',{
  value:Object.freeze({getPetId:()=>currentPet,refresh}),
  enumerable:true,writable:false,configurable:false,
 });
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',refresh,{once:true});
 else refresh();
}
