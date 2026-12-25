import test from 'node:test';
import assert from 'node:assert/strict';
import {catalog,sectors,inputRequirements,derivedInputRequirements,sourceRequirements,productRequirements} from '../catalog.js';
import {requirementGuidance} from '../requirements.js';
import {createProject,productPreparation,setRequirement,saveSourceForProduct,updateSourceOnline,savePhaseProduct,validateProject} from '../model.js';
import {buildProductPrompt} from '../prompts.js';
import {MAX_SOURCE_BYTES,readDocumentFile,readOnlineSource,DEFAULT_MODEL} from '../gemini.js';
import {needsSourceRetrieval} from '../sources.js';
import {retrieveSource,discoverSource} from '../discovery.js';
import {newestSnapshot} from '../project-storage.js';

test('all requirements have concrete persistent guidance and a sector-appropriate example',()=>{
 for(const sector of Object.keys(sectors)){
  const keys=new Set([...Object.values(catalog).flatMap(items=>items.flatMap(inputRequirements)),...Object.values(catalog).flatMap(items=>items.flatMap(derivedInputRequirements)),...sourceRequirements,...Object.keys(productRequirements)]);
  for(const key of keys){
   const guide=requirementGuidance(key,sector);
   for(const prop of ['question','explanation','example'])assert.ok(guide[prop]?.trim().length>5,sector+' '+key+' '+prop);
   assert.doesNotMatch(guide.question,/Wat is van toepassing bij/);
   assert.doesNotMatch(guide.example,/\{\w+\}/);
  }
 }
 assert.match(requirementGuidance('Bestaande ontwerpstructuur','po').example,/Groep 5/);
 assert.match(requirementGuidance('Bestaande ontwerpstructuur','hbo').example,/cursus A/);
 assert.match(requirementGuidance('Omvang','hbo').example,/EC/);
 assert.doesNotMatch(requirementGuidance('Omvang','po').example,/EC/);
});
test('existing curriculum structure is optional and provided content remains available in the prompt',()=>{
 let p=createProject('hbo','Studie','2026',{type:'bachelor'});
 p=savePhaseProduct(p,'landelijk','landelijke-doelen','LaD1: doeltekst.');
 let prep=productPreparation(p,'opleiding','dekking-landelijk');
 assert.equal(prep.derived.find(i=>i.key==='Bestaande ontwerpstructuur').optional,true);
 assert.ok(!prep.missing.some(i=>i.key==='Bestaande ontwerpstructuur'));
 p=setRequirement(p,'opleiding','Bestaande ontwerpstructuur','Leerjaar 1: cursus A.');
 const prompt=buildProductPrompt(p,'opleiding','dekking-landelijk').prompt;
 assert.match(prompt,/Bestaande curriculumonderdelen/);
 assert.match(prompt,/Leerjaar 1: cursus A/);
 assert.match(prompt,/Beoordeel dekking dan niet/);
});
test('text files beyond the old 10 MB limit can be read, oversized files are rejected and truncation is explicit',async()=>{
 const bytes=new Uint8Array(12_000_000).fill(65);
 const result=await readDocumentFile({bytes,mimeType:'text/plain',name:'groot.txt'});
 assert.equal(MAX_SOURCE_BYTES,50_000_000);
 assert.ok(result.notes.length>0&&result.truncated);
 await assert.rejects(readDocumentFile({bytes:{byteLength:MAX_SOURCE_BYTES+1},mimeType:'text/plain',name:'te-groot.txt'}),/50 MB/);
});
test('PDF bigger than 10 MB is sent as document input and partial usable notes are retained',async()=>{
 const bytes=new Uint8Array(12_000_000);
 bytes.set(new TextEncoder().encode('%PDF-'));
 const result=await readDocumentFile({bytes,key:'TEST',model:DEFAULT_MODEL,mimeType:'application/pdf',name:'groot.pdf',fetcher:async(endpoint,options)=>{
  const body=JSON.parse(options.body),part=body.contents[0].parts[0];
  assert.equal(part.inlineData.mimeType,'application/pdf');assert.ok(part.inlineData.data.length>15_000_000);
  return {ok:true,json:async()=>({candidates:[{finishReason:'MAX_TOKENS',content:{parts:[{text:'Bronnotities voor grote pdf'}]}}]})};
 }});
 assert.equal(result.notes,'Bronnotities voor grote pdf');assert.ok(result.truncated);
});
test('failed sources are retried, read content is persisted and not fetched automatically again',()=>{
 let p=createProject('hbo','Studie','2026',{type:'bachelor'});
 const url='https://example.org/source.pdf',saved=saveSourceForProduct(p,'landelijk','landelijk-opleidingsprofiel',{title:'Profiel',url});
 p=updateSourceOnline(saved.project,saved.source.id,url,{url,status:'failed',notes:'',detail:'Geen toegang',checkedAt:'2026-12-23'});
 assert.ok(needsSourceRetrieval(p.sources[0]));
 assert.equal(productPreparation(p,'landelijk','landelijk-opleidingsprofiel').sources[0].state,'pending');
 assert.equal(productPreparation(p,'landelijk','landelijk-opleidingsprofiel',{afterRead:true}).sources[0].state,'missing');
 p=updateSourceOnline(p,saved.source.id,url,{url,status:'read',method:'document',notes:'Inhoud uit document',checkedAt:'2026-12-23'});
 p=validateProject(JSON.parse(JSON.stringify(p)));
 assert.ok(!needsSourceRetrieval(p.sources[0]));
 assert.match(buildProductPrompt(p,'landelijk','landelijk-opleidingsprofiel').prompt,/Inhoud uit document/);
});
test('public text can be read without AI key and actual external PDF can use document input',async()=>{
 const content='Werkelijke brontekst';
 const txt=await readOnlineSource({url:'https://example.org/doc.txt',fetcher:async()=>({ok:true,headers:{get:()=> 'text/plain'},arrayBuffer:async()=>new TextEncoder().encode(content).buffer})});
 assert.equal(txt.notes,content);assert.equal(txt.method,'direct');
 const url='https://example.org/doc.pdf';
 const pdf=await readOnlineSource({url,key:'TEST',model:DEFAULT_MODEL,fetcher:async(endpoint,options)=>{
  if(endpoint===url)throw Error('CORS');
  const body=JSON.parse(options.body);
  if(Array.isArray(body.input)){
   assert.equal(body.input[0].uri,url);assert.equal(body.input[0].type,'document');
   return {ok:true,json:async()=>({status:'completed',steps:[{type:'model_output',content:[{type:'text',text:'PDF inhoud'}]}]})};
  }
  return {ok:true,json:async()=>({})};
 }});
 assert.equal(pdf.status,'read');assert.equal(pdf.method,'document');assert.equal(pdf.notes,'PDF inhoud');
});
test('search with the existing key uses citations as candidates, then reads them independently',async()=>{
 const url='https://example.org/profile.pdf',source={title:'Landelijk profiel',note:'',url:''},context={sector:'HBO',opleiding:'Testopleiding',opleidingstype:'Bachelor',product:'Profiel'};
 const result=await discoverSource({source,context,key:'TEST',model:DEFAULT_MODEL,fetcher:async(endpoint,options)=>{
  assert.match(endpoint,/interactions$/);assert.equal(options.headers['x-goog-api-key'],'TEST');assert.match(JSON.parse(options.body).input,/Testopleiding/);
  return {ok:true,json:async()=>({status:'completed',steps:[{type:'model_output',content:[{type:'text',text:'Zoekfragment',annotations:[{type:'url_citation',url,title:'Landelijk profiel'}]}]}]})};
 },reader:async({url:target})=>({url:target,status:'read',notes:'Bevestigde documentinhoud'})});
 assert.ok(result.documents.some(d=>d.url===url&&d.notes==='Bevestigde documentinhoud'));
 assert.doesNotMatch(JSON.stringify(result),/Zoekfragment|TEST/);
});
test('links identified on a supplied index page are independently retrieved and stored',async()=>{
 const url='https://example.org/index',doc='https://example.org/doc.pdf',source={title:'Profiel',url},context={sector:'HBO',opleiding:'Test'};
 const result=await retrieveSource({source,context,key:'TEST',model:DEFAULT_MODEL,reader:async({url:target})=>({url:target,status:'read',notes:target===url?'Inhoud index\nDocumentlinks\n'+doc:'Inhoud document'}),fetcher:async()=>{throw Error('No external search required');}});
 assert.ok(result.discovery.documents.some(d=>d.url===doc&&d.notes==='Inhoud document'));
});
test('browser restoration selects newer complete snapshot, including deletions',()=>{
 const local={savedAt:1,projects:[{id:'p'}]},backup={savedAt:2,projects:[]};
 assert.deepEqual(newestSnapshot(local,backup),backup);
 assert.deepEqual(newestSnapshot({...local,savedAt:3},backup),{...local,savedAt:3});
});
