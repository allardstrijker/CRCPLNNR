import test from 'node:test';
import assert from 'node:assert/strict';
import {onlineEligible,safeSourceUrl,onlineRecord,sourceStatus,needsOnlineRead,retrievalResult} from '../sources.js';
import {readOnlineSource,DEFAULT_MODEL} from '../gemini.js';
import {createProject,saveSource,sourceEntries,updateSourceOnline,setProductSources,sourceMarkdown,validateProject} from '../model.js';
import {buildProductPrompt} from '../prompts.js';
const url='https://example.org/report.pdf';
const candidate=(status='URL_RETRIEVAL_STATUS_SUCCESS',retrievedUrl=url,notes='Titel en bronnotities')=>({finishReason:'STOP',content:{parts:[{text:notes}]},urlContextMetadata:{urlMetadata:[{retrievedUrl,urlRetrievalStatus:status}]}});
test('URL statuses reject unsupported schemes and local or credential URLs',()=>{
 assert.ok(onlineEligible(url));for(const u of ['javascript:alert(1)','http://localhost/test','http://127.0.0.1/test','https://user:pw@example.org/','https://foo.local/'])assert.equal(onlineEligible(u),false);
 assert.equal(safeSourceUrl('javascript:alert(1)'),'');
 assert.equal(needsOnlineRead({url,autoRead:false}),false);
});
test('online success requires matching confirmed metadata and usable notes',()=>{
 const ok=retrievalResult(url,candidate());assert.equal(ok.status,'read');assert.equal(ok.notes,'Titel en bronnotities');
 assert.equal(retrievalResult(url,candidate('URL_RETRIEVAL_STATUS_ERROR')).status,'failed');
 assert.equal(retrievalResult(url,candidate('URL_RETRIEVAL_STATUS_PAYWALL')).status,'paywall');
 assert.equal(retrievalResult(url,candidate('URL_RETRIEVAL_STATUS_UNSAFE')).status,'unsafe');
 for(const c of [candidate('URL_RETRIEVAL_STATUS_SUCCESS','https://example.org/other'),candidate('URL_RETRIEVAL_STATUS_SUCCESS',url,''),{content:{parts:[{text:'I read this online'}]}},{...candidate(),finishReason:'MAX_TOKENS'}])assert.equal(retrievalResult(url,c).status,'unconfirmed');
});
test('online reading uses URL Context without sending project data, with key in header only',async()=>{
 const result=await readOnlineSource({key:'TEST',model:DEFAULT_MODEL,url,fetcher:async(endpoint,req)=>{
  assert.match(endpoint,/:generateContent$/);assert.equal(req.headers['x-goog-api-key'],'TEST');assert.ok(!req.body.includes('TEST'));
  const body=JSON.parse(req.body);assert.deepEqual(body.tools,[{urlContext:{}}]);assert.match(body.contents[0].parts[0].text,/report.pdf/);
  return {ok:true,json:async()=>({candidates:[candidate()]})};
 }});
 assert.equal(result.status,'read');
});
test('cached retrieval survives exports, is invalidated on URL edit, and goes only into selected product prompts',()=>{
 let p=createProject('hbo','IB','2027');
 p=saveSource(p,'start',{title:'Rapport',url,autoRead:true,content:'Eigen passage'});
 const id=p.sources[0].id;
 p=updateSourceOnline(p,id,url,retrievalResult(url,candidate()));
 p=validateProject(JSON.parse(JSON.stringify(p)));
 assert.match(sourceStatus(sourceEntries(p)[0]),/Online opgehaald/);assert.match(sourceMarkdown(p),/Titel en bronnotities/);
 assert.equal(needsOnlineRead(p.sources[0]),false);
 assert.doesNotMatch(buildProductPrompt(p,'instelling','missie').prompt,/Titel en bronnotities/);
 p=setProductSources(p,'instelling','missie',['source:'+id]);
 const snap=buildProductPrompt(p,'instelling','missie');
 assert.match(snap.prompt,/Titel en bronnotities/);assert.equal(snap.warnings.length,0);
 p=saveSource(p,'start',{...p.sources[0],url:'https://example.org/other'},id);
 assert.equal(onlineRecord(p.sources[0]),null);assert.match(sourceStatus(p.sources[0]),/nog niet ingelezen/);
 assert.equal(buildProductPrompt(p,'instelling','missie').warnings.length,1);
 assert.equal(updateSourceOnline(p,id,url,retrievalResult(url,candidate())),p);
});
