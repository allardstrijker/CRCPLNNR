import test from 'node:test';
import assert from 'node:assert/strict';
import {catalog,productLocation} from '../catalog.js';
import {createProject,productAvailable,savePhaseProduct,saveSource,updateSourceOnline,saveCourse,selectCourse,removeSource,validateProject,getPhaseProduct,productPreparation,requirementValue,getProductSources,getSourceRoles,sourceProduct,sourceEntries} from '../model.js';
import {buildProductPrompt,promptOverride,getFollowup,getProductWarnings} from '../prompts.js';
const make=()=>createProject('hbo','Studie','2026',{type:'bachelor'});

test('availability only marks actual stored results or usable classified product sources',()=>{
 let p=make();const phase='landelijk',id='landelijk-opleidingsprofiel';
 assert.equal(productAvailable(p,phase,id),false);
 p=saveSource(p,phase,{title:'Algemene bron',content:'Ondersteunende informatie'});
 assert.equal(productAvailable(p,phase,id),false);
 p=saveSource(p,phase,{title:'Landelijk profiel',productId:id,url:'https://example.org/profiel.pdf'});
 const source=p.sources.at(-1);
 assert.equal(productAvailable(p,phase,id),false);
 p=updateSourceOnline(p,source.id,source.url,{url:source.url,status:'failed',notes:'',checkedAt:'2026-12-23'});
 assert.equal(productAvailable(p,phase,id),false);
 p=updateSourceOnline(p,source.id,source.url,{url:source.url,status:'read',method:'document',notes:'Beschikbare bronnotities',checkedAt:'2026-12-23'});
 assert.equal(productAvailable(p,phase,id),true);
 assert.equal(productAvailable(p,phase,'landelijke-doelen'),false);
 p=removeSource(p,source.id);assert.equal(productAvailable(p,phase,id),false);
 p=savePhaseProduct(p,phase,id,'Uitgewerkt profiel');assert.equal(productAvailable(p,phase,id),true);
 p=savePhaseProduct(p,phase,id,'  ');assert.equal(productAvailable(p,phase,id),false);
 p=saveSource(p,phase,{title:'Bestaand profiel',productId:id,content:'Aangeleverde inhoud'});
 assert.equal(productAvailable(p,phase,id),true);
});
test('availability is specific to the selected course',()=>{
 let p=saveCourse(make(),{name:'Cursus A'}),a=p.activeCourseId;
 p=savePhaseProduct(p,'cursus','cursusdoelen','CD1.1 Bestaand doel');
 p=saveCourse(p,{name:'Cursus B'});const b=p.activeCourseId;
 assert.equal(productAvailable(p,'cursus','cursusdoelen'),false);
 p=saveSource(p,'cursus',{title:'Bestaande doelen B',productId:'cursusdoelen',productCourseId:b,content:'CD2.1 Doel'});
 assert.equal(productAvailable(p,'cursus','cursusdoelen'),true);
 p=selectCourse(p,a);assert.equal(productAvailable(p,'cursus','cursusdoelen'),true);
 p=savePhaseProduct(p,'cursus','cursusdoelen','');assert.equal(productAvailable(p,'cursus','cursusdoelen'),false);
 p=selectCourse(p,null);assert.equal(productAvailable(p,'cursus','cursusdoelen'),false);
});
test('coverage matrix is offered only at education level and automatically reuses the goals and programme',()=>{
 const id='dekking-landelijk';
 assert.equal(productLocation(id).phase,'opleiding');
 assert.ok(!catalog.landelijk.some(p=>p.id===id));
 assert.equal(catalog.opleiding.filter(p=>p.id===id).length,1);
 let p=make();
 p=savePhaseProduct(p,'landelijk','landelijke-doelen','LaD1: Landelijk doel');
 p=savePhaseProduct(p,'opleiding','opleidingsdoelen','OD1: Lokaal doel bij LaD1.');
 p=savePhaseProduct(p,'opleiding','programma','Programma met alle relevante onderdelen.');
 const prep=productPreparation(p,'opleiding',id);
 assert.ok(prep.products.some(g=>g.key==='Opleidingsdoelen indien beschikbaar'&&g.optional&&g.complete));
 assert.ok(prep.products.some(g=>g.key==='Programma indien beschikbaar'&&g.optional&&g.complete));
 assert.match(buildProductPrompt(p,'opleiding',id).prompt,/OD1: Lokaal doel bij LaD1/);
 assert.match(buildProductPrompt(p,'opleiding',id).prompt,/Programma met alle relevante onderdelen/);
});
test('older project moves the matrix, source roles, input, prompt, followup, warnings and version history without losing IDs',()=>{
 const id='dekking-landelijk',old='landelijk:'+id,current='opleiding:'+id;
 let p=make();
 p=saveSource(p,'landelijk',{title:'Matrix als bron',productId:id,content:'Bestaande matrixtekst'});
 const source=p.sources[0];
 p={...p,planned:{landelijk:['landelijke-doelen',id],opleiding:['programma']},products:[{id:'matrix-id',catalogId:id,phase:'landelijk',type:'phase-product',title:'Dekkingsmatrix',result:'Opgeslagen matrix',markdown:'# Dekkingsmatrix\n\nOpgeslagen matrix\n',status:'concept',updatedAt:'2026-12-22'}],context:{
  phaseInputs:{landelijk:{'Bestaande ontwerpstructuur':'Cursus A','Vak of beroepscontext':'Andere invoer'}},
  productSources:{[old]:['source:'+source.id],['instelling:missie']:['product:matrix-id']},
  productSourceRoles:{[old]:{'Landelijke doelen':['source:'+source.id]}},
  productPrompts:{[old]:'Eigen opdracht'},
  productFollowups:{[old]:'Vervolgprompt'},
  productWarnings:{[old]:['Controleer de onderbouwing']}
 },exportVersions:{'product:matrix-id':{date:'2026-12-22',version:3,hash:'test'}}};
 const migrated=validateProject(JSON.parse(JSON.stringify(p)));
 assert.equal(getPhaseProduct(migrated,'opleiding',id).id,'matrix-id');
 assert.equal(getPhaseProduct(migrated,'opleiding',id).result,'Opgeslagen matrix');
 assert.equal(getPhaseProduct(migrated,'landelijk',id),null);
 assert.deepEqual(migrated.planned.landelijk,['landelijke-doelen']);
 assert.deepEqual(migrated.planned.opleiding,['programma',id]);
 assert.equal(migrated.context.phaseInputs.landelijk['Vak of beroepscontext'],'Andere invoer');
 assert.equal(requirementValue(migrated,'opleiding','Bestaande ontwerpstructuur').value,'Cursus A');
 assert.deepEqual(getSourceRoles(migrated,'opleiding',id,'source:'+source.id),['Landelijke doelen']);
 assert.ok(getProductSources(migrated,'opleiding',id).includes('source:'+source.id));
 assert.deepEqual(migrated.context.productSources['instelling:missie'],['product:matrix-id']);
 assert.equal(promptOverride(migrated,'opleiding',id),'Eigen opdracht');
 assert.equal(getFollowup(migrated,'opleiding',id),'Vervolgprompt');
 assert.deepEqual(getProductWarnings(migrated,'opleiding',id),['Controleer de onderbouwing']);
 assert.equal(migrated.exportVersions['product:matrix-id'].version,3);
 assert.equal(sourceProduct(migrated,source).phase,'opleiding');
 assert.equal(sourceEntries(migrated).find(x=>x.ref==='product:matrix-id').phase,'opleiding');
 assert.equal(productAvailable(migrated,'opleiding',id),true);
 assert.equal(migrated.context.productPrompts[old],undefined);
 assert.ok(migrated.context.productPrompts[current]);
 assert.deepEqual(validateProject(JSON.parse(JSON.stringify(migrated))),migrated);
});
test('two imported copies are preserved without duplicate canonical results',()=>{
 const id='dekking-landelijk';
 let p=savePhaseProduct(make(),'opleiding',id,'Nieuw resultaat');
 p={...p,products:[...p.products,{...p.products[0],id:'historisch',phase:'landelijk',result:'Oud resultaat',markdown:'# Dekkingsmatrix\n\nOud resultaat\n'}]};
 const migrated=validateProject(p);
 assert.equal(getPhaseProduct(migrated,'opleiding',id).result,'Nieuw resultaat');
 const older=migrated.products.find(x=>x.id==='historisch');
 assert.equal(older.type,'legacy');assert.match(older.markdown,/Oud resultaat/);
 assert.equal(migrated.products.filter(x=>x.catalogId===id).length,1);
});
