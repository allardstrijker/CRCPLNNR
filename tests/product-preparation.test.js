import test from 'node:test';
import assert from 'node:assert/strict';
import {createProject,saveSource,savePhaseProduct,saveCourse,selectCourse,sourceEntries,productPreparation,setProductSources,assignSourceRole,getSourceRoles,updateSourceOnline,removeSource,validateProject,setRequirement,canonicalProduct} from '../model.js';
import {buildProductPrompt} from '../prompts.js';

const make=()=>createProject('hbo','Studie',2026);
const sourceRef=p=>'source:'+p.sources.at(-1).id;
test('official goals require a source with content and not just an unrelated product or title',()=>{
 let p=make();
 p=savePhaseProduct(p,'landelijk','landelijke-kaders','Kadertekst');
 let r=productPreparation(p,'landelijk','landelijke-doelen');
 assert.ok(r.missing.some(x=>x.key==='Officiële doeltekst en bron'));
 p=saveSource(p,'landelijk',{title:'Alleen titel'});
 const ref=sourceRef(p);
 p=assignSourceRole(p,'landelijk','landelijke-doelen',ref,'Officiële doeltekst en bron');
 assert.equal(productPreparation(p,'landelijk','landelijke-doelen').sources[0].state,'pending');
 assert.equal(productPreparation(p,'landelijk','landelijke-doelen',{afterRead:true}).sources[0].state,'missing');
 p=saveSource(p,'landelijk',{title:'Officiële bron',content:'Originele formulering'},p.sources.at(-1).id);
 r=productPreparation(p,'landelijk','landelijke-doelen');assert.equal(r.sources[0].state,'available');
 assert.equal(r.missing.length,0);
 const prompt=buildProductPrompt(p,'landelijk','landelijke-doelen');
 assert.deepEqual(prompt.data.geselecteerdeBronnen[0].bedoeldVoor,['Officiële doeltekst en bron']);
 assert.equal(prompt.data.bronvereisten[0].status,'available');
});
test('pending source requires another decision after unsuccessful retrieval',()=>{
 let p=saveSource(make(),'landelijk',{title:'Online bron',url:'https://example.org/doc',autoRead:true});
 const ref=sourceRef(p);p=assignSourceRole(p,'landelijk','landelijke-doelen',ref,'Officiële doeltekst en bron');
 assert.equal(productPreparation(p,'landelijk','landelijke-doelen').sources[0].state,'pending');
 assert.equal(productPreparation(p,'landelijk','landelijke-doelen',{afterRead:true}).sources[0].state,'missing');
 p=updateSourceOnline(p,p.sources[0].id,'https://example.org/doc',{url:'https://example.org/doc',status:'failed',notes:'',checkedAt:'2026-12-22'});
 assert.equal(productPreparation(p,'landelijk','landelijke-doelen').sources[0].state,'pending');
 assert.ok(productPreparation(p,'landelijk','landelijke-doelen',{afterRead:true}).missing.some(x=>x.type==='source'));
 p=updateSourceOnline(p,p.sources[0].id,'https://example.org/doc',{url:'https://example.org/doc',status:'read',notes:'Bevestigde bronnotities',checkedAt:'2026-12-22'});
 assert.equal(productPreparation(p,'landelijk','landelijke-doelen',{afterRead:true}).sources[0].state,'available');
});
test('a linked source can provide prerequisite information without creating a canonical product',()=>{
 let p=saveSource(make(),'opleiding',{title:'Beoogde doelen',content:'Informatie van gebruiker'});
 const ref=sourceRef(p);p=assignSourceRole(p,'opleiding','programma',ref,'Opleidingsdoelen');
 assert.equal(canonicalProduct(p,'opleidingsdoelen'),null);
 const prep=productPreparation(p,'opleiding','programma');
 assert.equal(prep.products[0].complete,false);
 assert.equal(prep.products[0].state,'available');
 const payload=buildProductPrompt(p,'opleiding','programma').data;
 assert.equal(payload.productvereisten[0].productIngevuld,false);
 assert.deepEqual(payload.productvereisten[0].bronAlternatieven,['Beoogde doelen']);
 assert.equal(payload.gebruikteProducten.length,0);
 p=savePhaseProduct(p,'opleiding','opleidingsdoelen','Vastgelegd doel');
 assert.equal(productPreparation(p,'opleiding','programma').products[0].complete,true);
});
test('questions retain the course and phase context, and source assignments remain course-scoped',()=>{
 let p=saveCourse(make(),{name:'Cursus A'});
 const a=p.activeCourseId;
 let prep=productPreparation(p,'cursus','cursusdoelen');
 assert.ok(prep.missing.some(x=>x.key==='Leerjaar'));
 assert.ok(!prep.missing.some(x=>x.key==='Cursusnaam'));
 p=saveCourse(p,{...p.courses[0],year:'1'},a);
 p=saveSource(p,'cursus',{title:'Doelen A',content:'OD1'});
 const ref=sourceRef(p);p=assignSourceRole(p,'cursus','cursusdoelen',ref,'Opleidingsdoelen');
 p=saveCourse(p,{name:'Cursus B',year:'2'});
 assert.equal(getSourceRoles(p,'cursus','cursusdoelen',ref).length,0);
 assert.ok(productPreparation(p,'cursus','cursusdoelen').missing.some(x=>x.key==='Opleidingsdoelen'));
 p=selectCourse(validateProject(JSON.parse(JSON.stringify(p))),a);
 assert.deepEqual(getSourceRoles(p,'cursus','cursusdoelen',ref),['Opleidingsdoelen']);
 assert.equal(productPreparation(p,'cursus','cursusdoelen').missing.length,0);
 p=setProductSources(p,'cursus','cursusdoelen',[]);
 assert.deepEqual(getSourceRoles(p,'cursus','cursusdoelen',ref),[]);
});
test('any and optional prerequisites are not incorrectly required',()=>{
 let p=make();p=savePhaseProduct(p,'opleiding','opleidingsdoelen','Doel');
 let prep=productPreparation(p,'les','lesdoelen');
 assert.equal(prep.products[0].complete,true);
 assert.ok(!prep.missing.some(x=>x.type==='product'));
 prep=productPreparation(p,'cursus','cursusprogramma');
 assert.equal(prep.products.find(g=>g.key==='Toetsplan indien beschikbaar').optional,true);
 assert.ok(!prep.missing.some(x=>x.key==='Toetsplan indien beschikbaar'));
});
test('removed sources and explicit unassignment no longer satisfy a requirement',()=>{
 let p=saveSource(make(),'landelijk',{title:'Kader',content:'Inhoud'});
 const ref=sourceRef(p);p=assignSourceRole(p,'landelijk','landelijke-kaders',ref,'Relevante landelijke bronnen');
 p=assignSourceRole(p,'landelijk','landelijke-kaders',ref,'Relevante landelijke bronnen',false);
 assert.equal(productPreparation(p,'landelijk','landelijke-kaders').sources[0].state,'missing');
 p=assignSourceRole(p,'landelijk','landelijke-kaders',ref,'Relevante landelijke bronnen');
 p=removeSource(p,p.sources[0].id);
 assert.equal(productPreparation(p,'landelijk','landelijke-kaders').sources[0].state,'missing');
 assert.equal(getSourceRoles(p,'landelijk','landelijke-kaders',ref).length,0);
});

