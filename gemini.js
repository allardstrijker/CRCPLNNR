// A personal key is never part of a project, prompt, source file, or export.
export const KEY_STORAGE='crcplnnr.gemini.key.v1';
export const MODEL_STORAGE='crcplnnr.gemini.model.v1';
export const MODELS=[
 {id:'gemini-3.5-flash-lite',label:'Gemini 3.5 Flash Lite'},
 {id:'gemini-3.8-flash',label:'Gemini 3.8 Flash'}
];
export const DEFAULT_MODEL=MODELS[0].id;
const BASE='https://generativelanguage.googleapis.com/v1beta';
export function readGeminiSettings(storage){
 try{
  const model=storage.getItem(MODEL_STORAGE);
  return {key:storage.getItem(KEY_STORAGE)||'',model:MODELS.some(m=>m.id===model)?model:DEFAULT_MODEL};
 }catch{return {key:'',model:DEFAULT_MODEL};}
}
export function saveGeminiSettings(storage,key,model){
 if(!MODELS.some(m=>m.id===model))throw Error('Kies een geldig Gemini model.');
 if(typeof key!=='string'||!key.trim())throw Error('Vul je eigen Gemini API sleutel in.');
 if(/\s/.test(key.trim()))throw Error('De sleutel bevat spaties. Kopieer de sleutel opnieuw.');
 // Store separately from the project library. No automatic transfer to other origins.
 storage.setItem(MODEL_STORAGE,model);
 storage.setItem(KEY_STORAGE,key.trim());
 return {key:key.trim(),model};
}
export function removeGeminiKey(storage){storage.removeItem(KEY_STORAGE);}
function errorForStatus(status){
 if(status===400)return 'Gemini heeft de aanvraag afgewezen. Controleer model, sleutel en omvang van de invoer.';
 if(status===401||status===403)return 'Gemini accepteert de sleutel niet of geeft geen toegang. Controleer sleutel en rechten in Google AI Studio.';
 if(status===404)return 'Het gekozen Gemini model is niet beschikbaar voor deze sleutel. Kies een ander model.';
 if(status===429)return 'De Gemini limiet of het quotum is bereikt. Controleer je gebruik en probeer later opnieuw.';
 if(status>=500)return 'Gemini is tijdelijk niet beschikbaar. Probeer later opnieuw.';
 return 'Gemini kon de aanvraag niet verwerken (HTTP '+status+').';
}
export async function generateWithGemini({key,model,prompt,systemInstruction,signal,fetcher=globalThis.fetch}){
 if(!key?.trim())throw Error('Vul eerst je Gemini API sleutel in.');
 if(!MODELS.some(m=>m.id===model))throw Error('Kies een geldig Gemini model.');
 if(!prompt?.trim())throw Error('De prompt is leeg.');
 let response;
 try{
  response=await fetcher(BASE+'/models/'+encodeURIComponent(model)+':generateContent',{
   method:'POST',headers:{'Content-Type':'application/json','x-goog-api-key':key},
   credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer',signal,
   body:JSON.stringify({systemInstruction:{parts:[{text:systemInstruction}]},contents:[{role:'user',parts:[{text:prompt}]}],generationConfig:{maxOutputTokens:16384}})
  });
 }catch(err){if(err?.name==='AbortError')throw err;throw Error('Geen verbinding met Gemini. Controleer de netwerkverbinding en of de browser Google AI Studio kan bereiken.');}
 if(!response.ok)throw Error(errorForStatus(response.status));
 let json;try{json=await response.json();}catch{throw Error('Gemini gaf geen leesbaar antwoord.');}
 const candidate=json.candidates?.[0];
 const text=candidate?.content?.parts?.filter(p=>!p.thought&&typeof p.text==='string').map(p=>p.text).join('\n').trim();
 if(!text)throw Error('Gemini gaf geen tekst terug. Mogelijk is de aanvraag geblokkeerd; controleer de prompt.');
 const reason=candidate.finishReason||'';
 if(reason&&reason!=='STOP'&&reason!=='MAX_TOKENS')throw Error('Gemini heeft geen volledig bruikbaar antwoord geleverd. Controleer de prompt.');
 return {text,partial:reason==='MAX_TOKENS'};
}
