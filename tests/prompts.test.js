import test from 'node:test';
import assert from 'node:assert/strict';
import {catalog,sectors} from '../catalog.js';
import {createProject,setRequirement,saveSource,setProductSources,savePhaseProduct,sourceEntries,availableProductSources,validateProject} from '../model.js';
import {defaultInstructions,buildProductPrompt,promptProductIds,savePrompt,promptOverride,SYSTEM_INSTRUCTION} from '../prompts.js';
import {KEY_STORAGE,MODEL_STORAGE,DEFAULT_MODEL,readGeminiSettings,saveGeminiSettings,removeGeminiKey,generateWithGemini} from '../gemini.js';

test('every one of 54 products has a concrete sector-specific prompt, without illustrative project content',()=>{
 const list=Object.entries(catalog).flatMap(([phase,products])=>products.map(p=>[phase,p]));
 assert.equal(list.length,54);assert.deepEqual(new Set(promptProductIds),new Set(list.map(([,p])=>p.id)));
 for(const sector of Object.keys(sectors)){
  const project=createProject(sector,'Andere opleiding of vakgebied','2027');
  for(const [phase,item] of list){
   const instruction=defaultInstructions(phase,item.id,sector);
   const payload=buildProductPrompt(project,phase,item.id);
   assert.match(instruction,/Opdracht:/);assert.match(instruction,/Format:/);
   assert.match(payload.prompt,/Andere opleiding of vakgebied/);
   assert.doesNotMatch(payload.prompt,/Facility Management|Mbo Verpleegkunde|Psychologie|gebouwcasus|breuken|verduurzamingsadvies/i);
   assert.equal(payload.missing.length,item.requirements.length);
   assert.equal(payload.sourceCount,0);
   assert.ok(payload.prompt.includes(instruction));
  }
 }
});
test('prompt uses latest relevant input, inherited requirements and selected source content only',()=>{
 let p=createProject('hbo','International Business','2026');
 p=setRequirement(p,'opleiding','Opleidingsdoelen','DOEL-GEDEELD');
 p=setRequirement(p,'cursus','Cursusnaam','Business models');
 p=setRequirement(p,'cursus','Leerjaar','Jaar 2');
 p=saveSource(p,'start',{title:'Bruikbare bron',content:'BRON-INHOUD',url:'https://example.org/a'});
 p=saveSource(p,'start',{title:'Niet gekozen',content:'NIET-VERZENDEN'});
 p=savePhaseProduct(p,'opleiding','opleidingsdoelen','EERDER-PRODUCT');
 const entries=sourceEntries(p);
 p=setProductSources(p,'cursus','cursusdoelen',[entries.find(x=>x.title==='Bruikbare bron').ref,entries.find(x=>x.kind==='Product').ref]);
 const result=buildProductPrompt(p,'cursus','cursusdoelen');
 assert.ok(result.prompt.includes('DOEL-GEDEELD'));assert.ok(result.prompt.includes('Business models'));
 assert.ok(result.prompt.includes('BRON-INHOUD'));assert.ok(result.prompt.includes('EERDER-PRODUCT'));
 assert.ok(!result.prompt.includes('NIET-VERZENDEN'));assert.equal(result.sourceCount,2);
 assert.deepEqual(result.missing,['Bestaande cursusdoelen']);
 p=savePrompt(p,'cursus','cursusdoelen','GEPERSONALISEERDE OPDRACHT');
 p=validateProject(JSON.parse(JSON.stringify(p)));
 assert.equal(promptOverride(p,'cursus','cursusdoelen'),'GEPERSONALISEERDE OPDRACHT');
 assert.match(buildProductPrompt(p,'cursus','cursusdoelen').prompt,/GEPERSONALISEERDE OPDRACHT/);
 p=savePrompt(p,'cursus','cursusdoelen',null);assert.equal(promptOverride(p,'cursus','cursusdoelen'),null);
 p=savePhaseProduct(p,'cursus','cursusdoelen','Gegenereerde tekst');
 assert.ok(availableProductSources(p,'les','lesdoelen').some(s=>s.content==='Gegenereerde tekst'));
});
test('personal API key is stored independently from project and can be removed',()=>{
 const memory=new Map(),storage={getItem:k=>memory.get(k),setItem:(k,v)=>memory.set(k,v),removeItem:k=>memory.delete(k)};
 assert.equal(readGeminiSettings(storage).key,'');
 const key='TEST-KEY-not-a-real-credential';
 saveGeminiSettings(storage,key,DEFAULT_MODEL);
 assert.equal(storage.getItem(KEY_STORAGE),key);assert.equal(storage.getItem(MODEL_STORAGE),DEFAULT_MODEL);
 const project=createProject('hbo','IB','2026');
 assert.ok(!JSON.stringify(project).includes(key));
 assert.ok(!buildProductPrompt(project,'cursus','toetsplan').prompt.includes(key));
 removeGeminiKey(storage);assert.equal(readGeminiSettings(storage).key,'');
});
test('Gemini REST transport uses header auth, text only and no key in URL or body',async()=>{
 const key='TEST-KEY-not-a-real-credential';
 const answer=await generateWithGemini({key,model:DEFAULT_MODEL,prompt:'Productprompt',systemInstruction:SYSTEM_INSTRUCTION,fetcher:async(url,request)=>{
  assert.equal(url,'https://generativelanguage.googleapis.com/v1beta/models/'+DEFAULT_MODEL+':generateContent');
  assert.equal(request.headers['x-goog-api-key'],key);
  assert.ok(!url.includes(key));assert.ok(!request.body.includes(key));assert.equal(request.credentials,'omit');
  assert.equal(JSON.parse(request.body).contents[0].parts[0].text,'Productprompt');
  return {ok:true,json:async()=>({candidates:[{finishReason:'STOP',content:{parts:[{thought:true,text:'Internal'},{text:'# Product'},{text:'Inhoud'}]}}]})};
 }});
 assert.deepEqual(answer,{text:'# Product\nInhoud',partial:false});
});
test('Gemini errors preserve existing results and do not expose response details or key',async()=>{
 const params={key:'TEST-KEY',model:DEFAULT_MODEL,prompt:'Productprompt',systemInstruction:SYSTEM_INSTRUCTION};
 await assert.rejects(generateWithGemini({...params,fetcher:async()=>({ok:false,status:429})}),/quotum/);
 await assert.rejects(generateWithGemini({...params,fetcher:async()=>({ok:false,status:403,json:async()=>({error:'TEST-KEY'})})}),/accepteert de sleutel niet/);
 await assert.rejects(generateWithGemini({...params,fetcher:async()=>({ok:true,json:async()=>({candidates:[]})})}),/geen tekst/);
 const partial=await generateWithGemini({...params,fetcher:async()=>({ok:true,json:async()=>({candidates:[{finishReason:'MAX_TOKENS',content:{parts:[{text:'Concept'}]}}]})})});
 assert.equal(partial.partial,true);
});