test('a selected additional source without content requires a choice too',()=>{
 let p=saveSource(make(),'instelling',{title:'Aanvullende bron'});
 const ref=sourceRef(p);p=setProductSources(p,'instelling','strategie',[ref]);
 assert.ok(productPreparation(p,'instelling','strategie').selected.some(s=>s.ref===ref&&s.usability==='pending'));
 assert.ok(productPreparation(p,'instelling','strategie',{afterRead:true}).missing.some(x=>x.type==='selectedSource'&&x.key===ref));
 p=setProductSources(p,'instelling','strategie',[]);
 assert.ok(!productPreparation(p,'instelling','strategie').missing.some(x=>x.type==='selectedSource'));
});

test('one relevant source selection is enough to offer a candidate for missing prerequisites',async()=>{
 const {chooseProductSource}=await import('../model.js');
 let p=make();
 p=saveSource(p,'instelling',{title:'Instellingsplan',content:'Missie, visie en beleid'});
 const ref=sourceRef(p);
 p=chooseProductSource(p,'instelling','themas',ref,true);
 const prep=productPreparation(p,'instelling','themas');
 assert.equal(prep.selected.length,1);
 assert.ok(prep.sources.every(g=>g.inferred&&g.state==='available'));
 assert.ok(prep.products.every(g=>g.inferred&&!g.complete&&g.state==='available'));
 const data=buildProductPrompt(p,'instelling','themas').data;
 assert.equal(data.geselecteerdeBronnen.length,1);
 assert.ok(data.productvereisten.every(g=>!g.productIngevuld));
 p=chooseProductSource(p,'instelling','themas',ref,false);
 assert.equal(productPreparation(p,'instelling','themas').selected.length,0);
});
test('saved generated products including automatic dependencies appear in available and selected source lists',()=>{
 let p=savePhaseProduct(make(),'instelling','visie','# Visie\n\nGegenereerde visie.');
 p=savePhaseProduct(p,'instelling','missie','# Missie\n\nGegenereerde missie.');
 const prep=productPreparation(p,'instelling','strategie');
 for(const id of ['visie','missie']){
  assert.ok(prep.available.some(s=>s.catalogId===id));
  assert.ok(prep.selected.some(s=>s.catalogId===id&&s.automatic));
 }
});

test('landelijk opleidingsprofiel is a distinct source-based product and automatically reusable',()=>{
 let p=make();
 const need=productPreparation(p,'landelijk','landelijk-opleidingsprofiel');
 assert.ok(need.missing.some(x=>x.key==='Officieel landelijk profiel'));
 p=savePhaseProduct(p,'landelijk','landelijk-opleidingsprofiel','Landelijk profiel met oorspronkelijke doelcodes.');
 const goals=productPreparation(p,'landelijk','landelijke-doelen'),profile=productPreparation(p,'opleiding','profiel');
 for(const prep of [goals,profile]){
  assert.ok(prep.available.some(s=>s.catalogId==='landelijk-opleidingsprofiel'));
  assert.ok(prep.selected.some(s=>s.catalogId==='landelijk-opleidingsprofiel'&&s.automatic));
 }
 assert.match(buildProductPrompt(p,'opleiding','profiel').prompt,/Landelijk profiel met oorspronkelijke doelcodes/);
 assert.equal(canonicalProduct(p,'profiel'),null);
});
