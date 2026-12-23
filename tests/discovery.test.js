import test from 'node:test';
import assert from 'node:assert/strict';
import {discoverSource,retrieveSource,searchQuery,saveSearchKey,readSearchKey} from '../discovery.js';
import {createProject,saveSourceForProduct,sourceSearchContext,updateSourceDiscovery,updateSourceOnline,saveSource,sourceEntries,sourceMarkdown,productPreparation,validateProject} from '../model.js';
import {discoverySignature,discoveryRecord,hasDiscoveredContent,needsSourceRetrieval} from '../sources.js';
import {buildProductPrompt} from '../prompts.js';
const url='https://example.org/profile.pdf',context={sector:'HBO',opleiding:'International Business',opleidingstype:'Bachelor',product:'Landelijk opleidingsprofiel',jaar:'2026'};
const source={title:'Landelijk opleidingsprofiel',note:'Versie voor het nieuwe programma',url:'',autoRead:true};
const receipt=(status='read',notes='Oorspronkelijk doel OD1')=>({url,status,notes,checkedAt:'2026-12-23'});
test('contextual web search uses title and programme, and saves only confirmed document notes',async()=>{
 const progress=[];
 const result=await discoverSource({source,context,key:'AI_KEY',model:'test',searchKey:'SEARCH_KEY',fetcher:async(endpoint,options)=>{
  assert.equal(endpoint,'https://api.tavily.com/search');assert.equal(options.headers.Authorization,'Bearer SEARCH_KEY');assert.ok(!options.body.includes('SEARCH_KEY')&&!options.body.includes('AI_KEY'));
  const query=JSON.parse(options.body).query;assert.match(query,/Landelijk opleidingsprofiel.*HBO.*International Business.*Bachelor/);assert.match(query,/Versie voor het nieuwe programma/);
  return {ok:true,json:async()=>({results:[{title:'Landelijk opleidingsprofiel International Business',url,score:.95,content:'Zoekfragment zonder documentcontrole'},{title:'Ander profiel',url:'https://example.org/unread',score:.8}]})};
 },reader:async({url:target,context:c})=>{assert.equal(c.opleidingstype,'Bachelor');return target===url?receipt():receipt('failed','Onbevestigde tekst');},onProgress:r=>progress.push(r)});
 assert.equal(result.status,'found');assert.ok(progress.length);assert.equal(result.documents.find(d=>d.url===url).notes,'Oorspronkelijk doel OD1');assert.equal(result.documents.find(d=>d.url==='https://example.org/unread').notes,'');assert.ok(!JSON.stringify(result).includes('SEARCH_KEY'));assert.ok(!JSON.stringify(result).includes('Zoekfragment'));
});
test('title-only public fallback searches Crossref, no made-up document when nothing read',async()=>{
 const result=await discoverSource({source:{title:'Constructive alignment'},context:{sector:'HBO',opleiding:'IB'},key:'AI',model:'test',fetcher:async(url,opts)=>{assert.match(url,/api.crossref.org/);assert.equal(opts.headers,undefined);return {ok:true,json:async()=>({message:{items:[{title:['Constructive alignment'],URL:'https://example.org/paper'}]}})};},reader:async()=>receipt('failed','ignored')});
 assert.equal(result.status,'no-match');assert.equal(result.documents.length,1);assert.equal(result.documents[0].notes,'');
});
test('a failed URL is searched by title, an available URL or supplied text is not searched',async()=>{
 let searches=0;const args={context,key:'AI',model:'test',reader:async()=>receipt('failed'),discover:async()=>{searches++;return {status:'found'};}};
 await retrieveSource({...args,source:{...source,url}});assert.equal(searches,1);
 await retrieveSource({...args,source:{...source,url,content:'Eigen tekst'}});assert.equal(searches,1);
 await retrieveSource({...args,source:{...source,url},reader:async()=>receipt()});assert.equal(searches,1);
});
test('discovery stored with context, available to later selected prompts, invalidated on source edits',()=>{
 let p=createProject('hbo','International Business','2026',{type:'bachelor'});
 const saved=saveSourceForProduct(p,'landelijk','landelijk-opleidingsprofiel',source);p=saved.project;
 const s=saved.source,ctx=sourceSearchContext(p,'landelijk','landelijk-opleidingsprofiel',s);
 assert.equal(ctx.opleidingstype,'Bachelor');assert.equal(ctx.opleiding,'International Business');
 assert.equal(needsSourceRetrieval(s),true);
 const result={signature:discoverySignature(s),query:searchQuery(s,ctx),context:ctx,status:'found',documents:[{title:'Publicatie IB',url,notes:'Bronnotities IB',status:'read',match:'related'}]};
 p=updateSourceDiscovery(p,s.id,result);p=validateProject(JSON.parse(JSON.stringify(p)));
 assert.ok(hasDiscoveredContent(sourceEntries(p)[0]));assert.equal(needsSourceRetrieval(p.sources[0]),false);assert.match(sourceMarkdown(p),/Bronnotities IB/);
 const prompt=buildProductPrompt(p,'landelijk','landelijk-opleidingsprofiel');assert.match(prompt.prompt,/Bronnotities IB/);assert.match(prompt.warnings.join(' '),/Controleer titel/);assert.equal(productPreparation(p,'landelijk','landelijk-opleidingsprofiel').sources[0].state,'available');
 p=updateSourceDiscovery(p,s.id,{...result,status:'failed',documents:[]});assert.ok(hasDiscoveredContent(p.sources[0]));
 p=saveSource(p,'landelijk',{...p.sources[0],title:'Andere bron'},s.id);
 assert.equal(discoveryRecord(p.sources[0]),null);assert.equal(updateSourceDiscovery(p,s.id,result),p);
});
test('search key remains in browser settings only',()=>{
 const map=new Map(),storage={getItem:k=>map.get(k),setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)};
 saveSearchKey(storage,'SECRET');assert.equal(readSearchKey(storage),'SECRET');assert.ok(!JSON.stringify(createProject('hbo','IB','2026')).includes('SECRET'));saveSearchKey(storage,'');assert.equal(readSearchKey(storage),'');
});
